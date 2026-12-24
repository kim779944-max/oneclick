package com.kts.notifier

import java.security.MessageDigest
import org.json.JSONObject

/** 알림에서 꺼낸 글자들 — 안드로이드 클래스 없이 다루려고 따로 둔다. */
data class NoticeFields(
    val title: String? = null,
    val conversationTitle: String? = null,
    val lastMessageSender: String? = null,
    val text: String? = null,
    val bigText: String? = null,
    val lastMessageText: String? = null,
)

enum class Action { DONE, PIN_BAD, DROP, RETRY }

data class Outcome(val action: Action, val label: String)

/** 순수 함수 모음(Android import 0). */
object Payload {
    const val ENDPOINT = "https://oneclick-4ex.pages.dev/api/listing2"
    const val USER_AGENT = "KTS-Notifier/1.0"
    const val TEST_WORD = "연결 테스트"
    const val MAX_TEXT = 8000
    const val MAX_SENDER = 60
    const val FLAG_GROUP_SUMMARY = 0x200

    fun sourceOf(pkg: String?): String? = when (pkg) {
        "com.kakao.talk" -> "kakao"
        "com.samsung.android.messaging", "com.google.android.apps.messaging" -> "sms"
        else -> null
    }

    fun isSummary(flags: Int): Boolean = (flags and FLAG_GROUP_SUMMARY) != 0

    fun senderOf(f: NoticeFields): String =
        clip(firstFilled(f.title, f.conversationTitle, f.lastMessageSender), MAX_SENDER)

    /**
     * TEXT → BIG_TEXT → MESSAGES 순서.
     * 다만 BIG_TEXT 가 TEXT 를 품고 더 길면(줄임 표시·여러 글 합침) BIG_TEXT 전체를 한 건으로 쓴다.
     */
    fun textOf(f: NoticeFields): String {
        val text = f.text.orEmpty().trim()
        val big = f.bigText.orEmpty().trim()
        val core = text.trimEnd('…', '.', ' ', '\n')
        if (core.isNotEmpty() && big.length > text.length && big.contains(core)) return clip(big, MAX_TEXT)
        return clip(firstFilled(text, big, f.lastMessageText), MAX_TEXT)
    }

    private fun firstFilled(vararg v: String?): String =
        v.firstOrNull { !it.isNullOrBlank() }.orEmpty()

    fun clip(s: String, max: Int): String {
        val t = s.trim()
        if (t.length <= max) return t
        // 이모지 한가운데서 자르지 않는다
        val end = if (Character.isHighSurrogate(t[max - 1])) max - 1 else max
        return t.substring(0, end)
    }

    fun dedupKey(source: String, sender: String, text: String): String =
        MessageDigest.getInstance("SHA-256")
            .digest("$source\u0000$sender\u0000$text".toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
            .take(32)

    fun body(pin: String, source: String, sender: String, text: String): String =
        JSONObject()
            .put("mode", "intake")
            .put("pin", pin)
            .put("source", source)
            .put("sender", clip(sender, MAX_SENDER))
            .put("phone", "")
            .put("text", clip(text, MAX_TEXT))
            .toString()

    /** http 가 null 이면 연결 실패·타임아웃. */
    fun classify(http: Int?, body: String?): Outcome {
        if (http == null) return Outcome(Action.RETRY, "재시도 대기")
        val json = try { JSONObject(body.orEmpty()) } catch (_: Exception) { null }
        val code = json?.optString("code").orEmpty()
        return when {
            http == 200 -> when {
                json == null -> Outcome(Action.RETRY, "재시도 대기") // 공용 와이파이 로그인 화면 등
                !json.optBoolean("ok") -> Outcome(Action.DROP, "200·오류")
                !json.optBoolean("skipped") -> Outcome(Action.DONE, "200")
                json.optString("reason") == "duplicate" -> Outcome(Action.DONE, "200·중복")
                else -> Outcome(Action.DONE, "200·통과")
            }
            http == 401 -> Outcome(Action.PIN_BAD, "401")
            http == 503 && code == "kv_missing" -> Outcome(Action.DROP, "503")
            http == 408 || http == 429 || http >= 500 || http in 300..399 -> Outcome(Action.RETRY, "재시도 대기")
            else -> Outcome(Action.DROP, http.toString())
        }
    }
}
