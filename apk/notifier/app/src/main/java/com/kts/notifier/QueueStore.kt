package com.kts.notifier

import java.io.File
import java.util.UUID
import org.json.JSONArray
import org.json.JSONObject

data class QueueItem(
    val id: String,
    val ts: Long,
    val source: String,
    val sender: String,
    val text: String,
    val attempts: Int = 0,
)

/** 앱 전용 파일 큐 — 최대 50건 · 24시간. 보냈거나 못 보낼 글은 본문까지 바로 지운다. */
class QueueStore(private val file: File, private val now: () -> Long = System::currentTimeMillis) {

    /** 넘쳐서 버린 건수를 돌려준다. */
    @Synchronized
    fun add(source: String, sender: String, text: String): Int {
        val all = load() + QueueItem(UUID.randomUUID().toString(), now(), source, sender, text)
        save(all.takeLast(MAX_ITEMS))
        return (all.size - MAX_ITEMS).coerceAtLeast(0)
    }

    @Synchronized
    fun peek(): QueueItem? = load().firstOrNull()

    @Synchronized
    fun size(): Int = load().size

    @Synchronized
    fun remove(id: String) = save(load().filter { it.id != id })

    /** 실패 1회를 적는다. 8회를 다 쓴 글은 지우고 true 를 돌려준다. */
    @Synchronized
    fun fail(id: String): Boolean {
        val all = load()
        val tries = (all.firstOrNull { it.id == id } ?: return false).attempts + 1
        if (tries >= MAX_ATTEMPTS) {
            save(all.filter { it.id != id })
            return true
        }
        save(all.map { if (it.id == id) it.copy(attempts = tries) else it })
        return false
    }

    /** 읽을 때마다 24시간 지난 글을 파일에서도 지운다. */
    private fun load(): List<QueueItem> {
        if (!file.exists()) return emptyList()
        val all = try {
            val a = JSONArray(file.readText(Charsets.UTF_8))
            (0 until a.length()).map { i ->
                val o = a.getJSONObject(i)
                QueueItem(
                    o.getString("id"), o.getLong("ts"), o.getString("source"),
                    o.getString("sender"), o.getString("text"), o.optInt("attempts"),
                )
            }
        } catch (_: Exception) {
            file.delete()
            return emptyList()
        }
        val live = all.filter { now() - it.ts < TTL_MS }
        if (live.size != all.size) save(live)
        return live
    }

    private fun save(items: List<QueueItem>) {
        if (items.isEmpty()) {
            file.delete()
            return
        }
        val a = JSONArray()
        items.forEach {
            a.put(
                JSONObject().put("id", it.id).put("ts", it.ts).put("source", it.source)
                    .put("sender", it.sender).put("text", it.text).put("attempts", it.attempts),
            )
        }
        val tmp = File(file.path + ".tmp")
        tmp.writeText(a.toString(), Charsets.UTF_8)
        if (!tmp.renameTo(file)) {
            file.writeText(a.toString(), Charsets.UTF_8)
            tmp.delete()
        }
    }

    companion object {
        const val MAX_ITEMS = 50
        const val MAX_ATTEMPTS = 8
        const val TTL_MS = 24L * 60 * 60 * 1000

        @Volatile private var shared: QueueStore? = null

        fun get(filesDir: File): QueueStore = shared ?: synchronized(this) {
            shared ?: QueueStore(File(filesDir, "queue.json")).also { shared = it }
        }
    }
}
