package com.noor.islam;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

/** يجدول تنبيهات الأذان والتذكيرات عبر AlarmManager حتى تعمل والتطبيق مغلق. */
final class Scheduler {
    static final String PREFS = "noor_native";
    static final int PRE_MINUTES = 10;
    static int preMinutes(Context c) { return Math.max(1, Math.min(60, c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("pre_min", PRE_MINUTES))); }
    private static final int ADHAN_BASE = 1000;
    private static final int ADHAN_MAX = 150;
    private static final int PRE_BASE = 2000;
    private static final int SALAWAT_CODE = 3000;
    private static final int SAL_BASE = 5000;
    private static final int SAL_MAX = 12;
    private static final int TEST_CODE = 3001;

    private Scheduler() {}

    static String salSound(Context c) { return new java.io.File(c.getFilesDir(), "salawat_custom.mp3").exists() ? "salawat_custom" : "salawat_n"; }

    static String preSound(Context c) { return new java.io.File(c.getFilesDir(), "pre_custom.mp3").exists() ? "pre_custom" : "pre_reminder"; }

    private static PendingIntent pi(Context c, int code, String kind, String sound, String name) {
        Intent i = new Intent(c, AlarmReceiver.class);
        i.setAction("noor." + kind + "." + code);
        i.putExtra("kind", kind);
        i.putExtra("sound", sound);
        i.putExtra("name", name);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent showApp(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void scheduleAdhan(Context c, String json) { try { scheduleAdhan0(c, json); } catch (Throwable e) { android.util.Log.w("noor", "scheduleAdhan", e); } }
    private static void scheduleAdhan0(Context c, String json) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        cancelAdhan(c);
        int scheduled = 0;
        try {
            JSONArray arr = new JSONArray(json == null ? "[]" : json);
            long now = System.currentTimeMillis();
            int limit = Math.min(arr.length(), ADHAN_MAX);
            for (int i = 0; i < limit; i++) {
                try {
                    JSONObject o = arr.getJSONObject(i);
                    long at = o.getLong("at");
                    if (at <= now) continue;
                    String sound = o.optString("sound", "refaat");
                    String name = o.optString("name", "");
                    am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, ADHAN_BASE + i, "adhan", sound, name));
                    long pre = at - preMinutes(c) * 60000L;
                    if (pre > now) am.setAlarmClock(new AlarmManager.AlarmClockInfo(pre, showApp(c)), pi(c, PRE_BASE + i, "pre", preSound(c), name));
                    scheduled = i + 1;
                } catch (Exception skip) {
                    android.util.Log.w("noor", "skip adhan item " + i, skip);
                }
            }
        } catch (Exception ignored) {}
        sp.edit().putString("adhan_json", json == null ? "[]" : json).putInt("adhan_n", scheduled).apply();
    }

    static void cancelAdhan(Context c) { try { cancelAdhan0(c); } catch (Throwable e) { android.util.Log.w("noor", "cancelAdhan", e); } }
    private static void cancelAdhan0(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        int n = Math.max(sp.getInt("adhan_n", 0), ADHAN_MAX);
        for (int i = 0; i < n; i++) {
            am.cancel(pi(c, ADHAN_BASE + i, "adhan", "", ""));
            am.cancel(pi(c, PRE_BASE + i, "pre", "", ""));
        }
        sp.edit().putInt("adhan_n", 0).apply();
    }

    static void scheduleSalawat(Context c) { try { scheduleSalawat0(c); } catch (Throwable e) { android.util.Log.w("noor", "scheduleSalawat", e); } }
    private static synchronized void scheduleSalawat0(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        cancelSalawat(c, am, sp);
        int mins = sp.getInt("sal_min", 0);
        if (mins <= 0) return;
        long step = mins * 60000L;
        long now = System.currentTimeMillis();
        long anchor = sp.getLong("sal_anchor", 0);
        if (anchor <= 0 || anchor > now) { anchor = now; sp.edit().putLong("sal_anchor", anchor).apply(); }
        long first = anchor + ((now - anchor) / step + 1) * step;
        int count = (int) Math.max(4, Math.min(SAL_MAX, (48L * 60L) / mins));
        for (int i = 0; i < count; i++) {
            long at = first + i * step;
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, SAL_BASE + i, "salawat", salSound(c), "صلِّ على النبي ﷺ"));
        }
        sp.edit().putInt("sal_n", count).apply();
    }

    private static void cancelSalawat(Context c, AlarmManager am, SharedPreferences sp) {
        int n = Math.max(sp.getInt("sal_n", 0), SAL_MAX);
        for (int i = 0; i < n; i++) am.cancel(pi(c, SAL_BASE + i, "salawat", "", ""));
        am.cancel(pi(c, SALAWAT_CODE, "salawat", "", ""));
        sp.edit().putInt("sal_n", 0).apply();
    }

    static void setSalawatMinutes(Context c, int mins) { try { setSalawatMinutes0(c, mins); } catch (Throwable e) { android.util.Log.w("noor", "setSalawatMinutes", e); } }
    private static void setSalawatMinutes0(Context c, int mins) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean changed = sp.getInt("sal_min", -1) != Math.max(0, mins);
        SharedPreferences.Editor ed = sp.edit().putInt("sal_min", Math.max(0, mins));
        if (changed) ed.remove("sal_anchor");
        ed.apply();
        scheduleSalawat(c);
        scheduleWatchdog(c);
    }

    static void testAdhan(Context c, String voice) { try { testAdhan0(c, voice); } catch (Throwable e) { android.util.Log.w("noor", "testAdhan", e); } }
    private static void testAdhan0(Context c, String voice) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long at = System.currentTimeMillis() + 10000;
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, TEST_CODE, "adhan", voice, "تجربة الأذان"));
    }

    static void testSalawat(Context c) { try { testSalawat0(c); } catch (Throwable e) { android.util.Log.w("noor", "testSalawat", e); } }
    private static void testSalawat0(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long at = System.currentTimeMillis() + 3000;
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, TEST_CODE + 1, "test", salSound(c), "صلِّ على النبي ﷺ"));
    }

    static void rescheduleAll(Context c) { try { rescheduleAll0(c); } catch (Throwable e) { android.util.Log.w("noor", "rescheduleAll", e); } }
    private static void rescheduleAll0(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        scheduleAdhan(c, sp.getString("adhan_json", "[]"));
        scheduleSalawat(c);
        scheduleWatchdog(c);
    }

    static void scheduleWatchdog(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 6 * 3600000L, pi(c, 999001, "watchdog", "", ""));
    }
}
