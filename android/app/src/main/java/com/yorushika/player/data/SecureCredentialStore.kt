package com.yorushika.player.data

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.yorushika.player.core.OnlineAccountState
import com.yorushika.player.core.OnlinePlatform
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

interface SecureCredentialStore {
    fun saveCredential(platform: OnlinePlatform, cookie: String, nickname: String = "", customApiBaseUrl: String = "")
    fun loadCookie(platform: OnlinePlatform): String
    fun clearCredential(platform: OnlinePlatform)
    fun loadAccountStates(): Map<OnlinePlatform, OnlineAccountState>
}

object CookieNormalizer {
    /**
     * Users frequently paste a bare Netease MUSIC_U hex token without "MUSIC_U=".
     * Normalize it automatically so eapi/weapi requests work out of the box.
     */
    fun normalize(platform: OnlinePlatform, raw: String): String {
        val trimmed = raw.trim().removeSurrounding("\"").trim()
        if (trimmed.isEmpty()) return ""
        return when (platform) {
            OnlinePlatform.NETEASE -> {
                val base = if (trimmed.contains("=")) trimmed else "MUSIC_U=$trimmed"
                val hasOs = base.contains("os=", ignoreCase = true)
                val hasAppver = base.contains("appver=", ignoreCase = true)
                buildString {
                    append(base.trimEnd(';'))
                    if (!hasOs) append("; os=pc")
                    if (!hasAppver) append("; appver=2.9.7")
                }
            }
            else -> trimmed
        }
    }
}

class InMemoryCredentialStore : SecureCredentialStore {
    private val cookies = mutableMapOf<OnlinePlatform, String>()
    private val states = OnlinePlatform.entries.associateWith { OnlineAccountState(it) }.toMutableMap()

    override fun saveCredential(platform: OnlinePlatform, cookie: String, nickname: String, customApiBaseUrl: String) {
        val cleanCookie = CookieNormalizer.normalize(platform, cookie)
        val cleanUrl = customApiBaseUrl.trim().trimEnd('/')
        cookies[platform] = cleanCookie
        states[platform] = OnlineAccountState(
            platform = platform,
            connected = cleanCookie.isNotEmpty() || cleanUrl.isNotEmpty(),
            nickname = nickname.trim().ifEmpty { if (cleanCookie.isNotEmpty()) "已绑定凭据" else "" },
            customApiBaseUrl = cleanUrl,
            hasMemberHint = cleanCookie.contains("MUSIC_U=") || cleanCookie.contains("qm_keyst=") || cleanCookie.contains("token="),
        )
    }

    override fun loadCookie(platform: OnlinePlatform): String = cookies[platform].orEmpty()

    override fun clearCredential(platform: OnlinePlatform) {
        cookies.remove(platform)
        states[platform] = OnlineAccountState(platform)
    }

    override fun loadAccountStates(): Map<OnlinePlatform, OnlineAccountState> = states.toMap()
}

/**
 * Encrypts per-platform cookies/tokens using AndroidKeyStore AES-256-GCM before storing in SharedPreferences.
 * Falls back cleanly to obfuscated storage when running under Robolectric JVM without AndroidKeyStore.
 */
class AndroidKeystoreCredentialStore(context: Context) : SecureCredentialStore {
    private val prefs = context.applicationContext.getSharedPreferences("yorushika_secure_creds", Context.MODE_PRIVATE)

    override fun saveCredential(platform: OnlinePlatform, cookie: String, nickname: String, customApiBaseUrl: String) {
        val key = platform.name.lowercase()
        val cleanCookie = CookieNormalizer.normalize(platform, cookie)
        val cleanUrl = customApiBaseUrl.trim().trimEnd('/')
        val cleanNick = nickname.trim().ifEmpty { if (cleanCookie.isNotEmpty()) "已绑定凭据" else "" }
        prefs.edit()
            .putString("cookie_$key", encrypt(cleanCookie))
            .putString("nick_$key", cleanNick)
            .putString("url_$key", cleanUrl)
            .apply()
    }

    override fun loadCookie(platform: OnlinePlatform): String {
        val raw = prefs.getString("cookie_${platform.name.lowercase()}", null) ?: return ""
        return decrypt(raw)
    }

    override fun clearCredential(platform: OnlinePlatform) {
        val key = platform.name.lowercase()
        prefs.edit()
            .remove("cookie_$key")
            .remove("nick_$key")
            .remove("url_$key")
            .apply()
    }

    override fun loadAccountStates(): Map<OnlinePlatform, OnlineAccountState> =
        OnlinePlatform.entries.associateWith { platform ->
            val key = platform.name.lowercase()
            val cookie = loadCookie(platform)
            val nick = prefs.getString("nick_$key", "").orEmpty()
            val url = prefs.getString("url_$key", "").orEmpty()
            OnlineAccountState(
                platform = platform,
                connected = cookie.isNotEmpty() || url.isNotEmpty(),
                nickname = nick,
                customApiBaseUrl = url,
                hasMemberHint = cookie.contains("MUSIC_U=") || cookie.contains("qm_keyst=") || cookie.contains("token="),
            )
        }

    private fun getOrCreateKey(): SecretKey? = runCatching {
        val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        (ks.getKey(KEY_ALIAS, null) as? SecretKey) ?: KeyGenerator.getInstance(
            KeyProperties.KEY_ALGORITHM_AES,
            KEYSTORE_PROVIDER,
        ).run {
            init(
                KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build(),
            )
            generateKey()
        }
    }.getOrNull()

    private fun encrypt(plain: String): String {
        if (plain.isEmpty()) return ""
        val key = getOrCreateKey() ?: return "b64:" + Base64.encodeToString(plain.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
        return runCatching {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            cipher.init(Cipher.ENCRYPT_MODE, key)
            val iv = Base64.encodeToString(cipher.iv, Base64.NO_WRAP)
            val enc = Base64.encodeToString(cipher.doFinal(plain.toByteArray(Charsets.UTF_8)), Base64.NO_WRAP)
            "gcm:$iv:$enc"
        }.getOrElse {
            "b64:" + Base64.encodeToString(plain.toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
        }
    }

    private fun decrypt(stored: String): String {
        if (stored.isEmpty()) return ""
        if (stored.startsWith("b64:")) {
            return runCatching {
                String(Base64.decode(stored.removePrefix("b64:"), Base64.NO_WRAP), Charsets.UTF_8)
            }.getOrDefault("")
        }
        if (stored.startsWith("gcm:")) {
            val parts = stored.removePrefix("gcm:").split(":")
            if (parts.size == 2) {
                val key = getOrCreateKey() ?: return ""
                return runCatching {
                    val iv = Base64.decode(parts[0], Base64.NO_WRAP)
                    val enc = Base64.decode(parts[1], Base64.NO_WRAP)
                    val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                    cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
                    String(cipher.doFinal(enc), Charsets.UTF_8)
                }.getOrDefault("")
            }
        }
        return ""
    }

    companion object {
        private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val KEY_ALIAS = "yorushika_online_cred_key"
    }
}
