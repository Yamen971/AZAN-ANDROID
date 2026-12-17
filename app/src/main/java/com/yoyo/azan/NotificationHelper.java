package com.yoyo.azan;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

public class NotificationHelper {

    public static final String CHANNEL_ID = "azan_prayers";

    public static void createChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "إشعارات الصلاة",
                NotificationManager.IMPORTANCE_HIGH
            );

            channel.setDescription("تنبيهات دخول أوقات الصلاة");

            NotificationManager manager =
                context.getSystemService(NotificationManager.class);

            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    public static void schedule(
        Context context,
        String key,
        String prayerName,
        long timestamp
    ) {
        if (timestamp <= System.currentTimeMillis()) return;

        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.setAction("com.yoyo.azan.PRAYER_ALARM");
        intent.putExtra("key", key);
        intent.putExtra("prayerName", prayerName);

        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            context,
            key.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT |
            PendingIntent.FLAG_IMMUTABLE
        );

        context.getSharedPreferences(
            "azan_alarms",
            Context.MODE_PRIVATE
        ).edit()
            .putLong("time_" + key, timestamp)
            .putString("name_" + key, prayerName)
            .apply();

        AlarmManager alarmManager =
            (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);

        if (alarmManager != null) {
            alarmManager.setAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP,
                timestamp,
                pendingIntent
            );
        }
    }

    public static void cancel(Context context, String key) {
        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.setAction("com.yoyo.azan.PRAYER_ALARM");

        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            context,
            key.hashCode(),
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT |
            PendingIntent.FLAG_IMMUTABLE
        );

        AlarmManager alarmManager =
            (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);

        if (alarmManager != null) {
            alarmManager.cancel(pendingIntent);
        }

        context.getSharedPreferences(
            "azan_alarms",
            Context.MODE_PRIVATE
        ).edit()
            .remove("time_" + key)
            .remove("name_" + key)
            .apply();
    }
}
