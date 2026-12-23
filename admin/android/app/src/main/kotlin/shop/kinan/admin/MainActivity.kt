package shop.kinan.admin

import android.content.Intent
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * Hands kinanadmin://signin links (the end of "Continue with Google" in the browser) to Dart
 * (lib/features/access/data/google_sign_in_links.dart). Any other link is ignored.
 */
class MainActivity : FlutterActivity() {
    private var channel: MethodChannel? = null
    private var initial: String? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        initial = signInLink(intent)
        channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shop.kinan.admin/signin").also {
            it.setMethodCallHandler { call, result ->
                if (call.method == "initialLink") {
                    result.success(initial)
                    initial = null
                } else {
                    result.notImplemented()
                }
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        signInLink(intent)?.let { channel?.invokeMethod("link", it) }
    }

    private fun signInLink(intent: Intent?): String? {
        val data = intent?.data ?: return null
        return if (data.scheme == "kinanadmin" && data.host == "signin") data.toString() else null
    }
}
