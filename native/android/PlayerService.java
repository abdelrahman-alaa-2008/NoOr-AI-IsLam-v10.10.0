package com.noor.islam;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.IBinder;
import android.webkit.WebView;

/** إشعار التحكم بالتلاوة في شريط الإشعارات */
public class PlayerService extends Service {
    static volatile WebView web;
    private static final String CH = "noor_player";
    static volatile long posMs = 0, durMs = 0;
    private MediaSession session;

    private static void js(final String cmd) {
        final WebView w = web;
        if (w != null) w.post(() -> w.evaluateJavascript("window.noorMedia&&window.noorMedia('" + cmd + "')", null));
    }

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (android.os.Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CH, "مشغل التلاوة", NotificationManager.IMPORTANCE_LOW));
        session = new MediaSession(this, "noor");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { js("play"); }
            @Override public void onPause() { js("pause"); }
            @Override public void onSkipToNext() { js("next"); }
            @Override public void onSkipToPrevious() { js("prev"); }
            @Override public void onSeekTo(long p) { js("seek:" + p); }
            @Override public void onRewind() { js("rew"); }
            @Override public void onFastForward() { js("ff"); }
            @Override public void onStop() { close(); }
            @Override public void onCustomAction(String action, android.os.Bundle extras) { if ("rew".equals(action) || "ff".equals(action)) js(action); else close(); }
        });
        session.setActive(true);
    }

    private void close() { js("stop"); stopForeground(true); stopSelf(); }

    private Notification.Action action(int icon, String label, String cmd) {
        PendingIntent pi = PendingIntent.getService(this, cmd.hashCode(), new Intent(this, PlayerService.class).setAction(cmd),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), label, pi).build();
    }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        String cmd = i == null ? null : i.getAction();
        if (cmd != null) {
            if ("stop".equals(cmd)) close(); else js(cmd);
            return START_NOT_STICKY;
        }
        if (i == null) { stopSelf(); return START_NOT_STICKY; }
        String title = i.getStringExtra("title"), artist = i.getStringExtra("artist");
        boolean playing = i.getBooleanExtra("playing", true);
        boolean live = durMs < 0; // بث مباشر: بلا شريط وقت ولا تقديم ولا تالي
        session.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                .putLong(MediaMetadata.METADATA_KEY_DURATION, durMs > 0 ? durMs : -1).build());
        PlaybackState.Builder ps = new PlaybackState.Builder();
        if (live) {
            ps.setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_STOP)
              .addCustomAction("close", "إغلاق", android.R.drawable.ic_menu_close_clear_cancel)
              .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, playing ? 1f : 0f);
        } else {
        ps
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP
                        | PlaybackState.ACTION_SEEK_TO | PlaybackState.ACTION_REWIND | PlaybackState.ACTION_FAST_FORWARD)
                .addCustomAction("rew", "تأخير 10 ثوانٍ", android.R.drawable.ic_media_rew)
                .addCustomAction("ff", "تقديم 10 ثوانٍ", android.R.drawable.ic_media_ff)
                .addCustomAction("close", "إغلاق", android.R.drawable.ic_menu_close_clear_cancel)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, posMs, playing ? 1f : 0f)
                ; 
        }
        session.setPlaybackState(ps.build());
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        Notification.Builder nb = android.os.Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        nb
                .setSmallIcon(getApplicationInfo().icon)
                .setLargeIcon(android.graphics.BitmapFactory.decodeResource(getResources(), getApplicationInfo().icon))
                .setContentTitle(title)
                .setContentText(artist)
                .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(playing)
                ;
        String pp = playing ? "إيقاف مؤقت" : "تشغيل";
        Notification.Action toggle = action(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, pp, playing ? "pause" : "play");
        nb.setDeleteIntent(PendingIntent.getService(this, 1, new Intent(this, PlayerService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE));
        Notification.MediaStyle style = new Notification.MediaStyle().setMediaSession(session.getSessionToken());
        if (live) {
            nb.addAction(toggle).addAction(action(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", "stop"));
            style.setShowActionsInCompactView(0, 1);
        } else {
            nb.addAction(action(android.R.drawable.ic_media_previous, "السابق", "prev"))
              .addAction(action(android.R.drawable.ic_media_rew, "تأخير 10 ثوانٍ", "rew"))
              .addAction(toggle)
              .addAction(action(android.R.drawable.ic_media_ff, "تقديم 10 ثوانٍ", "ff"))
              .addAction(action(android.R.drawable.ic_media_next, "التالي", "next"));
            style.setShowActionsInCompactView(1, 2, 3);
        }
        Notification n = nb.setStyle(style).build();
        if (android.os.Build.VERSION.SDK_INT >= 29) startForeground(7777, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(7777, n);
        return START_NOT_STICKY;
    }

    /** إغلاق التطبيق من قائمة التطبيقات يوقف صوت الصفحة، فلا نترك إشعار مشغّل معطّلاً. */
    @Override public void onTaskRemoved(Intent rootIntent) { close(); super.onTaskRemoved(rootIntent); }

    @Override public void onDestroy() { if (session != null) session.release(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
