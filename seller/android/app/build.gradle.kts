import java.io.FileInputStream
import java.util.Properties

plugins {
    id("com.android.application")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

// Release signing (Google Play upload key). android/key.properties is gitignored and never committed; copy
// key.properties.example and fill it on the release machine / CI secret store only.
val keystoreProperties = Properties()
val keystorePropertiesFile = rootProject.file("key.properties")
if (keystorePropertiesFile.exists()) {
    FileInputStream(keystorePropertiesFile).use { keystoreProperties.load(it) }
}
val hasReleaseKey = listOf("storeFile", "storePassword", "keyAlias", "keyPassword")
    .all { !keystoreProperties.getProperty(it).isNullOrBlank() }

android {
    namespace = "shop.kinan.seller"
    // API 36 (Android 16). Google Play has required targetSdk 36 for new apps and updates since 31 Aug 2026,
    // so 35 can no longer be uploaded; compileSdk is never lower than targetSdk.
    compileSdk = maxOf(flutter.compileSdkVersion, 36)
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    defaultConfig {
        // Proposed production id of Kinan Seller (not registered in the stores yet: owner approval needed before the first
        // upload, an id can never change afterwards). dev / staging add a suffix, so all three install side by side.
        applicationId = "shop.kinan.seller"
        // The shared kinan_shop package brings Firebase (BoM 35), which requires Android 7.0 / API 24.
        minSdk = maxOf(flutter.minSdkVersion, 24)
        // Google Play: new apps and updates must target API 36 (Android 16) since 31 Aug 2026. Never lower this.
        targetSdk = 36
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
    // AGP 9 turns resValues off by default; the flavors set the launcher name (app_name) with resValue.
    buildFeatures {
        resValues = true
    }

    flavorDimensions += "environment"
    productFlavors {
        create("dev") {
            dimension = "environment"
            applicationIdSuffix = ".dev"
            resValue("string", "app_name", "Kinan Seller Dev")
        }
        create("staging") {
            dimension = "environment"
            applicationIdSuffix = ".staging"
            resValue("string", "app_name", "Kinan Seller Staging")
        }
        create("prod") {
            dimension = "environment"
            resValue("string", "app_name", "Kinan Seller")
        }
    }

    signingConfigs {
        if (hasReleaseKey) {
            create("release") {
                storeFile = file(keystoreProperties.getProperty("storeFile"))
                storePassword = keystoreProperties.getProperty("storePassword")
                keyAlias = keystoreProperties.getProperty("keyAlias")
                keyPassword = keystoreProperties.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        release {
            // Without key.properties a release build is signed with the debug key: fine for local testing,
            // refused for the Play bundle (see the check at the end of this file).
            signingConfig = signingConfigs.getByName(if (hasReleaseKey) "release" else "debug")
            // R8: shrink, optimise and obfuscate code; drop unused resources.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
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

dependencies {
    // AppCompat / MaterialComponents themes (styles.xml): flutter_stripe arrives with the shared kinan_shop package
    // and checks the activity theme at start-up, although the seller app takes no payments.
    implementation("com.google.android.material:material:1.12.0")
}

// A production bundle for Google Play must be signed with the upload key, never the debug key.
// KINAN_VERIFY_BUILD=1 (pull-request CI only) lets the build be checked without the key; that bundle is
// debug-signed, is never uploaded anywhere, and Play would reject it.
val verifyOnly = System.getenv("KINAN_VERIFY_BUILD") == "1"
gradle.taskGraph.whenReady {
    val storeBuild = allTasks.any { it.name == "bundleProdRelease" || it.name == "assembleProdRelease" }
    if (storeBuild && !hasReleaseKey && !verifyOnly) {
        throw GradleException("Release signing is not configured: create android/key.properties (see key.properties.example).")
    }
}
