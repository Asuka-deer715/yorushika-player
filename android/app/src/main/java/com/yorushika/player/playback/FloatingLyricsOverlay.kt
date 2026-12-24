package com.yorushika.player.playback

import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.hardware.input.InputManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.text.TextUtils
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import com.yorushika.player.core.AppLanguage
import com.yorushika.player.core.AppStringsCatalog
import com.yorushika.player.core.LyricsParser
import com.yorushika.player.core.PlayerUiState
import kotlin.math.roundToInt

data class FloatingLyricSnapshot(
    val primaryText: String,
    val translationText: String,
    val locked: Boolean,
    val yRatio: Float,
    val language: AppLanguage = AppLanguage.ZH_CN,
)

fun resolveFloatingLyricSnapshot(state: PlayerUiState): FloatingLyricSnapshot? {
    if (!state.creative.desktopLyricsEnabled) return null
    val lyrics = state.currentLyrics
    val activeIdx = lyrics?.let { LyricsParser.activeLineIndex(it.lines, state.positionMs, it.offsetMs) } ?: -1
    val primary = if (lyrics != null && activeIdx >= 0) {
        lyrics.lines.getOrNull(activeIdx)?.text?.trim().orEmpty()
    } else {
        state.currentTrack?.title?.trim().orEmpty()
    }
    if (primary.isEmpty()) return null
    val translation = if (
        lyrics != null &&
        activeIdx >= 0 &&
        state.creative.desktopLyricsShowTranslation
    ) {
        val lineTime = lyrics.lines.getOrNull(activeIdx)?.timeMs
        LyricsParser.findMatchedText(lyrics.translationLines, lineTime, activeIdx)?.trim().orEmpty()
    } else {
        ""
    }
    return FloatingLyricSnapshot(
        primaryText = primary,
        translationText = translation,
        locked = state.creative.desktopLyricsLocked,
        yRatio = state.creative.desktopLyricsYRatio.coerceIn(0.05f, 0.85f),
        language = state.appLanguage,
    )
}

internal fun floatingLyricsWindowAlpha(locked: Boolean, maxObscuringOpacity: Float): Float =
    if (locked) maxObscuringOpacity.coerceIn(0f, 1f) else 1f

fun canDrawFloatingLyrics(context: Context): Boolean {
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)
}

