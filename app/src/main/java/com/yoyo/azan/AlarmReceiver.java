
package com.yoyo.azan;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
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
            .setPriority(Notification.PRIORITY_HIGH)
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

        // جدولة التنبيه لليوم التالي
        android.content.SharedPreferences prefs =
            context.getSharedPreferences("azan_alarms", Context.MODE_PRIVATE);

        long oldTime = prefs.getLong("time_" + key, 0);

        if (oldTime > 0) {
            NotificationHelper.schedule(
                context,
                key,
                prayerName,
                oldTime + 24L * 60L * 60L * 1000L
            );
        }
    }

    private void restoreAlarms(Context context) {
        android.content.SharedPreferences prefs =
            context.getSharedPreferences("azan_alarms", Context.MODE_PRIVATE);

        for (String key : prefs.getAll().keySet()) {
            if (!key.startsWith("time_")) continue;

            String prayerKey = key.substring(5);
            long timestamp = prefs.getLong(key, 0);
            String name = prefs.getString("name_" + prayerKey, null);

            if (timestamp > 0 && name != null) {
                if (timestamp <= System.currentTimeMillis()) {
                    timestamp = System.currentTimeMillis() + 60000;
                }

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
