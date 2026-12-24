package com.kts.notifier

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class PayloadTest {
    @Test fun source_세_패키지만_받는다() {
        assertEquals("kakao", Payload.sourceOf("com.kakao.talk"))
        assertEquals("sms", Payload.sourceOf("com.samsung.android.messaging"))
        assertEquals("sms", Payload.sourceOf("com.google.android.apps.messaging"))
        assertNull(Payload.sourceOf("com.kts.notifier"))
        assertNull(Payload.sourceOf(null))
    }

    @Test fun 그룹_요약은_거른다() {
        assertTrue(Payload.isSummary(0x200 or 0x10))
        assertFalse(Payload.isSummary(0x10))
    }

    @Test fun 보낸이_우선순위() {
        assertEquals("제목", Payload.senderOf(NoticeFields(" 제목 ", "대화방", "보낸이")))
        assertEquals("대화방", Payload.senderOf(NoticeFields(" ", "대화방", "보낸이")))
        assertEquals("보낸이", Payload.senderOf(NoticeFields(null, null, "보낸이")))
        assertEquals("", Payload.senderOf(NoticeFields()))
    }

    @Test fun 본문_우선순위() {
        assertEquals("본문", Payload.textOf(NoticeFields(text = " 본문 ", bigText = "다른 긴 글입니다", lastMessageText = "끝")))
        assertEquals("큰글", Payload.textOf(NoticeFields(text = "", bigText = "큰글", lastMessageText = "끝")))
        assertEquals("끝", Payload.textOf(NoticeFields(lastMessageText = "끝")))
    }

    @Test fun 줄임_본문과_합친_본문은_전체를_쓴다() {
        val full = "매가 7억5천\n대출 1억8천\n옥천읍"
        assertEquals(full, Payload.textOf(NoticeFields(text = "매가 7억5천…", bigText = full)))
        assertEquals(full, Payload.textOf(NoticeFields(text = "옥천읍", bigText = full)))
    }

    @Test fun 빈_본문은_빈_문자열() {
        assertEquals("", Payload.textOf(NoticeFields(title = "제목", text = " \n ", bigText = "")))
    }

    @Test fun 길이_자르기() {
        assertEquals(8000, Payload.textOf(NoticeFields(text = "가".repeat(9000))).length)
        assertEquals(60, Payload.senderOf(NoticeFields(title = "나".repeat(100))).length)
        assertEquals("a".repeat(59), Payload.clip("a".repeat(59) + "🏠🏠", 60))
    }

    @Test fun json_이스케이프_왕복() {
        val t = "따옴표 \" 역슬래시 \\ 줄\n바꿈\t탭 🏠 한글"
        val o = JSONObject(Payload.body("test-pin", "kakao", "방 \"이름\"", t))
        assertEquals(setOf("mode", "pin", "source", "sender", "phone", "text"), o.keys().asSequence().toSet())
        assertEquals("intake", o.getString("mode"))
        assertEquals("test-pin", o.getString("pin"))
        assertEquals("kakao", o.getString("source"))
        assertEquals("방 \"이름\"", o.getString("sender"))
        assertEquals("", o.getString("phone"))
        assertEquals(t, o.getString("text"))
    }

    @Test fun 중복_키() {
        val k = Payload.dedupKey("sms", "a", "b")
        assertTrue(Regex("[0-9a-f]{32}").matches(k))
        assertEquals(k, Payload.dedupKey("sms", "a", "b"))
        assertNotEquals(k, Payload.dedupKey("kakao", "a", "b"))
        assertNotEquals(Payload.dedupKey("sms", "ab", ""), k)
    }

    @Test fun 십초_중복() {
        assertTrue(Dedup().run { isDuplicate("k", 0); isDuplicate("k", 9_900) })
        assertFalse(Dedup().run { isDuplicate("k", 0); isDuplicate("k", 10_100) })
        // 차단된 글이 시간을 늘리지 않는다
        assertFalse(Dedup().run { isDuplicate("k", 0); isDuplicate("k", 9_000); isDuplicate("k", 10_100) })
    }

    @Test fun 중복_캐시는_64개() {
        val d = Dedup()
        (0..64).forEach { d.isDuplicate("k$it", 0) }
        assertFalse(d.isDuplicate("k0", 1))
        assertTrue(d.isDuplicate("k64", 1))
    }

    private fun check(http: Int?, body: String?, a: Action, label: String) =
        assertEquals(Outcome(a, label), Payload.classify(http, body))

    @Test fun 응답_200_추가() = check(200, """{"ok":true,"added":true,"rev":3,"title":"x"}""", Action.DONE, "200")
    @Test fun 응답_200_중복() = check(200, """{"ok":true,"skipped":true,"reason":"duplicate"}""", Action.DONE, "200·중복")
    @Test fun 응답_200_매물아님() = check(200, """{"ok":true,"skipped":true,"reason":"non_listing"}""", Action.DONE, "200·통과")
    @Test fun 응답_401() = check(401, """{"ok":false,"code":"bad_token"}""", Action.PIN_BAD, "401")
    @Test fun 응답_400() = check(400, """{"ok":false,"code":"bad_text"}""", Action.DROP, "400")
    @Test fun 응답_413() = check(413, """{"ok":false,"code":"too_long"}""", Action.DROP, "413")
    @Test fun 응답_5xx와_429는_재시도() {
        check(500, "", Action.RETRY, "재시도 대기")
        check(429, null, Action.RETRY, "재시도 대기")
        check(503, """{"ok":false,"code":"kv_fail"}""", Action.RETRY, "재시도 대기")
        check(503, """{"ok":false,"code":"kv_missing"}""", Action.DROP, "503")
    }
    @Test fun 응답_없음() = check(null, null, Action.RETRY, "재시도 대기")
    @Test fun 와이파이_로그인_화면은_성공이_아니다() {
        check(200, "<html>login</html>", Action.RETRY, "재시도 대기")
        check(302, "", Action.RETRY, "재시도 대기")
        check(200, """{"ok":false,"code":"no_pin"}""", Action.DROP, "200·오류")
    }
}
