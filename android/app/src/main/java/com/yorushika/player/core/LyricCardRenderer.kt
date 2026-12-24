package com.yorushika.player.core

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface

/**
 * Pure Android Canvas renderer for Yorushika lyric share cards (1080 x 1440 PNG).
 */
object LyricCardRenderer {
    fun renderCard(
        trackTitle: String,
        artist: String,
        lines: List<String>,
        preset: ThemePreset,
        coverBitmap: Bitmap? = null,
    ): Bitmap {
        val width = 1080
        val height = 1440
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val (bgHex, cardHex, accentHex, textHex, mutedHex) = when (preset) {
            ThemePreset.RAIN_CAPPUCCINO -> listOf("#F7F0E5", "#E5EEED", "#86563B", "#3E494B", "#646F6D")
            ThemePreset.PAPER_LIGHT -> listOf("#F5F5F1", "#FFFFFF", "#356D8B", "#202C35", "#65717B")
            ThemePreset.CHARCOAL_DARK -> listOf("#1C1D20", "#26282C", "#C9B18B", "#EEEAE3", "#B1B0AD")
            ThemePreset.SAKURA_SPRING -> listOf("#E9DED8", "#D8C5C2", "#873B53", "#302D34", "#5F5558")
            ThemePreset.MOONLIGHT_DARK -> listOf("#192630", "#233540", "#97C8CF", "#E5ECEB", "#A8BBC3")
            ThemePreset.MAKEINU -> listOf("#F2ECE2", "#E8DFD1", "#A66336", "#231C17", "#6E6054")
            ThemePreset.MANUSCRIPT -> listOf("#DFD7D2", "#EBE4E0", "#8E4C5C", "#24272C", "#665C5D")
            ThemePreset.TSUKI -> listOf("#0E1D42", "#152857", "#F3E4A2", "#F4ECD4", "#9AB2DB")
            ThemePreset.FIRE_451 -> listOf("#120E0F", "#1D1618", "#E64A4F", "#ECE7DF", "#A39390")
        }

        // Background
        canvas.drawColor(Color.parseColor(bgHex))

        // Inner manuscript card
        val cardPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(cardHex)
        }
        canvas.drawRoundRect(RectF(72f, 84f, width - 72f, height - 84f), 32f, 32f, cardPaint)

        // Optional sharp square album cover
        var cursorY = 160f
        if (coverBitmap != null) {
            val coverSize = 260
            val left = 132
            val top = 148
            canvas.drawBitmap(coverBitmap, null, Rect(left, top, left + coverSize, top + coverSize), Paint(Paint.FILTER_BITMAP_FLAG))
            cursorY = top + coverSize + 96f
        } else {
            cursorY = 240f
        }

        // Accent quotation mark
        val quotePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(accentHex)
            textSize = 96f
            typeface = Typeface.SERIF
        }
        canvas.drawText("「", 116f, cursorY, quotePaint)
        cursorY += 72f

        // Lyric lines
        val lyricPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(textHex)
            textSize = 52f
            typeface = Typeface.SERIF
        }
        val cleanLines = lines.map { it.trim() }.filter { it.isNotEmpty() }.take(6)
        for (line in cleanLines) {
            canvas.drawText(line, 136f, cursorY, lyricPaint)
            cursorY += 86f
        }

        // Track title & artist footer
        val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(accentHex)
            textSize = 40f
            typeface = Typeface.create(Typeface.SERIF, Typeface.BOLD)
        }
        val mutedPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor(mutedHex)
            textSize = 30f
            typeface = Typeface.SERIF
        }
        canvas.drawText(trackTitle, 136f, height - 220f, footerPaint)
        canvas.drawText("$artist · Yorushika Player", 136f, height - 164f, mutedPaint)

        return bitmap
    }
}
