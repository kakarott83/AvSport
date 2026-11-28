package com.avorasport.wear.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.wear.compose.material.Colors
import androidx.wear.compose.material.MaterialTheme

/** Farben wie in der Handy-App (Dashboard / Scanner). */
object AvoraColors {
    val Background = Color(0xFF121212)
    val Surface = Color(0xFF1E1E1E)
    val Primary = Color(0xFF0A7EA4)
    val Calories = Color(0xFF00E5FF)
    val Water = Color(0xFF29B6F6)
    val Rest = Color(0xFFFF9100)
    val Success = Color(0xFF4CAF50)
    val Muted = Color(0xFF8A8A8A)
    val Track = Color(0xFF2A2A2A)
}

@Composable
fun AvoraTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colors = Colors(
            primary = AvoraColors.Primary,
            secondary = AvoraColors.Calories,
            background = AvoraColors.Background,
            surface = AvoraColors.Surface,
            onPrimary = Color.White,
            onSecondary = Color.Black,
            onBackground = Color.White,
            onSurface = Color.White,
        ),
        content = content,
    )
}
