package com.yorushika.player

import com.yorushika.player.online.ReleaseChecker
import java.io.ByteArrayOutputStream
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class ReleaseCheckerTest {
    private val digest = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    private fun metadata() = JSONObject().put("target", "android").put("channel", "stable")
        .put("version", "0.1.10").put("name", "Yorushika-0.1.10-android.apk")
        .put("size", 3).put("sha256", digest).put("publishedAt", "2026-12-25T00:00:00Z").put("notes", "")

    @Test fun onlyNewerStableAndroidPackages() {
        val info = ReleaseChecker.parseRelease(metadata())
        assertTrue(ReleaseChecker.isNewer(info.version, "0.1.8"))
        assertFalse(ReleaseChecker.isNewer(info.version, "0.1.10"))
        assertFalse(ReleaseChecker.isNewer("0.1.7", "0.1.8"))
        for ((key, value) in mapOf("target" to "ios", "channel" to "preview", "version" to "0.1.10-beta",
            "size" to 0, "sha256" to "bad", "name" to "../bad.apk", "publishedAt" to "bad")) {
            assertThrows(Exception::class.java) { ReleaseChecker.parseRelease(metadata().put(key, value)) }
        }
    }

    @Test fun onlyTheCheckedFileAndHostCanBeUsed() {
        val info = ReleaseChecker.parseRelease(metadata())
        val address = "https://download.yorushikaa.dpdns.org/releases/$digest/${info.name}"
        fun resolve(url: String) = ReleaseChecker.downloadAddress(JSONObject().put("url", url), info)
        assertEquals(address, resolve(address))
        assertThrows(Exception::class.java) { resolve(address.replace(".org/", ".org.example/")) }
        assertThrows(Exception::class.java) { resolve(address + "?other") }
        val output = ByteArrayOutputStream()
        ReleaseChecker.verify("abc".byteInputStream(), info, output)
        assertEquals("abc", output.toString())
        for (bytes in listOf("abd", "abcd", "ab")) {
            assertThrows(Exception::class.java) { ReleaseChecker.verify(bytes.byteInputStream(), info) }
        }
        assertTrue(ReleaseChecker.isExpectedContentRange("bytes 0-1023/4096", 0L, 1023L, 4096L))
        assertFalse(ReleaseChecker.isExpectedContentRange("bytes 0-1022/4096", 0L, 1023L, 4096L))
        assertFalse(ReleaseChecker.isExpectedContentRange(null, 0L, 1023L, 4096L))
    }
}
