package expo.modules.cookingtimer

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val CHANNEL = "countdown"
private const val TAG = "countdown-"
private const val NOTIFICATION = 1
private const val STEP = "mussKubaStep"
private const val ACTION = "com.musskuba.app.OPEN_STEP"

/**
 * A silent notification that counts down to the end of a timer. Android draws the clock and takes the notification away at the end,
 * so nothing of the app has to run in between. The alarm itself comes from expo-notifications and doesn't depend on this.
 */
class CookingTimerModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CookingTimer")

    Events("onOpen")

    // False when it couldn't be shown, for example while notifications are not allowed yet.
    Function("show") { id: String, title: String, text: String, end: Double, step: Int ->
      show(id, title, text, end.toLong(), step)
    }

    Function("hide") { id: String ->
      hide(id)
    }

    // The ones on screen now, also from before the app was closed.
    Function("shown") {
      val active = manager()?.activeNotifications ?: emptyArray()
      active.mapNotNull { it.tag }.filter { it.startsWith(TAG) }.map { it.removePrefix(TAG) }
    }

    // The step whose countdown opened the app, once. -1 when it was opened another way.
    Function("takeStep") {
      takeStep(appContext.currentActivity?.intent)
    }

    OnNewIntent { intent ->
      val step = takeStep(intent)
      if (step >= 0) {
        sendEvent("onOpen", mapOf("step" to step))
      }
    }
  }

  private fun manager(): NotificationManager? =
    appContext.reactContext?.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager

  private fun hide(id: String) {
    manager()?.cancel(TAG + id, NOTIFICATION)
  }

  private fun takeStep(intent: Intent?): Int {
    if (intent?.action != ACTION) {
      return -1
    }
    val step = intent.getIntExtra(STEP, -1)
    intent.removeExtra(STEP)
    return step
  }

  private fun show(id: String, title: String, text: String, end: Long, step: Int): Boolean {
    val context = appContext.reactContext ?: return false
    val manager = manager() ?: return false
    val left = end - System.currentTimeMillis()
    if (left <= 0 || !manager.areNotificationsEnabled()) {
      return false
    }
    channel(manager)

    val builder = NotificationCompat.Builder(context, CHANNEL)
      .setSmallIcon(icon(context))
      .setColor(0xFF1B3FAB.toInt())
      .setContentTitle(title)
      .setContentText(text)
      .setStyle(NotificationCompat.BigTextStyle().bigText(text))
      .setWhen(end)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setChronometerCountDown(true)
      .setTimeoutAfter(left)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

    // Android 16 and later: ask for the status bar chip. Older versions ignore it.
    val extras = Bundle()
    extras.putBoolean("android.requestPromotedOngoing", true)
    builder.addExtras(extras)

    open(context, step)?.let { builder.setContentIntent(it) }
    manager.notify(TAG + id, NOTIFICATION, builder.build())
    return true
  }

  private fun channel(manager: NotificationManager) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      return
    }
    // Silent, but not "low": Android can hide low ones from the lock screen.
    val channel = NotificationChannel(CHANNEL, "Timers on the lock screen", NotificationManager.IMPORTANCE_DEFAULT)
    channel.description = "Counts down while a timer runs"
    channel.setSound(null, null)
    channel.enableVibration(false)
    channel.setShowBadge(false)
    channel.lockscreenVisibility = NotificationCompat.VISIBILITY_PUBLIC
    manager.createNotificationChannel(channel)
  }

  private fun icon(context: Context): Int {
    val own = context.resources.getIdentifier("notification_icon", "drawable", context.packageName)
    return if (own != 0) own else context.applicationInfo.icon
  }

  private fun open(context: Context, step: Int): PendingIntent? {
    val app = context.packageManager.getLaunchIntentForPackage(context.packageName)?.component ?: return null
    val intent = Intent(ACTION)
      .setComponent(app)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      .putExtra(STEP, step)
    return PendingIntent.getActivity(context, step, intent, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
  }
}
