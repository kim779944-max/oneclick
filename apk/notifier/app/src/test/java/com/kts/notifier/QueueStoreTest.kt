package com.kts.notifier

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class QueueStoreTest {
    @get:Rule val tmp = TemporaryFolder()
    private var clock = 1_000L
    private val file by lazy { File(tmp.root, "queue.json") }
    private val q by lazy { QueueStore(file) { clock } }

    @Test fun 넣은_순서대로_꺼내고_다시_열어도_남는다() {
        q.add("kakao", "방", "첫째 \"글\"\n🏠")
        q.add("sms", "나", "둘째")
        val again = QueueStore(file) { clock }
        assertEquals("첫째 \"글\"\n🏠", again.peek()!!.text)
        again.remove(again.peek()!!.id)
        assertEquals("둘째", again.peek()!!.text)
    }

    @Test fun 오십건_상한() {
        repeat(50) { assertEquals(0, q.add("sms", "s", "t$it")) }
        assertEquals(1, q.add("sms", "s", "t50"))
        assertEquals(50, q.size())
        assertEquals("t1", q.peek()!!.text)
    }

    @Test fun 스물네시간_지나면_파일에서도_지운다() {
        q.add("sms", "s", "오래된 글")
        clock += QueueStore.TTL_MS - 1
        assertEquals(1, q.size())
        clock += 1
        assertNull(q.peek())
        assertFalse(file.exists())
    }

    @Test fun 여덟번_실패하면_지운다() {
        q.add("sms", "s", "t")
        val id = q.peek()!!.id
        repeat(7) { assertFalse(q.fail(id)) }
        assertEquals(7, q.peek()!!.attempts)
        assertTrue(q.fail(id))
        assertEquals(0, q.size())
    }

    @Test fun 보낸_글은_본문이_남지_않는다() {
        q.add("sms", "s", "비밀 본문")
        q.add("sms", "s", "남을 글")
        q.remove(q.peek()!!.id)
        assertFalse(file.readText().contains("비밀 본문"))
        assertFalse(File(file.path + ".tmp").exists())
    }

    @Test fun 깨진_파일은_버리고_새로_시작() {
        file.writeText("{깨짐")
        assertEquals(0, q.size())
        q.add("sms", "s", "t")
        assertEquals(1, q.size())
    }
}
