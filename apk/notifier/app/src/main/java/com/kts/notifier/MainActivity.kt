package com.kts.notifier

import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Intent
import android.content.SharedPreferences
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import android.view.WindowInsets
import android.view.inputmethod.InputMethodManager
import android.widget.Button
import android.widget.EditText
import android.widget.Switch
import android.widget.TextView
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.concurrent.thread

/** 화면 한 장: 스위치·배지 / PIN / 연결 테스트 / 최근 로그. */
class MainActivity : Activity(), SharedPreferences.OnSharedPreferenceChangeListener {
    private lateinit var prefs: Prefs
    private lateinit var vault: PinVault
    private var testing = false

    override fun onCreate(b: Bundle?) {
        super.onCreate(b)
        setContentView(R.layout.main)
        prefs = Prefs(this)
        vault = PinVault(this)
        fitSystemBars(findViewById(R.id.root))

        findViewById<Switch>(R.id.sw).setOnCheckedChangeListener { _, on ->
            if (prefs.enabled != on) {
                prefs.enabled = on
                if (on) kickIfWaiting()
            }
        }
        findViewById<View>(R.id.badgeAccess).setOnClickListener {
            open(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
        findViewById<View>(R.id.badgeBattery).setOnClickListener { openBattery() }
        findViewById<View>(R.id.badgePin).setOnClickListener { findViewById<View>(R.id.pin).requestFocus() }
        findViewById<View>(R.id.save).setOnClickListener { onSavePin() }
        findViewById<View>(R.id.test).setOnClickListener { onTest() }
    }

    override fun onResume() {
        super.onResume()
        prefs.sp.registerOnSharedPreferenceChangeListener(this)
        kickIfWaiting()
        render()
    }

    override fun onPause() {
        prefs.sp.unregisterOnSharedPreferenceChangeListener(this)
        super.onPause()
    }

    override fun onSharedPreferenceChanged(sp: SharedPreferences?, key: String?) {
        runOnUiThread { render() }
    }

    private fun kickIfWaiting() {
        if (prefs.enabled && vault.has() && QueueStore.get(filesDir).size() > 0) UploadWorker.kick(this)
    }

    private fun render() {
        findViewById<Switch>(R.id.sw).isChecked = prefs.enabled

        val access = Settings.Secure.getString(contentResolver, "enabled_notification_listeners").orEmpty()
            .split(":").any { ComponentName.unflattenFromString(it)?.packageName == packageName }
        badge(R.id.badgeAccess, if (access) "알림 접근 · 허용됨" else "알림 접근 · 꺼짐", !access)

        val free = batteryFree()
        badge(R.id.badgeBattery, if (free) "배터리 · 제한 없음" else "배터리 · 최적화됨", !free)

        val last = prefs.lastSent
        val at = if (last == 0L) "없음" else SimpleDateFormat("MM-dd HH:mm", Locale.KOREA).format(Date(last))
        badge(R.id.badgeLast, "마지막 전송 · $at", false)

        badge(R.id.badgePin, "PIN 확인", true)
        findViewById<View>(R.id.badgePin).visibility = if (prefs.pinBad) View.VISIBLE else View.GONE

        val has = vault.has()
        findViewById<EditText>(R.id.pin).setHint(if (has) R.string.pin_saved else R.string.pin_hint)
        findViewById<Button>(R.id.test).apply {
            isEnabled = has && !testing
            alpha = if (isEnabled) 1f else 0.4f
        }

        val lines = LogStore.read(this)
        findViewById<TextView>(R.id.log).text =
            if (lines.isEmpty()) getString(R.string.log_empty) else lines.joinToString("\n")
    }

    private fun badge(id: Int, label: String, alert: Boolean) = findViewById<TextView>(id).run {
        text = label
        setBackgroundResource(if (alert) R.drawable.badge_alert else R.drawable.badge)
        setTextColor(getColor(if (alert) R.color.org2 else R.color.ink2))
    }

    private fun onSavePin() {
        val box = findViewById<EditText>(R.id.pin)
        val pin = box.text.toString().trim()
        if (pin.isEmpty()) {
            if (!vault.has()) return result(R.string.pin_empty)
            AlertDialog.Builder(this)
                .setMessage(R.string.pin_delete_ask)
                .setPositiveButton(R.string.pin_delete) { _, _ ->
                    vault.clear()
                    prefs.pinBad = false
                    result(R.string.pin_deleted)
                }
                .setNegativeButton(R.string.cancel, null)
                .show()
            return
        }
        val ok = vault.save(pin)
        box.text.clear()
        box.clearFocus()
        getSystemService(InputMethodManager::class.java).hideSoftInputFromWindow(box.windowToken, 0)
        if (ok) {
            prefs.pinBad = false
            kickIfWaiting()
        }
        result(if (ok) R.string.pin_saved else R.string.pin_fail)
        render()
    }

    private fun onTest() {
        val pin = vault.load() ?: return result(R.string.pin_again)
        testing = true
        render()
        result(R.string.testing)
        thread {
            val (http, body) =
                UploadWorker.post(Payload.body(pin, "sms", Payload.TEST_WORD, Payload.TEST_WORD))
            val r = Payload.classify(http, body)
            runOnUiThread {
                testing = false
                when (r.action) {
                    Action.DONE -> { prefs.pinBad = false; result(R.string.test_ok) }
                    Action.PIN_BAD -> { prefs.pinBad = true; result(R.string.test_pin) }
                    else -> if (http == null) result(R.string.test_none)
                    else findViewById<TextView>(R.id.result).text = getString(R.string.test_other, http)
                }
                render()
            }
        }
    }

    private fun result(id: Int) = findViewById<TextView>(R.id.result).setText(id)

    private fun batteryFree() =
        getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(packageName)

    @SuppressLint("BatteryLife") // 본인 폰 전용 앱 — 스토어에 올리지 않는다
    private fun openBattery() {
        val uri = Uri.parse("package:$packageName")
        val details = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, uri)
        if (batteryFree()) return open(details)
        try {
            startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, uri))
        } catch (_: Exception) {
            open(details)
        }
    }

    private fun open(i: Intent) {
        try { startActivity(i) } catch (_: Exception) { result(R.string.open_fail) }
    }

    /** 안드로이드 15부터 화면이 상태줄 밑까지 깔리므로 여백을 직접 준다. */
    private fun fitSystemBars(root: View) {
        if (Build.VERSION.SDK_INT < 35) return
        val base = root.paddingLeft
        root.setOnApplyWindowInsetsListener { v, w ->
            val i = w.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout())
            v.setPadding(base + i.left, base + i.top, base + i.right, base + i.bottom)
            w
        }
    }
}
