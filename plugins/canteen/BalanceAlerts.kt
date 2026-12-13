package com.anonymous.yrccanteenandroid

import android.Manifest
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build
import android.provider.Settings

internal object BalanceAlerts {
    private const val TAG = "yrc.canteen.balance"
    private data class Alert(val id: Int, val label: String, val color: Int)

    // Replace yesterday's reminder, while keeping a top-up separate from a purchase.
    private val alerts = mapOf(
        "spending" to Alert(1, "ยอดใช้จ่าย", 0xFFE64630.toInt()),
        "topup" to Alert(2, "เงินเข้า", 0xFF00836E.toInt()),
        "low" to Alert(3, "เตือนเติมเงิน", 0xFFCC7200.toInt()),
        "test" to Alert(4, "ทดสอบการแจ้งเตือน", 0xFF6559E8.toInt())
    )

    private fun manager(context: Context) =
        context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    fun enabled(context: Context): Boolean =
        (Build.VERSION.SDK_INT < 33 ||
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) &&
            manager(context).areNotificationsEnabled()

    @Suppress("DEPRECATION")
    fun show(context: Context, kind: String, title: String, body: String): Boolean {
        val alert = alerts[kind] ?: return false
        if (!enabled(context)) return false
        val manager = manager(context)
        val channelId = "$TAG.$kind"
        if (Build.VERSION.SDK_INT >= 26) {
            val importance = if (kind == "low") NotificationManager.IMPORTANCE_HIGH
                else NotificationManager.IMPORTANCE_DEFAULT
            manager.createNotificationChannel(NotificationChannel(channelId, alert.label, importance))
            if (manager.getNotificationChannel(channelId)?.importance == NotificationManager.IMPORTANCE_NONE) {
                return false
            }
        }

        val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return false
        val openApp = PendingIntent.getActivity(
            context, 0, launch, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        fun builder(): Notification.Builder {
            val base = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(context, channelId)
                else Notification.Builder(context).setDefaults(Notification.DEFAULT_ALL)
            return base.setSmallIcon(R.drawable.ic_canteen_alert)
                .setAutoCancel(true)
                .setContentIntent(openApp)
        }
        val redacted = builder()
            .setContentTitle("YRC Canteen")
            .setContentText("เปิดแอปเพื่อดูรายละเอียด")
            .build()
        val notification = builder()
            .setVisibility(Notification.VISIBILITY_PRIVATE)
            .setPublicVersion(redacted)
            .setLargeIcon(Icon.createWithResource(context, R.mipmap.ic_launcher))
            .setColor(alert.color)
            .setSubText(alert.label)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(Notification.BigTextStyle().bigText(body))
            .build()
        return try {
            manager.notify(TAG, alert.id, notification)
            true
        } catch (_: SecurityException) {
            // Permission can be revoked between the check and the post.
            false
        }
    }

    fun openSettings(context: Context) {
        val details = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:${context.packageName}"))
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        if (Build.VERSION.SDK_INT >= 26) {
            val settings = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            try {
                context.startActivity(settings)
                return
            } catch (_: ActivityNotFoundException) {
                // Some launchers only expose the full application details screen.
            }
        }
        context.startActivity(details)
    }

    fun clear(context: Context) {
        val manager = manager(context)
        alerts.values.forEach { manager.cancel(TAG, it.id) }
    }
}
