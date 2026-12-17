package shop.kinan.seller

import android.content.Intent
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

/**
 * Hands kinanseller://signin links (the end of "Continue with Google" in the browser) to Dart
 * (lib/features/auth/data/google_sign_in_links.dart). Any other link is ignored.
 */
class MainActivity : FlutterActivity() {
    private var channel: MethodChannel? = null
    private var initial: String? = null

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        initial = signInLink(intent)
        channel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "shop.kinan.seller/signin").also {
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
        return if (data.scheme == "kinanseller" && data.host == "signin") data.toString() else null
    }
}
