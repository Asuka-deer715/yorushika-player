package com.yorushika.player.ui.theme

import androidx.annotation.DrawableRes
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.yorushika.player.R
import com.yorushika.player.core.ThemePreset

private val RainCappuccinoColors = lightColorScheme(
    primary = Color(0xFF86563B),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE7DCD3),
    onPrimaryContainer = Color(0xFF3E2312),
    secondary = Color(0xFF4F6B72),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFD6E4E3),
    onSecondaryContainer = Color(0xFF223338),
    background = Color(0xFFF7F0E5),
    onBackground = Color(0xFF3E494B),
    surface = Color(0xFFE5EEED),
    onSurface = Color(0xFF3E494B),
    surfaceVariant = Color(0xFFD9E4E2),
    onSurfaceVariant = Color(0xFF646F6D),
    outline = Color(0xFFB8C8C5),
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
    onSurfaceVariant = Color(0xFF65717B),
    outline = Color(0xFFDEDFD9),
)

private val CharcoalDarkColors = darkColorScheme(
    primary = Color(0xFFC9B18B),
    onPrimary = Color(0xFF221D15),
    primaryContainer = Color(0xFF3A342B),
    onPrimaryContainer = Color(0xFFF3E6D1),
    secondary = Color(0xFFB1B0AD),
    onSecondary = Color(0xFF1C1D20),
    secondaryContainer = Color(0xFF313338),
    onSecondaryContainer = Color(0xFFEEEAE3),
    background = Color(0xFF1C1D20),
    onBackground = Color(0xFFEEEAE3),
    surface = Color(0xFF26282C),
    onSurface = Color(0xFFEEEAE3),
    surfaceVariant = Color(0xFF313338),
    onSurfaceVariant = Color(0xFFB1B0AD),
    outline = Color(0xFF45474C),
)

private val SakuraSpringColors = lightColorScheme(
    primary = Color(0xFF873B53),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFDFCDD0),
    onPrimaryContainer = Color(0xFF3B1522),
    secondary = Color(0xFF6E4B55),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE4D5D3),
    onSecondaryContainer = Color(0xFF302D34),
    background = Color(0xFFE9DED8),
    onBackground = Color(0xFF302D34),
    surface = Color(0xFFD8C5C2),
    onSurface = Color(0xFF302D34),
    surfaceVariant = Color(0xFFE1D2CE),
    onSurfaceVariant = Color(0xFF5F5558),
    outline = Color(0xFFA8908D),
)

private val MoonlightDarkColors = darkColorScheme(
    primary = Color(0xFF97C8CF),
    onPrimary = Color(0xFF0E232B),
    primaryContainer = Color(0xFF2A414E),
    onPrimaryContainer = Color(0xFFDCEFF2),
    secondary = Color(0xFFA8BBC3),
    onSecondary = Color(0xFF132028),
    secondaryContainer = Color(0xFF2B3E4A),
    onSecondaryContainer = Color(0xFFE5ECEB),
    background = Color(0xFF192630),
    onBackground = Color(0xFFE5ECEB),
    surface = Color(0xFF233540),
    onSurface = Color(0xFFE5ECEB),
    surfaceVariant = Color(0xFF2C404D),
    onSurfaceVariant = Color(0xFFA8BBC3),
    outline = Color(0xFF405760),
)

private val MakeinuColors = lightColorScheme(
    primary = Color(0xFFA66336),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE8D8C6),
    onPrimaryContainer = Color(0xFF3D210E),
    secondary = Color(0xFF6E6054),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE3D8C8),
    onSecondaryContainer = Color(0xFF231C17),
    background = Color(0xFFF2ECE2),
    onBackground = Color(0xFF231C17),
    surface = Color(0xFFE8DFD1),
    onSurface = Color(0xFF231C17),
    surfaceVariant = Color(0xFFE0D4C3),
    onSurfaceVariant = Color(0xFF6E6054),
    outline = Color(0xFFD6C8B6),
)

