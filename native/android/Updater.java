private static final int DOWNLOAD_PARTS = 4;
private static final long MIN_CHUNKED_SIZE = 4L * 1024L * 1024L;

private static void downloadResumable(Activity a, String urlStr, File out) throws Exception {
    URL target = toUrl(urlStr);
    if (target == null) throw new MalformedURLException("invalid url");

    long total = probeContentLength(target);
    if (total >= MIN_CHUNKED_SIZE && tryDownloadParallel(a, target, out, total)) {
        js(a, "downloading", 99);
        return;
    }

    downloadSingleStream(a, target, out, total);
}

private static long probeContentLength(URL target) {
    HttpURLConnection c = null;
    try {
        c = openHttp(target);
        c.setRequestMethod("HEAD");
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(CONNECT_TIMEOUT_MS);
        c.setReadTimeout(15000);
        c.setRequestProperty("User-Agent", "NoorIslam-Android");
        c.setRequestProperty("Accept", "application/octet-stream");
        int code = c.getResponseCode();
        if (code / 100 != 2) return -1L;
        String acceptRanges = c.getHeaderField("Accept-Ranges");
        if (acceptRanges != null && acceptRanges.toLowerCase(java.util.Locale.ROOT).contains("none")) {
            return -1L;
        }
        return c.getContentLengthLong();
    } catch (Throwable ignored) {
        return -1L;
    } finally {
        if (c != null) c.disconnect();
    }
}

private static boolean tryDownloadParallel(Activity a, URL target, File out, long total) {
    File parent = out.getParentFile();
    if (parent == null) return false;
    File[] parts = new File[DOWNLOAD_PARTS];
    long[] starts = new long[DOWNLOAD_PARTS];
    long[] ends = new long[DOWNLOAD_PARTS];
    long chunk = total / DOWNLOAD_PARTS;

    for (int i = 0; i < DOWNLOAD_PARTS; i++) {
        starts[i] = i * chunk;
        ends[i] = (i == DOWNLOAD_PARTS - 1) ? (total - 1L) : ((i + 1) * chunk - 1L);
        parts[i] = new File(parent, out.getName() + ".p" + i);
    }

    final java.util.concurrent.atomic.AtomicLong downloaded = new java.util.concurrent.atomic.AtomicLong(0L);
    final java.util.concurrent.atomic.AtomicBoolean failed = new java.util.concurrent.atomic.AtomicBoolean(false);
    final Object uiLock = new Object();
    final long[] lastUi = {0L};
    final int[] lastPct = {-1};

    Thread[] workers = new Thread[DOWNLOAD_PARTS];
    for (int i = 0; i < DOWNLOAD_PARTS; i++) {
        final int idx = i;
        workers[i] = new Thread(() -> {
            long start = starts[idx];
            long end = ends[idx];
            long expected = end - start + 1L;
            long existing = parts[idx].exists() ? parts[idx].length() : 0L;
            if (existing > expected) {
                deleteIfExists(parts[idx]);
                existing = 0L;
            }
            if (existing == expected) {
                downloaded.addAndGet(expected);
                return;
            }

            HttpURLConnection c = null;
            try {
                c = openHttp(target);
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(CONNECT_TIMEOUT_MS);
                c.setReadTimeout(READ_TIMEOUT_MS);
                c.setRequestProperty("User-Agent", "NoorIslam-Android");
                c.setRequestProperty("Accept", "application/octet-stream");
                c.setRequestProperty("Accept-Encoding", "identity");
                c.setRequestProperty("Range", "bytes=" + (start + existing) + "-" + end);

                int code = c.getResponseCode();
                String type = c.getContentType();
                if (type != null && type.toLowerCase(java.util.Locale.ROOT).startsWith("text/")) {
                    failed.set(true);
                    return;
                }
                boolean append = (code == HttpURLConnection.HTTP_PARTIAL);
                if (!append && code != HttpURLConnection.HTTP_OK) {
                    failed.set(true);
                    return;
                }
                if (!append) existing = 0L;

                long partGot = existing;
                try (InputStream in = new BufferedInputStream(c.getInputStream(), BUFFER_SIZE);
                     FileOutputStream fos = new FileOutputStream(parts[idx], append)) {
                    byte[] buf = new byte[BUFFER_SIZE];
                    int n;
                    while (!failed.get() && (n = in.read(buf)) > 0) {
                        long remain = expected - partGot;
                        if (remain <= 0) break;
                        int toWrite = (int) Math.min(remain, n);
                        fos.write(buf, 0, toWrite);
                        partGot += toWrite;
                        long sum = downloaded.addAndGet(toWrite);
                        int pct = (int) Math.min(99L, (sum * 100L) / total);
                        long now = android.os.SystemClock.elapsedRealtime();
                        synchronized (uiLock) {
                            if ((pct - lastPct[0] >= 2 || pct >= 99) && (now - lastUi[0] >= 500L || pct >= 99)) {
                                lastPct[0] = pct;
                                lastUi[0] = now;
                                js(a, "downloading", pct);
                            }
                        }
                    }
                    fos.getFD().sync();
                }
                if (partGot != expected) failed.set(true);
            } catch (Throwable t) {
                failed.set(true);
            } finally {
                if (c != null) c.disconnect();
            }
        }, "noor-dl-" + i);
        workers[i].start();
    }

    for (Thread w : workers) {
        try { w.join(); } catch (InterruptedException ignored) { failed.set(true); }
    }
    if (failed.get()) return false;

    try (FileOutputStream fos = new FileOutputStream(out, false)) {
        byte[] buf = new byte[BUFFER_SIZE];
        long written = 0L;
        for (File p : parts) {
            if (!p.exists()) return false;
            try (InputStream in = new BufferedInputStream(new FileInputStream(p), BUFFER_SIZE)) {
                int n;
                while ((n = in.read(buf)) > 0) {
                    fos.write(buf, 0, n);
                    written += n;
                }
            }
        }
        fos.getFD().sync();
        if (written != total) return false;
    } catch (Throwable t) {
        return false;
    }

    for (File p : parts) deleteIfExists(p);
    return true;
}

