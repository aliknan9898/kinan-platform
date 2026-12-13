package shop.kinan.app

import android.Manifest
import androidx.activity.result.contract.ActivityResultContracts
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/** FlutterFragmentActivity: Stripe's PaymentSheet (cards, Google Pay) needs a fragment activity. */
class MainActivity : FlutterFragmentActivity() {
    private var pendingCamera: MethodChannel.Result? = null
    private val requestCamera = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        pendingCamera?.success(granted)
        pendingCamera = null
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "kinan/task").setMethodCallHandler { call, result ->
            when (call.method) {
                "minimize" -> result.success(moveTaskToBack(true))
                "camera" -> if (pendingCamera != null) result.success(false) else {
                    pendingCamera = result
                    requestCamera.launch(Manifest.permission.CAMERA)
                }
                else -> result.notImplemented()
            }
        }
    }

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
