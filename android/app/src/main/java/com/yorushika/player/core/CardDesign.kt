package com.yorushika.player.core

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import com.google.zxing.BarcodeFormat
import com.google.zxing.MultiFormatWriter
import kotlin.math.max
import kotlin.math.min

data class CardDesign(
    val title: String,
    val artist: String,
    val text: String,
    val template: Int = 1,
    val aspect: Int = 0,
    val resolution: Int = 1080,
    val font: Int = 0,
    val palette: Int = 0,
    val coverColors: Boolean = false,
    val blur: Int = 0,
    val shift: Float = 0f,
    val emphasis: Int = -1,
    val showDate: Boolean = false,
    val progress: Float? = null,
    val neteaseId: String? = null,
    val showQr: Boolean = false,
    val showRuby: Boolean = true,
) {
    val ratio: Float get() = listOf(3f / 4, 1f, 9f / 16, 16f / 9)[aspect.coerceIn(0, 3)]
}

object CardDesignRenderer {
    fun render(design: CardDesign, cover: Bitmap?, width: Int = design.resolution): Bitmap {
        val height = (width / design.ratio).toInt()
        val canvasBitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(canvasBitmap)
        val w = 1080f
        val h = height * w / width
        canvas.scale(width / w, width / w)
        val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
        val sampled = cover?.let {
            val pixel = Bitmap.createScaledBitmap(it, 1, 1, true)
            pixel.getPixel(0, 0).also { _ -> if (pixel !== it) pixel.recycle() }
        } ?: Color.rgb(134, 86, 59)
        val dark = design.palette == 2 || design.template == 2
        val base = when {
            design.coverColors -> sampled
            dark -> Color.rgb(30, 40, 49)
            design.palette == 3 -> Color.rgb(145, 90, 113)
            else -> Color.rgb(241, 233, 220)
        }
        fun blend(a: Int, b: Int, factor: Float) = Color.rgb(
            (Color.red(a) * (1-factor) + Color.red(b)*factor).toInt(),
            (Color.green(a) * (1-factor) + Color.green(b)*factor).toInt(),
            (Color.blue(a) * (1-factor) + Color.blue(b)*factor).toInt())
        val background = blend(base, if (dark) Color.BLACK else Color.WHITE, if (dark) .7f else .8f)
        val ink = if (dark) Color.WHITE else Color.rgb(29, 35, 40)
        val accent = blend(base, ink, .45f)
        canvas.drawColor(background)
        if (cover != null && design.template in 2..3) {
            val source = if (design.blur == 0) cover else Bitmap.createScaledBitmap(cover, max(3, 36 / design.blur), max(3, 36 / design.blur), true)
            val side = max(w, h)
            val x = (w-side)*(.5f + .5f*design.shift.coerceIn(-1f,1f))
            canvas.drawBitmap(source, null, RectF(x, (h-side)/2, x+side, (h+side)/2), paint)
            if (source !== cover) source.recycle()
            paint.color = background
            paint.alpha = if (design.template == 2) 205 else 229
            canvas.drawRect(0f,0f,w,h,paint)
            paint.alpha = 255
        }
        val margin = when (design.template) { 0 -> 65f; 4 -> 125f; else -> 86f }
        val landscape = design.aspect == 3
        val coverSize = when (design.template) { 0 -> 175f; 4 -> 140f; 3 -> 300f; else -> 245f }.coerceAtMost(h*.38f)
        if (cover != null) {
            val rect = RectF(margin, margin, margin+coverSize, margin+coverSize)
            // Center crop instead of stretching the source.
            val size = min(cover.width, cover.height)
            val src = android.graphics.Rect((cover.width-size)/2,(cover.height-size)/2,(cover.width+size)/2,(cover.height+size)/2)
            canvas.drawBitmap(cover,src,rect,paint)
        }
        val typeface = when(design.font) { 1 -> Typeface.SANS_SERIF; 2 -> Typeface.MONOSPACE; 3 -> Typeface.create("cursive",Typeface.NORMAL); else -> Typeface.SERIF }
        fun layout(text: CharSequence, fontSize: Float, width: Float, color: Int, bold: Boolean = false): StaticLayout {
            val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
                textSize = fontSize; this.color = color; this.typeface = Typeface.create(typeface, if (bold) Typeface.BOLD else Typeface.NORMAL)
            }
            return StaticLayout.Builder.obtain(text,0,text.length,textPaint,width.toInt().coerceAtLeast(1))
                .setAlignment(Layout.Alignment.ALIGN_NORMAL).setIncludePad(false).setLineSpacing(0f,1.12f).build()
        }
        fun draw(value: StaticLayout,x: Float,y: Float) {
            canvas.save(); canvas.translate(x,y); value.draw(canvas); canvas.restore()
        }
        val tx = if (cover != null) margin+coverSize+36 else margin
        val headerWidth = w-tx-margin
        val heading = layout(design.title, if(landscape) 33f else 42f, headerWidth, ink,true)
        draw(heading,tx,margin)
        draw(layout(design.artist,28f,headerWidth,accent),tx,margin+heading.height+14)
        val top = if (landscape) margin+coverSize+28 else margin+max(coverSize,heading.height+75f)+45
        val bottom = h-margin-if(design.showQr && design.neteaseId != null) 124 else 60
        val lines = design.text.lines().filter{it.isNotBlank()}.ifEmpty{listOf(" ")}
        val bodyWidth = w-2*margin
        var fontSize = if (landscape) 34f else 48f
        fun blocks() = lines.mapIndexed { index,line -> layout(CardRuby.styled(line,design.showRuby),fontSize,bodyWidth,if(index==design.emphasis) accent else ink,index==design.emphasis) }
        var values = blocks()
        while (fontSize > 3f && values.sumOf { it.height }.toFloat()+fontSize*.3f*values.size > bottom-top) {
            fontSize *= .88f; values = blocks()
        }
        canvas.save()
        canvas.clipRect(margin,top,w-margin,bottom)
        var y=top
        for(value in values){ draw(value,margin,y);y+=value.height+fontSize*.3f }
        canvas.restore()
        paint.color=accent
        if(design.progress!=null) {
            canvas.drawRect(margin,h-margin-36,w-margin,h-margin-32, paint.apply { alpha=70 }); paint.alpha=255
            canvas.drawRect(margin,h-margin-36,margin+bodyWidth*design.progress.coerceIn(0f,1f),h-margin-32,paint)
        }
        val footer = if(design.showDate) java.time.LocalDate.now().toString()+" · Yorushika Player" else "Yorushika Player"
        draw(layout(footer,24f,w-2*margin-100,accent),margin,h-margin-22)
        val id=design.neteaseId
        if(design.showQr && id?.matches(Regex("[0-9]+"))==true){
            val matrix=MultiFormatWriter().encode("https://music.163.com/song?id=$id",BarcodeFormat.QR_CODE,100,100)
            val l=w-margin-108; val t=h-margin-120
            paint.color=Color.WHITE;canvas.drawRect(l,t,l+108,t+108,paint)
            paint.color=Color.BLACK
            for(x in 0 until matrix.width) for(j in 0 until matrix.height) if(matrix[x,j]) canvas.drawRect(l+x+4,t+j+4,l+x+5,t+j+5,paint)
        }
        return canvasBitmap
    }
}

object CardRuby {
    private val pattern=Regex("""[｜|]《|[｜|]([^｜|《》\n]{1,20})《([^《》\n]{1,30})》|\{([^{}|\n]{1,20})\|([^{}|\n]{1,30})\}|([\p{IsHan}々〆ヵヶ]{1,20})《([\p{IsHiragana}\p{IsKatakana}ー]{1,30})》""")
    fun styled(value:String,visible:Boolean):CharSequence{
        val out=android.text.SpannableStringBuilder()
        var at=0
        pattern.findAll(value).forEach{match->
            out.append(value.substring(at,match.range.first))
            val pair=listOf(1,3,5).firstOrNull{match.groups[it]!=null}
            if(pair==null)out.append("《")
            else{
                out.append(match.groupValues[pair])
                val ruby=match.groupValues[pair+1].trim()
                if(visible&&ruby.isNotEmpty()){
                    val start=out.length;out.append(ruby)
                    out.setSpan(android.text.style.RelativeSizeSpan(.58f),start,out.length,android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                    out.setSpan(android.text.style.SuperscriptSpan(),start,out.length,android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                }
            }
            at=match.range.last+1
        }
        out.append(value.substring(at));return out
    }
}
