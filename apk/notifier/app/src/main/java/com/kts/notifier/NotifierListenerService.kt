package com.kts.notifier

import android.app.Notification
import android.content.ComponentName
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

/** 카톡·문자(RCS 포함) 알림을 받아 큐에 넣는다. */
class NotifierListenerService : NotificationListenerService() {
    private val dedup = Dedup()
    private val main = Handler(Looper.getMainLooper())
    private val rekick = Runnable { if (QueueStore.get(filesDir).size() > 0) UploadWorker.kick(this) }

    override fun onListenerConnected() {
        if (QueueStore.get(filesDir).size() > 0) UploadWorker.kick(this)
    }

    override fun onListenerDisconnected() {
        requestRebind(ComponentName(this, NotifierListenerService::class.java))
    }

    override fun onDestroy() {
        main.removeCallbacks(rekick)
        super.onDestroy()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        val n = sbn?.notification ?: return
        if (!Prefs(this).enabled) return
        val source = Payload.sourceOf(sbn.packageName) ?: return
        if (Payload.isSummary(n.flags)) return

        val fields = try { read(n.extras) } catch (_: Exception) { return }
        val text = Payload.textOf(fields)
        if (text.isEmpty()) return
        val sender = Payload.senderOf(fields)
        if (dedup.isDuplicate(Payload.dedupKey(source, sender, text), System.currentTimeMillis())) return

        if (!PinVault(this).has()) {
            LogStore.add(this, null, "PIN 미설정")
            return
        }
        if (QueueStore.get(filesDir).add(source, sender, text) > 0) LogStore.add(this, null, "대기 50건 초과")
        UploadWorker.kick(this)
        // 앞 전송이 막 끝나는 순간에 들어온 글은 KEEP 정책에 묻힐 수 있어 5초 뒤 한 번 더 본다
        main.removeCallbacks(rekick)
        main.postDelayed(rekick, 5_000L)
    }

    private fun read(x: Bundle): NoticeFields {
        @Suppress("DEPRECATION")
        val last = x.getParcelableArray(Notification.EXTRA_MESSAGES)?.lastOrNull() as? Bundle
        return NoticeFields(
            title = x.getCharSequence(Notification.EXTRA_TITLE)?.toString(),
            conversationTitle = x.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE)?.toString(),
            lastMessageSender = last?.getCharSequence("sender")?.toString(),
            text = x.getCharSequence(Notification.EXTRA_TEXT)?.toString(),
            bigText = x.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString(),
            lastMessageText = last?.getCharSequence("text")?.toString(),
        )
    }
}
