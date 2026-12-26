group = "dev.tilawa.flutter"
version = "3.0.0"

buildscript {
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle:9.3.1")
    }
}

plugins {
    id("com.android.library")
}

android {
    namespace = "dev.tilawa.flutter"
    compileSdk = 36
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    defaultConfig {
        minSdk = 24 // the Tilawa Android SDK's floor
    }
}

kotlin {
    compilerOptions {
        jvmTarget = org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17
    }
}

dependencies {
    // LiteRT fork of tilawa-android (-30 MB on arm64-v8a vs onnxruntime-android, native C Fbank in libtilawa.so).
    implementation("dev.tilawa:tilawa-android:3.0.0-litert")
}
