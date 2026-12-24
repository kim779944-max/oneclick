// AGP 9.6.0 은 Kotlin 2.5.0 을 내장한다 — org.jetbrains.kotlin.android 는 선언하지 않는다(선언하면 오류).
plugins {
    id("com.android.application") version "9.6.0" apply false
}
