package shop.kinan.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterFragmentActivity

/** FlutterFragmentActivity: Stripe's PaymentSheet (cards, Google Pay) needs a fragment activity. */
class MainActivity : FlutterFragmentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createOrderUpdatesChannel()
    }

    /**
     * Android 8+: notifications need a channel. The backend sends order, consolidation, tracking and return updates
     * on "kinan_orders" (src/services/fcm.js); creating an existing channel again only updates its name.
     */
    private fun createOrderUpdatesChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            ORDER_UPDATES_CHANNEL,
            getString(R.string.notification_channel_orders),
            NotificationManager.IMPORTANCE_HIGH,
        )
        channel.description = getString(R.string.notification_channel_orders_description)
        manager.createNotificationChannel(channel)
    }

    companion object {
        const val ORDER_UPDATES_CHANNEL = "kinan_orders"
    }
}
