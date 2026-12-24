package com.kts.notifier

/** 같은 글이 10초 안에 또 오면 버린다(메모리 · 최근 64개). */
class Dedup(private val windowMs: Long = 10_000L, private val max: Int = 64) {
    private val seen = object : LinkedHashMap<String, Long>(16, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Long>): Boolean = size > max
    }

    @Synchronized
    fun isDuplicate(key: String, now: Long): Boolean {
        val last = seen[key]
        if (last != null && now - last in 0 until windowMs) return true
        seen[key] = now
        return false
    }
}
