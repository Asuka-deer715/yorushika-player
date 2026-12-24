package com.yorushika.player.data

import android.content.Context
import android.media.AudioFormat
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import com.yorushika.player.core.FileInfo
import com.yorushika.player.core.MediaTrack
import java.io.File

private fun sourceUri(path: String) = if (path.startsWith("/")) Uri.fromFile(File(path)) else Uri.parse(path)

fun Context.audioAccessible(path: String): Boolean =
    runCatching { contentResolver.openFileDescriptor(sourceUri(path), "r")?.use { true } == true }.getOrDefault(false)

fun Context.audioInfo(track: MediaTrack): FileInfo {
    val fallback = FileInfo(track.title, track.uri)
    if (track.uri.startsWith("online://")) return fallback.copy(durationMs = track.durationMs)
    val uri = sourceUri(track.uri)
    val size = runCatching { contentResolver.openAssetFileDescriptor(uri, "r")?.use { it.length } }.getOrNull() ?: 0
    val basic = fallback.copy(sizeBytes = size)
    val extractor = MediaExtractor()
    return try {
        extractor.setDataSource(this, uri, null)
        val format = (0 until extractor.trackCount).map { extractor.getTrackFormat(it) }
            .firstOrNull { it.getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true } ?: return basic
        fun value(key: String) = if (format.containsKey(key)) format.getInteger(key) else 0
        val duration = if (format.containsKey(MediaFormat.KEY_DURATION)) format.getLong(MediaFormat.KEY_DURATION) / 1000 else 0
        val bits = when (value(MediaFormat.KEY_PCM_ENCODING)) {
            AudioFormat.ENCODING_PCM_8BIT -> 8
            AudioFormat.ENCODING_PCM_16BIT -> 16
            AudioFormat.ENCODING_PCM_24BIT_PACKED -> 24
            AudioFormat.ENCODING_PCM_32BIT, AudioFormat.ENCODING_PCM_FLOAT -> 32
            else -> value("bits-per-sample")
        }
        basic.copy(
            mimeType = format.getString(MediaFormat.KEY_MIME).orEmpty(),
            sampleRateHz = value(MediaFormat.KEY_SAMPLE_RATE), channelCount = value(MediaFormat.KEY_CHANNEL_COUNT),
            bitDepth = bits, durationMs = duration,
            bitrateKbps = (value(MediaFormat.KEY_BIT_RATE) / 1000).takeIf { it > 0 }
                ?: if (duration > 0 && size > 0) (size * 8 / duration).toInt() else 0,
        )
    } catch (_: Exception) {
        basic
    } finally {
        extractor.release()
    }
}
