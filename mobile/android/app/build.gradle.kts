plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "shop.kinan.app"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // Production id. dev / staging add a suffix (see productFlavors), so all three install side by side.
        applicationId = "shop.kinan.app"
        minSdk = flutter.minSdkVersion
        // Google Play: new apps and updates must target API 36 (Android 16) since 31 Aug 2026. Never lower this.
        targetSdk = maxOf(flutter.targetSdkVersion, 36)
        // Uses the version code from pubspec.yaml. When using split APKs, 1000 * ABI_VERSION
        // is added automatically by Flutter. (https://developer.android.com/studio/build/configure-apk-splits#configure-APK-versions)
        // You can force using the value of versionCode by specifying the `-P force-version-code-ignoring-abi=true`
        // flag during build.
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    // One flavor per backend environment. Run with the matching define file, e.g.
    //   flutter run --flavor dev --dart-define-from-file=config/dev.json
    // lib/core/config/app_config.dart refuses to start when the flavor and the define file disagree.
    flavorDimensions += "environment"
    productFlavors {
        create("dev") {
            dimension = "environment"
            applicationIdSuffix = ".dev"
            resValue("string", "app_name", "KINAN Dev")
        }
        create("staging") {
            dimension = "environment"
            applicationIdSuffix = ".staging"
            resValue("string", "app_name", "KINAN Staging")
        }
        create("prod") {
            dimension = "environment"
            resValue("string", "app_name", "KINAN")
        }
    }

    buildTypes {
        release {
            // Store signing (upload key) is configured in Phase "release" from key.properties, never committed.
            // Until then release builds use the debug key and cannot be uploaded to Google Play.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

flutter {
    source = "../.."
}
