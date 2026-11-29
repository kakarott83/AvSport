package com.avorasport.wear.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.PositionIndicator
import androidx.wear.compose.material.Scaffold
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import com.avorasport.wear.R
import com.avorasport.wear.data.DailySummary
import com.avorasport.wear.data.WorkoutState
import java.text.NumberFormat

@Composable
fun HomeScreen(
    summary: DailySummary,
    workout: WorkoutState?,
    phoneConnected: Boolean,
    onAddWater: (Int) -> Unit,
    onOpenWorkout: () -> Unit,
) {
    val listState = rememberScalingLazyListState()
    val nf = NumberFormat.getIntegerInstance()

    Scaffold(
        timeText = { TimeText() },
        positionIndicator = { PositionIndicator(scalingLazyListState = listState) },
    ) {
        ScalingLazyColumn(
            state = listState,
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            item {
                Text(
                    text = stringResource(R.string.today),
                    color = AvoraColors.Muted,
                    fontSize = 12.sp,
                )
            }

            item {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    ProgressValue(
                        progress = ratio(summary.kcalEaten, summary.kcalGoal),
                        color = AvoraColors.Calories,
                        value = nf.format(summary.kcalEaten),
                        label = if (summary.kcalGoal > 0) {
                            stringResource(R.string.of_kcal, nf.format(summary.kcalGoal))
                        } else {
                            stringResource(R.string.kcal)
                        },
                    )
                    ProgressValue(
                        progress = ratio(summary.waterMl, summary.waterGoalMl),
                        color = AvoraColors.Water,
                        value = formatLiters(summary.waterMl),
                        label = if (summary.waterGoalMl > 0) {
                            stringResource(R.string.of_liters, formatLiters(summary.waterGoalMl))
                        } else {
                            stringResource(R.string.liters)
                        },
                    )
                }
            }

            if (workout != null) {
                item {
                    Chip(
                        onClick = onOpenWorkout,
                        label = { Text(stringResource(R.string.workout_running)) },
                        secondaryLabel = { Text(workout.exercise, maxLines = 1) },
                        colors = ChipDefaults.primaryChipColors(backgroundColor = AvoraColors.Primary),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }

            item {
                Chip(
                    onClick = { onAddWater(250) },
                    label = { Text(stringResource(R.string.add_water, 250)) },
                    colors = ChipDefaults.secondaryChipColors(),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            item {
                Chip(
                    onClick = { onAddWater(500) },
                    label = { Text(stringResource(R.string.add_water, 500)) },
                    colors = ChipDefaults.secondaryChipColors(),
                    modifier = Modifier.fillMaxWidth(),
                )
            }

            // Noch nie Daten bekommen → Anbindung in der Handy-App wohl noch aus
            if (phoneConnected && summary.kcalGoal == 0 && summary.waterGoalMl == 0) {
                item {
                    Text(
                        text = stringResource(R.string.enable_on_phone),
                        color = AvoraColors.Muted,
                        fontSize = 11.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 4.dp, start = 8.dp, end = 8.dp),
                    )
                }
            }

            if (!phoneConnected) {
                item {
                    Text(
                        text = stringResource(R.string.phone_not_connected),
                        color = AvoraColors.Rest,
                        fontSize = 12.sp,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(top = 4.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun ProgressValue(progress: Float, color: androidx.compose.ui.graphics.Color, value: String, label: String) {
    Box(contentAlignment = Alignment.Center, modifier = Modifier.size(76.dp)) {
        CircularProgressIndicator(
            progress = progress,
            indicatorColor = color,
            trackColor = AvoraColors.Track,
            strokeWidth = 5.dp,
            modifier = Modifier.size(76.dp),
        )
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Text(text = value, fontSize = 16.sp, fontWeight = FontWeight.Bold, color = color)
            Text(text = label, fontSize = 9.sp, color = AvoraColors.Muted, textAlign = TextAlign.Center)
        }
    }
}

private fun ratio(value: Int, goal: Int): Float =
    if (goal <= 0) 0f else (value.toFloat() / goal).coerceIn(0f, 1f)

private fun formatLiters(ml: Int): String {
    val nf = NumberFormat.getNumberInstance().apply {
        minimumFractionDigits = 1
        maximumFractionDigits = 1
    }
    return nf.format(ml / 1000.0)
}
