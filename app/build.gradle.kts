plugins {
    id("com.android.application")
}

android {
    namespace = "fr.boiteajeux.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "fr.boiteajeux.app"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Signé avec la clé de debug pour pouvoir l'installer directement.
            // Pour le Play Store, crée ta propre clé (Build > Generate Signed Bundle / APK).
            signingConfig = signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
