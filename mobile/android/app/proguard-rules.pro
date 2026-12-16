# ORA release build R8 rules.
# Flutter's Gradle plugin force-enables minification for release builds and
# requires this file to exist (FlutterPlugin.kt). Plugin-provided consumer
# rules cover most needs; keep app-specific additions minimal.

# Firebase/Play-services reflection surface.
-dontwarn com.google.android.gms.**
-dontwarn com.google.firebase.**

# OkHttp/Okio used transitively by plugins.
-dontwarn okhttp3.**
-dontwarn okio.**