fun openOverlayPermissionSettings(context: Context) {
    val intent = Intent(
        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
        Uri.parse("package:${context.packageName}"),
    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { context.startActivity(intent) }
}

fun openAppDetailsSettings(context: Context) {
    val intent = Intent(
        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
        Uri.parse("package:${context.packageName}"),
    ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    runCatching { context.startActivity(intent) }
}

/**
 * Android 系统级悬浮桌面歌词窗口：
 * - 基于 WindowManager TYPE_APPLICATION_OVERLAY，支持跨应用悬浮展示；
 * - 未锁定时可上下拖动定位，带快捷「锁 / 关」按钮；
 * - 锁定后自动切换 FLAG_NOT_TOUCHABLE 透传点击，避免误触其他应用。
 */
class FloatingLyricsOverlay(
    private val context: Context,
    private val onToggleLock: () -> Unit,
    private val onDismiss: () -> Unit,
    private val onPositionChanged: (Float) -> Unit,
) {
    private val windowManager = context.getSystemService(Context.WINDOW_SERVICE) as? WindowManager
    private var rootView: LinearLayout? = null
    private var primaryView: TextView? = null
    private var translationView: TextView? = null
    private var controlsRow: LinearLayout? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private var lastLocked: Boolean? = null
    private var lastSnapshot: FloatingLyricSnapshot? = null
    private var dragging = false
    private var lockButton: TextView? = null
    private var closeButton: TextView? = null

    private fun windowAlpha(locked: Boolean): Float {
        val maxOpacity = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            context.getSystemService(InputManager::class.java)?.maximumObscuringOpacityForTouch ?: 0.8f
        } else 1f
        return floatingLyricsWindowAlpha(locked, maxOpacity)
    }

    fun render(snapshot: FloatingLyricSnapshot?) {
        if (snapshot == null || !canDrawFloatingLyrics(context)) {
            hide()
            return
        }
        val wm = windowManager ?: return
        if (rootView == null) {
            attach(wm, snapshot)
        }
        if (rootView == null || lastSnapshot == snapshot) return
        val strings = AppStringsCatalog.forLanguage(snapshot.language)
        lockButton?.contentDescription = strings.studio.desktopLyricsLock
        closeButton?.contentDescription = strings.studio.desktopLyricsHide
        primaryView?.text = snapshot.primaryText
        translationView?.apply {
            if (snapshot.translationText.isNotEmpty()) {
                text = snapshot.translationText
                visibility = View.VISIBLE
            } else {
                visibility = View.GONE
            }
        }
        // 锁定后彻底透明以融合在游戏/桌面之上；未锁定时仅留极淡描边方便拖动定位
        if (snapshot.locked) {
            rootView?.setBackgroundColor(Color.TRANSPARENT)
        } else {
            rootView?.background = GradientDrawable().apply {
                shape = GradientDrawable.RECTANGLE
                cornerRadius = dp(12).toFloat()
                setColor(Color.parseColor("#3312151B"))
                setStroke(dp(1), Color.parseColor("#44EEEAE3"))
            }
        }
        controlsRow?.visibility = if (snapshot.locked) View.GONE else View.VISIBLE
        if (lastLocked != snapshot.locked) {
            lastLocked = snapshot.locked
            layoutParams?.let { params ->
                params.flags = buildFlags(snapshot.locked)
                params.alpha = windowAlpha(snapshot.locked)
            }
        }
        layoutParams?.let { params ->
            val displayMetrics = context.resources.displayMetrics
            val targetWidth = (displayMetrics.widthPixels * 0.94f).roundToInt().coerceAtLeast(dp(240))
            if (params.width != targetWidth) {
                params.width = targetWidth
            }
            if (!dragging && lastSnapshot?.yRatio != snapshot.yRatio) {
                params.y = (displayMetrics.heightPixels * snapshot.yRatio).roundToInt()
            }
            runCatching { wm.updateViewLayout(rootView, params) }
                .onFailure { Log.w("FloatingLyrics", "updateViewLayout failed", it) }
        }
        lastSnapshot = snapshot
    }

    fun hide() {
        val wm = windowManager ?: return
        val view = rootView ?: return
        runCatching { wm.removeViewImmediate(view) }
        rootView = null
        primaryView = null
        translationView = null
        controlsRow = null
        layoutParams = null
        lastLocked = null
        lastSnapshot = null
        dragging = false
        lockButton = null
        closeButton = null
    }

    private fun buildFlags(locked: Boolean): Int {
        // FLAG_LAYOUT_NO_LIMITS 确保悬浮歌词可贴近全屏游戏/刘海边缘展示，不被系统栏区域挤压
        val base = WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
            WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or
            WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS
        return if (locked) base or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE else base
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), context.resources.displayMetrics)
            .roundToInt()

    private fun attach(wm: WindowManager, initial: FloatingLyricSnapshot) {
        val displayMetrics = context.resources.displayMetrics
        val displayWidth = displayMetrics.widthPixels.coerceAtLeast(1)
        val displayHeight = displayMetrics.heightPixels.coerceAtLeast(1)
        val params = WindowManager.LayoutParams(
            // 使用显式宽度而非 WRAP_CONTENT，避免 HyperOS/MIUI 等 ROM 上双行歌词被裁切或异常偏移
            (displayWidth * 0.94f).roundToInt().coerceAtLeast(dp(240)),
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            buildFlags(initial.locked),
            PixelFormat.TRANSLUCENT,
        ).apply {
            alpha = windowAlpha(initial.locked)
            gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL
            y = (displayHeight * initial.yRatio).roundToInt()
            // 适配挖孔/刘海屏（Android 9+），避免横屏游戏时悬浮窗被黑边裁切
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }

        val container = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), dp(6), dp(12), dp(6))
            // 默认锁定态完全透明底，未锁定态仅提供轻微半透底板便于拖拽与点击按钮
            if (initial.locked) {
                setBackgroundColor(Color.TRANSPARENT)
            } else {
                background = GradientDrawable().apply {
                    shape = GradientDrawable.RECTANGLE
                    cornerRadius = dp(12).toFloat()
                    setColor(Color.parseColor("#3312151B"))
                    setStroke(dp(1), Color.parseColor("#44EEEAE3"))
                }
            }
        }

        val textColumn = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }

        val maxLyricWidth = (displayWidth * 0.90f).roundToInt()

        val primary = TextView(context).apply {
            setTextColor(Color.parseColor("#FFFFFFFF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 16f)
            typeface = Typeface.create(Typeface.SERIF, Typeface.NORMAL)
            // 允许最多双行并加宽显示区域，防止长歌词被截断
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            maxWidth = maxLyricWidth
            gravity = Gravity.CENTER_HORIZONTAL
            // 透明底时通过深色描边阴影保障在亮色/游戏画面上的清晰度
            setShadowLayer(6f, 0f, 1.5f, Color.parseColor("#E6000000"))
        }

        val translation = TextView(context).apply {
            setTextColor(Color.parseColor("#EDE8DF"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f)
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
            maxWidth = maxLyricWidth
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(0, dp(2), 0, 0)
            setShadowLayer(5f, 0f, 1.2f, Color.parseColor("#E6000000"))
        }

        textColumn.addView(primary)
        textColumn.addView(translation)

        val actions = LinearLayout(context).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(10), 0, 0, 0)
        }

        val lockBtn = TextView(context).apply {
            text = "🔒"
            setTextColor(Color.parseColor("#D8C7A8"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(dp(6), dp(4), dp(6), dp(4))
            setOnClickListener { onToggleLock() }
        }

        val closeBtn = TextView(context).apply {
            text = "✕"
            setTextColor(Color.parseColor("#B8B4AC"))
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setPadding(dp(6), dp(4), dp(4), dp(4))
            setOnClickListener { onDismiss() }
        }

        actions.addView(lockBtn)
        actions.addView(closeBtn)

        container.addView(textColumn)
        container.addView(actions)

        var startY = 0
        var touchStartY = 0f
        textColumn.setOnTouchListener { view, event ->
            if (lastLocked == true) return@setOnTouchListener false
            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    startY = params.y
                    touchStartY = event.rawY
                    dragging = true
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val delta = (event.rawY - touchStartY).roundToInt()
                    params.y = (startY + delta).coerceIn(dp(24), (displayHeight * 0.85f).roundToInt())
                    runCatching { wm.updateViewLayout(container, params) }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    val ratio = (params.y.toFloat() / displayHeight.toFloat()).coerceIn(0.05f, 0.85f)
                    dragging = false
                    onPositionChanged(ratio)
                    view.performClick()
                    true
                }
                MotionEvent.ACTION_CANCEL -> {
                    dragging = false
                    params.y = startY
                    runCatching { wm.updateViewLayout(container, params) }
                    true
                }
                else -> false
            }
        }

        val attached = runCatching {
            wm.addView(container, params)
            true
        }.getOrElse { firstErr ->
            // 部分 ROM（如 HyperOS/MIUI）在 FLAG_LAYOUT_NO_LIMITS 下可能拒绝添加悬浮窗，降级重试一次
            Log.w("FloatingLyrics", "addView with NO_LIMITS failed, retrying safely", firstErr)
            params.flags = params.flags and WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS.inv()
            runCatching {
                wm.addView(container, params)
                true
            }.getOrElse { secondErr ->
                Log.w("FloatingLyrics", "addView fallback failed", secondErr)
                false
            }
        }
        if (attached) {
            rootView = container
            primaryView = primary
            translationView = translation
            controlsRow = actions
            lockButton = lockBtn
            closeButton = closeBtn
            layoutParams = params
            lastLocked = initial.locked
        }
    }
}
