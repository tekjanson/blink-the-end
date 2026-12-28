import java.util.Properties

plugins {
    id("com.android.application")
}

val clusterDir = listOf(
    File(rootProject.projectDir.parentFile.parentFile, ".cluster"),
    File(rootProject.projectDir.parentFile, ".cluster")
).firstOrNull { it.exists() } ?: File(rootProject.projectDir.parentFile, ".cluster")

// Optional local AdMob ID overrides (git-ignored)
val adsProps = Properties().apply {
    val f = File(clusterDir, "play-ads.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}

fun adProp(envKey: String, propKey: String, fallback: String): String =
    System.getenv(envKey)?.takeIf { it.isNotBlank() }
        ?: adsProps.getProperty(propKey)?.takeIf { it.isNotBlank() }
        ?: fallback

val appVersionName: String = (project.findProperty("appVersionName") as String?) ?: "3.0.28"
val appVersionCode: Int = ((project.findProperty("appVersionCode") as String?) ?: "30028").toInt()
val adsDefaultEnabled: String = (project.findProperty("adsEnabledDefault") as String?) ?: "false"

val releaseKeystorePath: String? = System.getenv("PLAY_KEYSTORE_PATH")?.takeIf { it.isNotBlank() }
val releaseKeystore = if (releaseKeystorePath != null) File(releaseKeystorePath) else File(clusterDir, "play-upload-keystore.jks")
val releaseKeyAlias: String = System.getenv("PLAY_KEYSTORE_ALIAS")?.takeIf { it.isNotBlank() } ?: "upload"
val releasePassFile = File(clusterDir, "play-upload-keystore.pass")
val releaseKsPass: String = System.getenv("PLAY_KEYSTORE_PASS")
    ?: (if (releasePassFile.exists()) releasePassFile.readText().trim() else "")

android {
    namespace = "tekjanson.blink_the_end"
    compileSdk = 36

    defaultConfig {
        applicationId = "tekjanson.blink_the_end"
        minSdk = 26
        targetSdk = 36
        versionCode = appVersionCode
        versionName = appVersionName

        // Default OFF while in development; flip via -PadsEnabledDefault=true for live revenue
        buildConfigField("boolean", "ADS_ENABLED_DEFAULT", adsDefaultEnabled)
        buildConfigField(
            "String",
            "ADMOB_BANNER_ID",
            "\"${adProp("ADMOB_BANNER_ID", "bannerId", "ca-app-pub-3940256099942544/6300978111")}\""
        )
        buildConfigField(
            "String",
            "ADMOB_INTERSTITIAL_ID",
            "\"${adProp("ADMOB_INTERSTITIAL_ID", "interstitialId", "ca-app-pub-3940256099942544/1033173712")}\""
        )
        buildConfigField(
            "String",
            "ADMOB_REWARDED_ID",
            "\"${adProp("ADMOB_REWARDED_ID", "rewardedId", "ca-app-pub-3940256099942544/5224354917")}\""
        )
        manifestPlaceholders["admobAppId"] = adProp(
            "ADMOB_APP_ID",
            "appId",
            "ca-app-pub-3940256099942544~3347511713"
        )
    }

    signingConfigs {
        if (releaseKeystore.exists() && releaseKsPass.isNotEmpty()) {
            create("release") {
                storeFile = releaseKeystore
                storePassword = releaseKsPass
                keyAlias = releaseKeyAlias
                keyPassword = releaseKsPass
            }
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        release {
            if (signingConfigs.findByName("release") != null) {
                signingConfig = signingConfigs.getByName("release")
            }
            isMinifyEnabled = false
        }
        debug {
            manifestPlaceholders["admobAppId"] = "ca-app-pub-3940256099942544~3347511713"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }

    packaging {
        resources {
            excludes += listOf("META-INF/LICENSE*", "META-INF/NOTICE*")
        }
    }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("com.google.android.gms:play-services-ads:23.0.0")
}
