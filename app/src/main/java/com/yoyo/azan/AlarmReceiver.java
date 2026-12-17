package com.yoyo.azan;

import android.Manifest;
import android.app.BroadcastReceiver;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

public class AlarmReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {

        if (intent == null) return;

        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            restoreAlarms(context);
            return;
        }

        String key = intent.getStringExtra("key");
        String prayerName = intent.getStringExtra("prayerName");

        if (key == null || prayerName == null) return;

        if (Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return;
        }

        Intent openApp = new Intent(context, MainActivity.class);

        PendingIntent contentIntent = PendingIntent.getActivity(
            context,
            0,
            openApp,
            PendingIntent.FLAG_UPDATE_CURRENT |
            PendingIntent.FLAG_IMMUTABLE
        );

        Notification notification;

        if (Build.VERSION.SDK_INT >= 26) {
            notification = new Notification.Builder(
                context,
                NotificationHelper.CHANNEL_ID
            )
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("حان وقت الصلاة")
                .setContentText("حان الآن موعد صلاة " + prayerName)
                .setContentIntent(contentIntent)
                .setAutoCancel(true)
                .build();
        } else {
            notification = new Notification.Builder(context)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("حان وقت الصلاة")
                .setContentText("حان الآن موعد صلاة " + prayerName)
                .setContentIntent(contentIntent)
                .setAutoCancel(true)
                .build();
        }

        NotificationManager manager =
            (NotificationManager) context.getSystemService(
                Context.NOTIFICATION_SERVICE
            );

        if (manager != null) {
            manager.notify(key.hashCode(), notification);
        }

        context.getSharedPreferences(
            "azan_alarms",
            Context.MODE_PRIVATE
        ).edit()
            .remove("time_" + key)
            .remove("name_" + key)
            .apply();
    }

    private void restoreAlarms(Context context) {

        android.content.SharedPreferences prefs =
            context.getSharedPreferences(
                "azan_alarms",
                Context.MODE_PRIVATE
            );

        for (String key : prefs.getAll().keySet()) {

            if (!key.startsWith("time_")) continue;

            String prayerKey = key.substring(5);

            long timestamp = prefs.getLong(key, 0);

            String name = prefs.getString(
                "name_" + prayerKey,
                null
            );

            if (timestamp > System.currentTimeMillis() && name != null) {
                NotificationHelper.schedule(
                    context,
                    prayerKey,
                    name,
                    timestamp
                );
            }
        }
    }
}
