package com.yorushika.player.ui.theme

import androidx.annotation.DrawableRes
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.yorushika.player.R
import com.yorushika.player.core.ThemePreset

private val RainCappuccinoColors = lightColorScheme(
    primary = Color(0xFF7B4B2A),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE7DCD3),
    onPrimaryContainer = Color(0xFF3E2312),
    secondary = Color(0xFF4F6B72),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFD6E4E3),
    onSecondaryContainer = Color(0xFF223338),
    background = Color(0xFFF4EFE6),
    onBackground = Color(0xFF2C3437),
    surface = Color(0xFFE3ECEB),
    onSurface = Color(0xFF2C3437),
    surfaceVariant = Color(0xFFD9E4E2),
    onSurfaceVariant = Color(0xFF5D6A6D),
    outline = Color(0xFFC5D3D1),
)

private val PaperLightColors = lightColorScheme(
    primary = Color(0xFF356D8B),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFDCE9EF),
    onPrimaryContainer = Color(0xFF1A3C4E),
    secondary = Color(0xFF566F7C),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE7ECEA),
    onSecondaryContainer = Color(0xFF202C35),
    background = Color(0xFFF5F5F1),
    onBackground = Color(0xFF202C35),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF202C35),
    surfaceVariant = Color(0xFFECEEE9),
    onSurfaceVariant = Color(0xFF606D77),
    outline = Color(0xFFDADCD5),
)

private val MoonlightDarkColors = darkColorScheme(
    primary = Color(0xFF7FB7D4),
    onPrimary = Color(0xFF0E2430),
    primaryContainer = Color(0xFF1E3A4A),
    onPrimaryContainer = Color(0xFFD6ECF7),
    secondary = Color(0xFF93AFC0),
    onSecondary = Color(0xFF13222B),
    secondaryContainer = Color(0xFF22303C),
    onSecondaryContainer = Color(0xFFE2ECF1),
    background = Color(0xFF121A21),
    onBackground = Color(0xFFEDF2F4),
    surface = Color(0xFF1A252F),
    onSurface = Color(0xFFEDF2F4),
    surfaceVariant = Color(0xFF22313E),
    onSurfaceVariant = Color(0xFF9AAAB6),
    outline = Color(0xFF304250),
)

private val SakuraSpringColors = lightColorScheme(
    primary = Color(0xFFC86D84),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFF7E2E7),
    onPrimaryContainer = Color(0xFF52202E),
    secondary = Color(0xFF8A6772),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFF3E7EA),
    onSecondaryContainer = Color(0xFF36242A),
    background = Color(0xFFFBF5F6),
    onBackground = Color(0xFF332429),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF332429),
    surfaceVariant = Color(0xFFF3E9EC),
    onSurfaceVariant = Color(0xFF7C666E),
    outline = Color(0xFFE7D6DC),
)

private val YorushikaTypography = Typography(
    headlineMedium = TextStyle(
        fontFamily = FontFamily.Serif,
        fontWeight = FontWeight.Medium,
        fontSize = 24.sp,
        lineHeight = 32.sp,
        letterSpacing = 0.4.sp,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Bold,
        fontSize = 19.sp,
        lineHeight = 26.sp,
        letterSpacing = 0.1.sp,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.SemiBold,
        fontSize = 15.5.sp,
        lineHeight = 22.sp,
    ),
    titleSmall = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Medium,
        fontSize = 14.sp,
        lineHeight = 20.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 13.5.sp,
        lineHeight = 20.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.SansSerif,
        fontWeight = FontWeight.Normal,
        fontSize = 12.sp,
        lineHeight = 16.sp,
    ),
)

@DrawableRes
fun coverDrawableForKey(key: String?): Int = when (key) {
    "elma" -> R.drawable.cover_elma
    "plagiarism" -> R.drawable.cover_plagiarism
    "creation" -> R.drawable.cover_creation
    "magic_lantern" -> R.drawable.cover_magic_lantern
    "music" -> R.drawable.cover_music
    "second_person" -> R.drawable.cover_second_person
    else -> R.drawable.ic_elma
}

@Composable
fun YorushikaTheme(
    preset: ThemePreset,
    content: @Composable () -> Unit,
) {
    val colors = when (preset) {
        ThemePreset.RAIN_CAPPUCCINO -> RainCappuccinoColors
        ThemePreset.PAPER_LIGHT -> PaperLightColors
        ThemePreset.MOONLIGHT_DARK -> MoonlightDarkColors
        ThemePreset.SAKURA_SPRING -> SakuraSpringColors
    }
    MaterialTheme(
        colorScheme = colors,
        typography = YorushikaTypography,
        content = content,
    )
}
