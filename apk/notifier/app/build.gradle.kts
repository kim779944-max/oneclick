plugins {
    id("com.android.application")
}

// 릴리스 서명 재료는 환경변수(GitHub Secrets)로만 받는다. 없으면 서명 없는 릴리스가 나온다.
val ksPath: String? = System.getenv("KTS_NOTIFIER_KEYSTORE_PATH")?.takeIf { it.isNotBlank() }

android {
    namespace = "com.kts.notifier"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.kts.notifier"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
    }

    signingConfigs {
        if (ksPath != null) {
            create("release") {
                storeFile = file(ksPath)
                storePassword = System.getenv("KTS_NOTIFIER_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("KTS_NOTIFIER_KEY_ALIAS")
                keyPassword = System.getenv("KTS_NOTIFIER_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.work:work-runtime-ktx:2.12.0")
    testImplementation("junit:junit:4.13.2")
    // 시험 전용: android.jar 의 org.json 은 JVM 단위 시험에서 빈 껍데기라 실물이 필요하다(APK 에는 안 들어간다).
    testImplementation("org.json:json:20251224")
}
