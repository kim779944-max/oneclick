package com.kts.notifier

import android.content.Context
import android.content.SharedPreferences

/** 스위치·상태값(본문·PIN 원문 없음). */
class Prefs(ctx: Context) {
    val sp: SharedPreferences =
        ctx.applicationContext.getSharedPreferences("kts_notifier_prefs", Context.MODE_PRIVATE)

    var enabled: Boolean
        get() = sp.getBoolean("enabled", true)
        set(v) = sp.edit().putBoolean("enabled", v).apply()

    var pinBad: Boolean
        get() = sp.getBoolean("pin_bad", false)
        set(v) = sp.edit().putBoolean("pin_bad", v).apply()

    var lastSent: Long
        get() = sp.getLong("last_sent", 0L)
        set(v) = sp.edit().putLong("last_sent", v).apply()
}
