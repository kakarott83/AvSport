package com.avorasport.wear.ui

import android.content.Context
import android.os.VibrationEffect
import android.os.VibratorManager
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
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
import com.avorasport.wear.data.WorkoutState
import kotlinx.coroutines.delay

@Composable
fun WorkoutScreen(
    workout: WorkoutState,
    onSetDone: () -> Unit,
    onSkipRest: () -> Unit,
    onNextExercise: () -> Unit,
) {
    // Sekundentakt für den Pausen-Countdown (das Handy liefert nur das Endzeitpunkt).
    var now by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(workout.restEndsAt) {
        while (workout.restEndsAt > System.currentTimeMillis()) {
            now = System.currentTimeMillis()
            delay(250)
        }
        now = System.currentTimeMillis()
    }

    val context = LocalContext.current
    // Pause zu Ende → kurz vibrieren (nur wenn diese Pause auf der Uhr mitgelaufen ist).
    LaunchedEffect(workout.restEndsAt) {
        val wait = workout.restEndsAt - System.currentTimeMillis()
        if (wait > 0) {
            delay(wait)
            vibrate(context)
        }
    }

    if (workout.finished) {
        FinishedView(workout)
        return
    }

    val restRemainingSec = ((workout.restEndsAt - now + 999) / 1000).coerceAtLeast(0)
    if (restRemainingSec > 0) {
        RestView(workout, restRemainingSec.toInt(), onSkipRest)
    } else {
        ExerciseView(workout, onSetDone, onNextExercise)
    }
}

@Composable
private fun ExerciseView(workout: WorkoutState, onSetDone: () -> Unit, onNextExercise: () -> Unit) {
    val listState = rememberScalingLazyListState()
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
                    text = progressLabel(workout),
                    color = AvoraColors.Muted,
                    fontSize = 11.sp,
                    textAlign = TextAlign.Center,
                )
            }
            item {
                Text(
                    text = workout.exercise.ifBlank { stringResource(R.string.free_workout) },
                    fontSize = 17.sp,
                    fontWeight = FontWeight.Bold,
                    textAlign = TextAlign.Center,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.padding(horizontal = 8.dp),
                )
            }
            item {
                Text(
                    text = targetLabel(workout),
                    color = AvoraColors.Calories,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center,
                )
            }
            item {
                Chip(
                    onClick = onSetDone,
                    label = { Text(stringResource(R.string.set_done), fontWeight = FontWeight.Bold) },
                    colors = ChipDefaults.primaryChipColors(backgroundColor = AvoraColors.Success),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            if (!workout.isCircuit && workout.exerciseIndex + 1 < workout.exerciseCount) {
                item {
                    Chip(
                        onClick = onNextExercise,
                        label = { Text(stringResource(R.string.next_exercise)) },
                        secondaryLabel = if (workout.nextExercise.isNotBlank()) {
                            { Text(workout.nextExercise, maxLines = 1) }
                        } else {
                            null
                        },
                        colors = ChipDefaults.secondaryChipColors(),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            if (workout.kcal > 0) {
                item {
                    Text(
                        text = stringResource(R.string.kcal_burned, workout.kcal),
                        color = AvoraColors.Muted,
                        fontSize = 11.sp,
                    )
                }
            }
        }
    }
}

@Composable
private fun RestView(workout: WorkoutState, remainingSec: Int, onSkipRest: () -> Unit) {
    val total = workout.restTotalSec.coerceAtLeast(1)
    Scaffold(timeText = { TimeText() }) {
        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            CircularProgressIndicator(
                progress = remainingSec.toFloat() / total,
                indicatorColor = AvoraColors.Rest,
                trackColor = AvoraColors.Track,
                strokeWidth = 6.dp,
                modifier = Modifier.fillMaxSize().padding(2.dp),
            )
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                Text(stringResource(R.string.rest), color = AvoraColors.Muted, fontSize = 12.sp)
                Text(
                    text = formatSeconds(remainingSec),
                    fontSize = 34.sp,
                    fontWeight = FontWeight.Bold,
                    color = AvoraColors.Rest,
                )
                if (workout.nextExercise.isNotBlank()) {
                    Text(
                        text = stringResource(R.string.up_next, workout.nextExercise),
                        fontSize = 11.sp,
                        color = AvoraColors.Muted,
                        textAlign = TextAlign.Center,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.padding(horizontal = 24.dp),
                    )
                }
                Spacer(Modifier.height(6.dp))
                Chip(
                    onClick = onSkipRest,
                    label = { Text(stringResource(R.string.skip_rest)) },
                    colors = ChipDefaults.secondaryChipColors(),
                )
            }
        }
    }
}

@Composable
private fun FinishedView(workout: WorkoutState) {
    Scaffold(timeText = { TimeText() }) {
        Column(
            modifier = Modifier.fillMaxSize().padding(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Text(
                text = stringResource(R.string.workout_finished),
                fontSize = 16.sp,
                fontWeight = FontWeight.Bold,
                color = AvoraColors.Success,
                textAlign = TextAlign.Center,
            )
            if (workout.kcal > 0) {
                Text(
                    text = stringResource(R.string.kcal_burned, workout.kcal),
                    color = AvoraColors.Muted,
                    fontSize = 12.sp,
                )
            }
            Text(
                text = stringResource(R.string.finish_on_phone),
                color = AvoraColors.Muted,
                fontSize = 11.sp,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(top = 6.dp),
            )
        }
    }
}

@Composable
private fun progressLabel(w: WorkoutState): String = when {
    w.isCircuit && w.totalRounds > 0 ->
        stringResource(R.string.round_of, w.round, w.totalRounds)
    w.targetSets > 0 ->
        stringResource(R.string.set_of, w.setNumber, w.targetSets)
    else -> stringResource(R.string.set_n, w.setNumber)
}

@Composable
private fun targetLabel(w: WorkoutState): String = when {
    w.targetDurationSec > 0 -> formatSeconds(w.targetDurationSec)
    w.weight.isNotBlank() && w.reps.isNotBlank() ->
        stringResource(R.string.reps_at_weight, w.reps, w.weight)
    w.reps.isNotBlank() -> stringResource(R.string.reps_only, w.reps)
    else -> ""
}

private fun formatSeconds(total: Int): String = "%d:%02d".format(total / 60, total % 60)

private fun vibrate(context: Context) {
    try {
        val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager ?: return
        vm.defaultVibrator.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 300, 150, 300), -1))
    } catch (_: Exception) {
        // Vibration ist nur ein Hinweis — nie abstürzen.
    }
}
