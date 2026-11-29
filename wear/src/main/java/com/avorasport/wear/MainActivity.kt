package com.avorasport.wear

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.lifecycleScope
import com.avorasport.wear.data.Paths
import com.avorasport.wear.data.WearRepository
import com.avorasport.wear.ui.AvoraTheme
import com.avorasport.wear.ui.HomeScreen
import com.avorasport.wear.ui.WorkoutScreen
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            AvoraTheme {
                val summary by WearRepository.summary.collectAsStateWithLifecycle()
                val workout by WearRepository.workout.collectAsStateWithLifecycle()
                val connected by WearRepository.phoneConnected.collectAsStateWithLifecycle()
                val scope = rememberCoroutineScope()

                // Läuft ein Training, zeigt die Uhr es direkt an; „Zurück“ wischt zur Übersicht.
                var showHome by remember { mutableStateOf(false) }
                LaunchedEffect(workout?.active) { if (workout == null) showHome = false }

                fun send(path: String) = scope.launch {
                    if (!WearRepository.sendToPhone(this@MainActivity, path)) toast(R.string.phone_not_connected)
                }

                val current = workout
                if (current != null && !showHome) {
                    androidx.activity.compose.BackHandler { showHome = true }
                    WorkoutScreen(
                        workout = current,
                        onSetDone = { send(Paths.WORKOUT_SET_DONE) },
                        onSkipRest = { send(Paths.WORKOUT_SKIP_REST) },
                        onNextExercise = { send(Paths.WORKOUT_NEXT) },
                    )
                } else {
                    HomeScreen(
                        summary = summary,
                        workout = current,
                        phoneConnected = connected,
                        onAddWater = { ml ->
                            scope.launch {
                                if (WearRepository.addWater(this@MainActivity, ml)) {
                                    toast(R.string.water_added)
                                } else {
                                    toast(R.string.phone_not_connected)
                                }
                            }
                        },
                        onOpenWorkout = { showHome = false },
                    )
                }
            }
        }
    }

    override fun onResume() {
        super.onResume()
        lifecycleScope.launch { WearRepository.load(this@MainActivity) }
    }

    private fun toast(res: Int) {
        Toast.makeText(this, res, Toast.LENGTH_SHORT).show()
    }
}
