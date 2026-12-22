plugins {
    id("com.android.application")
}

// Version SemVer affichée (MAJEURE.MINEURE.CORRECTIF) : fichier VERSION à la racine du dépôt.
val semver = rootProject.file("VERSION").readText().trim()
// Numéro de build, toujours croissant (exigé par Android) : fourni par GitHub Actions, 1 en local.
val buildNumber = (project.findProperty("versionCode") as String?)?.toIntOrNull() ?: 1
// Dépôt GitHub où l'app cherche ses mises à jour (releases publiques).
val updateRepo = (project.findProperty("updateRepo") as String?) ?: "woam-wooaam/Boite-de-jeux"
// Clé de signature fixe (indispensable pour que les mises à jour s'installent par-dessus).
val keystoreFile = System.getenv("KEYSTORE_FILE")

android {
    namespace = "fr.boiteajeux.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "fr.boiteajeux.app"
        minSdk = 24
        targetSdk = 35
        versionCode = buildNumber
        versionName = semver
        buildConfigField("String", "UPDATE_REPO", "\"$updateRepo\"")
    }

    buildFeatures {
        buildConfig = true
    }

    signingConfigs {
        create("release") {
            if (keystoreFile != null) {
                storeFile = file(keystoreFile)
                storePassword = System.getenv("KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KEY_ALIAS") ?: "boiteajeux"
                keyPassword = System.getenv("KEY_PASSWORD") ?: System.getenv("KEYSTORE_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Sans clé (build local), on signe avec la clé de debug pour pouvoir tester.
            signingConfig = if (keystoreFile != null) signingConfigs.getByName("release") else signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
