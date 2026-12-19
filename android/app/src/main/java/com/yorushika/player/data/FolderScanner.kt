package com.yorushika.player.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.DocumentsContract
import com.yorushika.player.core.FolderScannerTools
import java.io.File
import java.io.FileOutputStream

data class ScannedAudioEntry(
    val relativePath: String,
    val displayName: String,
    val uri: String,
)

data class FolderScanResult(
    val files: List<ScannedAudioEntry>,
    val failedFolders: List<String>,
)

/**
 * Wave 3B-1 (B04): Recursive SAF DocumentTree scanner with natural sort and per-folder permission fault tolerance.
 */
fun Context.scanAudioDocumentTree(treeUri: Uri): FolderScanResult {
    val rootDocId = runCatching { DocumentsContract.getTreeDocumentId(treeUri) }.getOrNull()
        ?: return FolderScanResult(emptyList(), listOf(treeUri.toString()))

    val collected = mutableListOf<ScannedAudioEntry>()
    val failures = mutableListOf<String>()
    val visitedDocs = HashSet<String>()
    val stack = ArrayDeque<Pair<String, String>>() // (docId, pathPrefix)
    stack.addLast(rootDocId to "")

    val projection = arrayOf(
        DocumentsContract.Document.COLUMN_DOCUMENT_ID,
        DocumentsContract.Document.COLUMN_DISPLAY_NAME,
        DocumentsContract.Document.COLUMN_MIME_TYPE,
    )

    while (stack.isNotEmpty()) {
        val (docId, prefix) = stack.removeLast()
        if (!visitedDocs.add(docId)) continue
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, docId)
        try {
            contentResolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
                val idIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                val nameIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                val mimeIdx = cursor.getColumnIndex(DocumentsContract.Document.COLUMN_MIME_TYPE)
                while (cursor.moveToNext()) {
                    val childId = if (idIdx >= 0) cursor.getString(idIdx).orEmpty() else continue
                    val name = if (nameIdx >= 0) cursor.getString(nameIdx).orEmpty() else continue
                    val mime = if (mimeIdx >= 0) cursor.getString(mimeIdx).orEmpty() else ""
                    if (childId.isBlank() || name.isBlank()) continue
                    val rel = if (prefix.isEmpty()) name else "$prefix/$name"
                    if (mime == DocumentsContract.Document.MIME_TYPE_DIR) {
                        stack.addLast(childId to rel)
                    } else if (FolderScannerTools.isSupportedAudioFile(name)) {
                        val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childId)
                        collected += ScannedAudioEntry(relativePath = rel, displayName = name, uri = docUri.toString())
                    }
                }
            }
        } catch (_: Exception) {
            failures += prefix.ifEmpty { rootDocId }
        }
    }

    val sorted = collected.sortedWith { a, b -> FolderScannerTools.naturalCompare(a.relativePath, b.relativePath) }
    return FolderScanResult(files = sorted, failedFolders = failures)
}

/**
 * Wave 3B-2 (A11/A04): Center-crops a picked image to 1:1 square JPEG in app-private storage (for avatar or home cover).
 */
fun Context.saveCroppedSquareImage(sourceUri: Uri, targetFileName: String, maxSizePx: Int = 512): String? {
    return runCatching {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        contentResolver.openInputStream(sourceUri)?.use { BitmapFactory.decodeStream(it, null, opts) }
        if (opts.outWidth <= 0 || opts.outHeight <= 0) return@runCatching null
        var sample = 1
        while (opts.outWidth / sample > maxSizePx * 2 && opts.outHeight / sample > maxSizePx * 2) {
            sample *= 2
        }
        val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sample }
        val decoded = contentResolver.openInputStream(sourceUri)?.use { BitmapFactory.decodeStream(it, null, decodeOpts) }
            ?: return@runCatching null
        val side = minOf(decoded.width, decoded.height)
        val x = (decoded.width - side) / 2
        val y = (decoded.height - side) / 2
        val cropped = Bitmap.createBitmap(decoded, x, y, side, side)
        val scaled = if (side > maxSizePx) Bitmap.createScaledBitmap(cropped, maxSizePx, maxSizePx, true) else cropped
        val dir = File(filesDir, "user_media").apply { mkdirs() }
        val outFile = File(dir, targetFileName)
        FileOutputStream(outFile).use { scaled.compress(Bitmap.CompressFormat.JPEG, 90, it) }
        if (scaled !== cropped) scaled.recycle()
        if (cropped !== decoded) cropped.recycle()
        decoded.recycle()
        Uri.fromFile(outFile).toString()
    }.getOrNull()
}
