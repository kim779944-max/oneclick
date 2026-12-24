package com.kts.notifier

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.Worker
import androidx.work.WorkerParameters
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.TimeUnit

/** 큐를 앞에서부터 한 건씩 보낸다. */
class UploadWorker(ctx: Context, params: WorkerParameters) : Worker(ctx, params) {

    override fun doWork(): Result {
        val ctx = applicationContext
        val prefs = Prefs(ctx)
        val queue = QueueStore.get(ctx.filesDir)
        while (!isStopped && prefs.enabled) {
            val item = queue.peek() ?: break
            val pin = PinVault(ctx).load() ?: break
            val (http, body) = post(Payload.body(pin, item.source, item.sender, item.text))
            val r = Payload.classify(http, body)
            when (r.action) {
                Action.DONE -> {
                    queue.remove(item.id)
                    prefs.lastSent = System.currentTimeMillis()
                    prefs.pinBad = false
                    LogStore.add(ctx, item.source, r.label)
                }
                Action.PIN_BAD -> {
                    queue.remove(item.id)
                    prefs.pinBad = true
                    LogStore.add(ctx, item.source, r.label)
                    return Result.success() // 남은 글은 PIN 을 다시 저장하면 이어서 간다
                }
                Action.DROP -> {
                    queue.remove(item.id)
                    LogStore.add(ctx, item.source, r.label)
                }
                Action.RETRY -> {
                    val dropped = queue.fail(item.id)
                    if (dropped) LogStore.add(ctx, item.source, "재시도 초과")
                    else if (item.attempts == 0) LogStore.add(ctx, item.source, r.label)
                    return Result.retry()
                }
            }
            try { Thread.sleep(500) } catch (_: InterruptedException) { break }
        }
        return Result.success()
    }

    companion object {
        private const val NAME = "kts-notifier-upload"

        fun kick(ctx: Context) {
            val req = OneTimeWorkRequestBuilder<UploadWorker>()
                .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 10_000L, TimeUnit.MILLISECONDS)
                .build()
            WorkManager.getInstance(ctx).enqueueUniqueWork(NAME, ExistingWorkPolicy.KEEP, req)
        }

        /** (HTTP 코드, 응답 본문). 연결 실패·타임아웃이면 코드가 null. 요청·응답은 기록하지 않는다. */
        fun post(json: String): Pair<Int?, String?> {
            var c: HttpURLConnection? = null
            return try {
                c = URL(Payload.ENDPOINT).openConnection() as HttpURLConnection
                val bytes = json.toByteArray(Charsets.UTF_8)
                c.requestMethod = "POST"
                c.connectTimeout = 10_000
                c.readTimeout = 15_000
                c.instanceFollowRedirects = false // PIN 이 다른 주소로 따라가지 않게
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8")
                c.setRequestProperty("Accept", "application/json")
                c.setRequestProperty("User-Agent", Payload.USER_AGENT)
                c.setFixedLengthStreamingMode(bytes.size)
                c.outputStream.use { it.write(bytes) }
                val code = c.responseCode
                val s = if (code >= 400) c.errorStream else c.inputStream
                code to s?.use { it.readBytes().toString(Charsets.UTF_8) }
            } catch (_: Exception) {
                null to null
            } finally {
                c?.disconnect()
            }
        }
    }
}
