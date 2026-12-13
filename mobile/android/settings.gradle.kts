pluginManagement {
    val flutterSdkPath =
        run {
            val properties = java.util.Properties()
            file("local.properties").inputStream().use { properties.load(it) }
            val flutterSdkPath = properties.getProperty("flutter.sdk")
            require(flutterSdkPath != null) { "flutter.sdk not set in local.properties" }
            flutterSdkPath
        }

    includeBuild("$flutterSdkPath/packages/flutter_tools/gradle")

    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

plugins {
    id("dev.flutter.flutter-plugin-loader") version "1.0.0"
    id("com.android.application") version "9.3.1" apply false
    id("org.jetbrains.kotlin.android") version "2.4.20" apply false
}

include(":app")

// flutter_inappwebview_android 1.1.3 still asks for the legacy, non-optimizing
// ProGuard defaults removed in AGP 9. Adapt only that dependency in the local
// Gradle workspace. Leave the shared pub cache and app shrinker rules intact.
findProject(":flutter_inappwebview_android")?.let { webView ->
    val upstream = webView.projectDir
    val script = upstream.resolve("build.gradle")
    val legacy = "getDefaultProguardFile('proguard-android.txt')"
    if (script.isFile && script.readText().contains(legacy)) {
        val local = rootDir.resolve(".gradle/webview-compat/${upstream.parentFile.name}/android")
        local.mkdirs()
        upstream.resolve("src").copyRecursively(local.resolve("src"), overwrite = true)
        upstream.resolve("proguard-rules.pro").copyTo(local.resolve("proguard-rules.pro"), overwrite = true)
        local.resolve("build.gradle").writeText(
            script.readText()
                .replace(legacy, "getDefaultProguardFile('proguard-android-optimize.txt')")
                .replace("compileSdk 34", "compileSdk 36")
        )
        webView.projectDir = local
    }
}
