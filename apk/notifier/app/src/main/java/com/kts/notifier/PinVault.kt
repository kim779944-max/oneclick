package com.kts.notifier

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/** PIN 보관 — Android Keystore AES-256-GCM. 저장값은 Base64(IV 12바이트 ‖ 암호문). */
class PinVault(ctx: Context) {
    private val sp = Prefs(ctx).sp

    fun has(): Boolean = sp.contains(KEY)

    /** 저장 성공 여부. 실패해도 예외 내용은 어디에도 남기지 않는다. */
    fun save(pin: String): Boolean = try {
        val c = Cipher.getInstance(ALGO)
        c.init(Cipher.ENCRYPT_MODE, key())
        val out = c.iv + c.doFinal(pin.toByteArray(Charsets.UTF_8))
        sp.edit().putString(KEY, Base64.encodeToString(out, Base64.NO_WRAP)).commit()
    } catch (_: Exception) {
        false
    }

    fun load(): String? {
        val raw = sp.getString(KEY, null) ?: return null
        return try {
            val b = Base64.decode(raw, Base64.NO_WRAP)
            val c = Cipher.getInstance(ALGO)
            c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, b, 0, IV))
            String(c.doFinal(b, IV, b.size - IV), Charsets.UTF_8).takeIf { it.isNotBlank() }
        } catch (_: Exception) {
            null
        }
    }

    fun clear() = sp.edit().remove(KEY).apply()

    private fun key(): SecretKey = synchronized(LOCK) {
        val ks = KeyStore.getInstance(STORE).apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey) ?: KeyGenerator
            .getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE)
            .apply {
                init(
                    KeyGenParameterSpec.Builder(
                        ALIAS,
                        KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                    )
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setKeySize(256)
                        .build(),
                )
            }
            .generateKey()
    }

    private companion object {
        const val KEY = "pin_enc"
        const val STORE = "AndroidKeyStore"
        const val ALIAS = "kts_notifier_pin_v1"
        const val ALGO = "AES/GCM/NoPadding"
        const val IV = 12
        val LOCK = Any()
    }
}