private val ManuscriptColors = lightColorScheme(
    primary = Color(0xFF8E4C5C),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE4D5D7),
    onPrimaryContainer = Color(0xFF3A1A22),
    secondary = Color(0xFF665C5D),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFE3DBD7),
    onSecondaryContainer = Color(0xFF24272C),
    background = Color(0xFFDFD7D2),
    onBackground = Color(0xFF24272C),
    surface = Color(0xFFEBE4E0),
    onSurface = Color(0xFF24272C),
    surfaceVariant = Color(0xFFE2DAD5),
    onSurfaceVariant = Color(0xFF665C5D),
    outline = Color(0xFFB7A8A4),
)

private val TsukiColors = darkColorScheme(
    primary = Color(0xFFF3E4A2),
    onPrimary = Color(0xFF141D35),
    primaryContainer = Color(0xFF223970),
    onPrimaryContainer = Color(0xFFF9F1CA),
    secondary = Color(0xFF9AB2DB),
    onSecondary = Color(0xFF0E1D42),
    secondaryContainer = Color(0xFF1C336A),
    onSecondaryContainer = Color(0xFFF4ECD4),
    background = Color(0xFF0E1D42),
    onBackground = Color(0xFFF4ECD4),
    surface = Color(0xFF152857),
    onSurface = Color(0xFFF4ECD4),
    surfaceVariant = Color(0xFF1E356E),
    onSurfaceVariant = Color(0xFF9AB2DB),
    outline = Color(0xFF25407D),
)

private val Fire451Colors = darkColorScheme(
    primary = Color(0xFFE64A4F),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFF421C1E),
    onPrimaryContainer = Color(0xFFFFDAD9),
    secondary = Color(0xFFA39390),
    onSecondary = Color(0xFF120E0F),
    secondaryContainer = Color(0xFF2C2023),
    onSecondaryContainer = Color(0xFFECE7DF),
    background = Color(0xFF120E0F),
    onBackground = Color(0xFFECE7DF),
    surface = Color(0xFF1D1618),
    onSurface = Color(0xFFECE7DF),
    surfaceVariant = Color(0xFF2A2023),
    onSurfaceVariant = Color(0xFFA39390),
    outline = Color(0xFF3B2B2E),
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

fun parseHexColorOrNull(hex: String?): Color? {
    val clean = hex?.trim()?.removePrefix("#").orEmpty()
    if (clean.length != 6) return null
    val rgb = clean.toLongOrNull(16) ?: return null
    return Color(0xFF000000L or rgb)
}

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
    custom: List<String> = emptyList(),
    content: @Composable () -> Unit,
) {
    val colors = when (preset) {
        ThemePreset.RAIN_CAPPUCCINO -> RainCappuccinoColors
        ThemePreset.PAPER_LIGHT -> PaperLightColors
        ThemePreset.CHARCOAL_DARK -> CharcoalDarkColors
        ThemePreset.SAKURA_SPRING -> SakuraSpringColors
        ThemePreset.MOONLIGHT_DARK -> MoonlightDarkColors
        ThemePreset.MAKEINU -> MakeinuColors
        ThemePreset.MANUSCRIPT -> ManuscriptColors
        ThemePreset.TSUKI -> TsukiColors
        ThemePreset.FIRE_451 -> Fire451Colors
    }
    MaterialTheme(
        colorScheme = custom.mapNotNull(::parseHexColorOrNull).takeIf { it.size==6 }?.let { c ->
            colors.copy(background=c[0],surface=c[1],surfaceVariant=c[1],onBackground=c[2],onSurface=c[2],
                onSurfaceVariant=c[3],primary=c[4],secondary=c[4],outline=c[5],
                primaryContainer=c[1],onPrimaryContainer=c[2],secondaryContainer=c[1],onSecondaryContainer=c[2],
                onPrimary=if(c[4].luminance()>.45f)Color.Black else Color.White,
                onSecondary=if(c[4].luminance()>.45f)Color.Black else Color.White)
        } ?: colors,
        typography = YorushikaTypography,
        content = content,
    )
}