private static void downloadSingleStream(Activity a, URL target, File out, long probedTotal) throws Exception {
    long existing = out.exists() ? out.length() : 0L;
    HttpURLConnection c = openHttp(target);
    c.setInstanceFollowRedirects(true);
    c.setConnectTimeout(CONNECT_TIMEOUT_MS);
    c.setReadTimeout(READ_TIMEOUT_MS);
    c.setRequestProperty("User-Agent", "NoorIslam-Android");
    c.setRequestProperty("Accept", "application/octet-stream");
    c.setRequestProperty("Accept-Encoding", "identity");
    if (existing > 0) {
        c.setRequestProperty("Range", "bytes=" + existing + "-");
    }

    try {
        int code = c.getResponseCode();
        String type = c.getContentType();
        if (type != null && type.toLowerCase(java.util.Locale.ROOT).startsWith("text/")) {
            throw new RuntimeException("not an apk: " + type);
        }
        boolean append = false;
        long total = probedTotal;
        long got = 0L;

        if (code == 416 && existing > 0) {
            if (isValidApk(a, out)) return;
            deleteIfExists(out);
            throw new RuntimeException("stale partial file");
        }

        if (code == HttpURLConnection.HTTP_PARTIAL && existing > 0) {
            append = true;
            got = existing;
            String cr = c.getHeaderField("Content-Range");
            if (cr != null && cr.contains("/")) {
                try {
                    total = Long.parseLong(cr.substring(cr.indexOf('/') + 1).trim());
                } catch (NumberFormatException ignored) {}
            }
        } else if (code / 100 == 2) {
            append = false;
            existing = 0L;
            long len = c.getContentLengthLong();
            total = len > 0 ? len : total;
        } else {
            throw new RuntimeException("http " + code);
        }

        int lastPct = -1;
        long lastUiMs = 0L;
        try (InputStream in = new BufferedInputStream(c.getInputStream(), BUFFER_SIZE);
             FileOutputStream fos = new FileOutputStream(out, append)) {
            byte[] buf = new byte[BUFFER_SIZE];
            int n;
            while ((n = in.read(buf)) > 0) {
                fos.write(buf, 0, n);
                got += n;
                int pct = total > 0 ? (int) Math.min(99L, (got * 100L) / total) : -1;
                long now = android.os.SystemClock.elapsedRealtime();
                if (pct >= 0 && (pct - lastPct >= 2 || pct >= 99) && (now - lastUiMs >= 500L || pct >= 99)) {
                    lastPct = pct;
                    lastUiMs = now;
                    js(a, "downloading", pct);
                }
            }
            fos.getFD().sync();
        }

        if (total > 0 && got != total) {
            throw new RuntimeException("incomplete download " + got + "/" + total);
        }
        if (total > 0) {
            js(a, "downloading", 99);
        }
    } finally {
        c.disconnect();
    }
}
