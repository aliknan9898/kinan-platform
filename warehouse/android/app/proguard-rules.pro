# R8 rules for the Kinan Warehouse release build. The Flutter Gradle plugin and each plugin (Firebase, image_picker,
# app_links, flutter_secure_storage, sign_in_with_apple, google_sign_in) ship their own consumer rules; add a rule
# here only for a class that R8 removes or renames by mistake, with the reason.

# Flutter's deferred-components support references Play Core classes the app does not include.
-dontwarn com.google.android.play.core.**

# Keep line numbers for readable crash stack traces (the mapping file is uploaded with each Play release).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
