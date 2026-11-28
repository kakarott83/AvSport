package com.avorasport.wear.tile

import android.content.Context
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.CircularProgressIndicator
import androidx.wear.protolayout.material.ProgressIndicatorColors
import androidx.wear.protolayout.material.Text
import androidx.wear.protolayout.material.Typography
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.avorasport.wear.MainActivity
import com.avorasport.wear.R
import com.avorasport.wear.data.DailySummary
import com.avorasport.wear.data.WearRepository
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import java.text.NumberFormat

/**
 * Tile „AvoraSport heute“: kcal (Ring) + Wasser. Liest nur den lokalen Cache
 * (WearRepository) — aktualisiert wird sie, sobald das Handy neue Daten schickt.
 */
class SummaryTileService : TileService() {

    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> {
        val summary = WearRepository.cachedSummary(this)
        val tile = TileBuilders.Tile.Builder()
            .setResourcesVersion(RESOURCES_VERSION)
            // Spätestens jede halbe Stunde neu zeichnen (Tageswechsel → Werte auf 0).
            .setFreshnessIntervalMillis(30 * 60 * 1000L)
            .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(layout(this, summary)))
            .build()
        return Futures.immediateFuture(tile)
    }

    override fun onTileResourcesRequest(
        requestParams: RequestBuilders.ResourcesRequest,
    ): ListenableFuture<ResourceBuilders.Resources> =
        Futures.immediateFuture(
            ResourceBuilders.Resources.Builder().setVersion(RESOURCES_VERSION).build(),
        )

    private fun layout(context: Context, s: DailySummary): LayoutElementBuilders.LayoutElement {
        val nf = NumberFormat.getIntegerInstance()
        val liters = NumberFormat.getNumberInstance().apply {
            minimumFractionDigits = 1
            maximumFractionDigits = 1
        }

        val kcalLine = if (s.kcalGoal > 0) {
            context.getString(R.string.tile_kcal_of, nf.format(s.kcalEaten), nf.format(s.kcalGoal))
        } else {
            context.getString(R.string.tile_kcal, nf.format(s.kcalEaten))
        }
        val waterLine = if (s.waterGoalMl > 0) {
            context.getString(R.string.tile_water_of, liters.format(s.waterMl / 1000.0), liters.format(s.waterGoalMl / 1000.0))
        } else {
            context.getString(R.string.tile_water, liters.format(s.waterMl / 1000.0))
        }

        val column = LayoutElementBuilders.Column.Builder()
            .setHorizontalAlignment(LayoutElementBuilders.HORIZONTAL_ALIGN_CENTER)
            .addContent(text(context, context.getString(R.string.today), Typography.TYPOGRAPHY_CAPTION2, MUTED))
            .addContent(text(context, kcalLine, Typography.TYPOGRAPHY_TITLE3, CALORIES))
            .addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(4f)).build())
            .addContent(text(context, waterLine, Typography.TYPOGRAPHY_BODY1, WATER))
            .build()

        val ring = CircularProgressIndicator.Builder()
            .setProgress(ratio(s.kcalEaten, s.kcalGoal))
            .setCircularProgressIndicatorColors(ProgressIndicatorColors(argb(CALORIES), argb(TRACK)))
            .build()

        val openApp = ModifiersBuilders.Clickable.Builder()
            .setId("open_app")
            .setOnClick(
                ActionBuilders.LaunchAction.Builder()
                    .setAndroidActivity(
                        ActionBuilders.AndroidActivity.Builder()
                            .setPackageName(context.packageName)
                            .setClassName(MainActivity::class.java.name)
                            .build(),
                    )
                    .build(),
            )
            .build()

        return LayoutElementBuilders.Box.Builder()
            .setModifiers(ModifiersBuilders.Modifiers.Builder().setClickable(openApp).build())
            .addContent(ring)
            .addContent(column)
            .build()
    }

    private fun text(context: Context, value: String, typography: Int, color: Int) =
        Text.Builder(context, value)
            .setTypography(typography)
            .setColor(argb(color))
            .setMaxLines(1)
            .build()

    private fun ratio(value: Int, goal: Int): Float =
        if (goal <= 0) 0f else (value.toFloat() / goal).coerceIn(0f, 1f)

    companion object {
        private const val RESOURCES_VERSION = "1"
        private const val CALORIES = 0xFF00E5FF.toInt()
        private const val WATER = 0xFF29B6F6.toInt()
        private const val MUTED = 0xFF8A8A8A.toInt()
        private const val TRACK = 0xFF2A2A2A.toInt()
    }
}
