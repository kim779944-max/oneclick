package com.kts.notifier

import android.content.Context
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** 최근 10줄 — 시각 · 카톡/문자 · 코드만. 본문·이름·번호·PIN 은 받지도 않는다. */
object LogStore {
    private const val KEY = "log"
    private const val MAX = 10

    @Synchronized
    fun add(ctx: Context, source: String?, label: String) {
        val kind = when (source) { "kakao" -> "카톡 · "; "sms" -> "문자 · "; else -> "" }
        val line = SimpleDateFormat("HH:mm", Locale.KOREA).format(Date()) + " · " + kind + label
        val sp = Prefs(ctx).sp
        val lines = (listOf(line) + read(ctx)).take(MAX)
        sp.edit().putString(KEY, lines.joinToString("\n")).apply()
    }

    fun read(ctx: Context): List<String> =
        Prefs(ctx).sp.getString(KEY, "").orEmpty().split("\n").filter { it.isNotBlank() }
}
