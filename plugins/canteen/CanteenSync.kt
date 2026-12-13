package com.anonymous.yrccanteenandroid

import android.app.TimePickerDialog
import android.content.Context
import android.os.SystemClock
import androidx.concurrent.futures.CallbackToFutureAdapter
import androidx.work.Constraints
import androidx.work.Data
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequest
import androidx.work.PeriodicWorkRequest
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.uimanager.ViewManager
import com.reactnativeandroidwidget.oss.HeadlessJsTaskWorker
import java.util.Calendar
import java.util.TimeZone
import java.util.concurrent.TimeUnit

class CanteenPackage : ReactPackage {
    override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
        listOf(CanteenSync(context))

    override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}

private fun schoolClock() = Calendar.getInstance(TimeZone.getTimeZone("Asia/Bangkok"))
private val connected = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

// Periodic work has a 15-minute minimum. For shorter targets keep one delayed,
// network-constrained check pending. WorkManager may defer either kind of work.
private object ShortChecks {
    private const val TAG = "canteen.school.short"
    private const val KEY = "interval"
    private const val SLOT = "slot"

    private fun preferences(context: Context) = context.getSharedPreferences(TAG, Context.MODE_PRIVATE)

    @Synchronized
    fun reset(context: Context, minutes: Int) {
        val interval = if (minutes == 1 || minutes == 5) minutes else 0
        preferences(context).edit().putInt(KEY, interval).apply()
        WorkManager.getInstance(context).cancelAllWorkByTag(TAG)
        if (interval > 0) enqueue(context, interval, 0)
    }

    @Synchronized
    fun advance(context: Context, data: Data): Boolean {
        val minutes = data.getInt(KEY, 0)
        val selected = preferences(context).getInt(KEY, 0)
        if (minutes != selected) return false // A settings change overtook this task.
        if (minutes > 0) enqueue(context, minutes, 1 - data.getInt(SLOT, 0))
        return true
    }

    private fun enqueue(context: Context, minutes: Int, slot: Int) {
        val now = schoolClock()
        val next = now.clone() as Calendar
        next.add(Calendar.MINUTE, minutes)
        if (next.get(Calendar.HOUR_OF_DAY) !in 7..15) {
            if (next.get(Calendar.HOUR_OF_DAY) >= 16) next.add(Calendar.DAY_OF_MONTH, 1)
            next.set(Calendar.HOUR_OF_DAY, 7)
            next.set(Calendar.MINUTE, 0)
            next.set(Calendar.SECOND, 0)
            next.set(Calendar.MILLISECOND, 0)
        }
        val request = OneTimeWorkRequest.Builder(BalanceWorker::class.java)
            .setConstraints(connected)
            .setInitialDelay(next.timeInMillis - now.timeInMillis, TimeUnit.MILLISECONDS)
            .addTag(TAG)
            .setInputData(Data.Builder().putInt(KEY, minutes).putInt(SLOT, slot).build())
            .build()
        // Alternate the names so the running worker never cancels itself and
        // retrying it cannot enqueue a second successor.
        WorkManager.getInstance(context).enqueueUniqueWork("$TAG.$slot", ExistingWorkPolicy.KEEP, request)
    }
}

// Use the widget library's headless React worker, but run independently of widget instances.
class BalanceWorker(context: Context, params: WorkerParameters) : HeadlessJsTaskWorker(context, params) {
    override fun startWork() =
        if (ShortChecks.advance(applicationContext, inputData) && schoolClock().get(Calendar.HOUR_OF_DAY) in 7..15) {
            super.startWork()
        } else {
            // Skip even starting JS outside school hours. The periodic request stays scheduled.
            CallbackToFutureAdapter.getFuture<Result> { done ->
                done.set(Result.success())
                "Outside school hours"
            }
        }

    override fun getTaskConfig(data: Data) =
        HeadlessJsTaskConfig("YRCBalanceSync", Arguments.createMap(), 45000L, true)
}

internal class CanteenSync(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    override fun getName() = "CanteenSync"

    companion object {
        private const val WORK = "canteen.school.balance"
        // A widget task can run in a different React runtime from the visible app.
        private var owner: String? = null
        private var acquiredAt = 0L
    }

    @ReactMethod
    fun tryLock(token: String, promise: Promise) {
        synchronized(Companion) {
            val now = SystemClock.elapsedRealtime()
            val free = owner == null || now - acquiredAt > 60000L
            if (free) {
                owner = token
                acquiredAt = now
            }
            promise.resolve(free)
        }
    }

    @ReactMethod
    fun unlock(token: String, promise: Promise) {
        synchronized(Companion) {
            if (owner == token) owner = null
            promise.resolve(null)
        }
    }

    @ReactMethod
    fun schedule(minutes: Int, promise: Promise) {
        try {
            val manager = WorkManager.getInstance(context)
            require(minutes in listOf(0, 1, 5, 15, 30, 60, 120))
            ShortChecks.reset(context, minutes)
            val operation = if (minutes < 15) {
                manager.cancelUniqueWork(WORK)
            } else {
                val request = PeriodicWorkRequest.Builder(BalanceWorker::class.java, minutes.toLong(), TimeUnit.MINUTES)
                    .setConstraints(connected)
                    .build()
                manager.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, request)
            }
            val result = operation.result
            result.addListener({
                try {
                    result.get()
                    promise.resolve(null)
                } catch (e: Exception) {
                    promise.reject("SYNC_SCHEDULE", e)
                }
            }, { it.run() })
        } catch (e: Exception) {
            promise.reject("SYNC_SCHEDULE", e)
        }
    }

    @ReactMethod
    fun pickTime(minutes: Int, promise: Promise) {
        val activity = context.currentActivity ?: return promise.resolve(null)
        activity.runOnUiThread {
            try {
                val dialog = TimePickerDialog(activity, { _, hour, minute ->
                    promise.resolve(hour * 60 + minute)
                }, minutes / 60, minutes % 60, true)
                dialog.setOnCancelListener { promise.resolve(null) }
                dialog.show()
            } catch (e: Exception) {
                promise.reject("TIME_PICKER", e)
            }
        }
    }

    @ReactMethod
    fun notificationsEnabled(promise: Promise) = promise.resolve(BalanceAlerts.enabled(context))

    @ReactMethod
    fun notifyBalance(kind: String, title: String, body: String, promise: Promise) {
        try {
            promise.resolve(BalanceAlerts.show(context, kind, title, body))
        } catch (e: Exception) {
            promise.reject("BALANCE_ALERT", e)
        }
    }

    @ReactMethod
    fun openNotificationSettings(promise: Promise) {
        try {
            BalanceAlerts.openSettings(context)
            promise.resolve(null)
        } catch (e: Exception) {
            promise.reject("ALERT_SETTINGS", e)
        }
    }

    @ReactMethod
    fun clearAlerts(promise: Promise) {
        BalanceAlerts.clear(context)
        promise.resolve(null)
    }
}
