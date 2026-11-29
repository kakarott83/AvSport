package com.avorasport.wear.data

import org.json.JSONObject
import java.time.LocalDate

/** Data-Layer-Pfade — müssen mit modules/wear-sync (Handy) übereinstimmen. */
object Paths {
    const val SUMMARY = "/avora/summary"
    const val WORKOUT = "/avora/workout"

    const val WATER_ADD = "/avora/water/add"
    const val REQUEST_SYNC = "/avora/request-sync"
    const val WORKOUT_SET_DONE = "/avora/workout/set-done"
    const val WORKOUT_SKIP_REST = "/avora/workout/skip-rest"
    const val WORKOUT_NEXT = "/avora/workout/next"
}

/** Tageswerte, die das Handy schickt (Dashboard-Stand). */
data class DailySummary(
    val date: String,
    val kcalEaten: Int,
    val kcalGoal: Int,
    val waterMl: Int,
    val waterGoalMl: Int,
) {
    /** Werte von gestern zählen heute nicht mehr. */
    fun forToday(): DailySummary =
        if (date == LocalDate.now().toString()) this
        else copy(date = LocalDate.now().toString(), kcalEaten = 0, waterMl = 0)

    fun toJson(): String = JSONObject()
        .put("date", date)
        .put("kcalEaten", kcalEaten)
        .put("kcalGoal", kcalGoal)
        .put("waterMl", waterMl)
        .put("waterGoalMl", waterGoalMl)
        .toString()

    companion object {
        val EMPTY = DailySummary(LocalDate.now().toString(), 0, 0, 0, 0)

        fun fromJson(json: String?): DailySummary? = try {
            if (json.isNullOrBlank()) null else JSONObject(json).let {
                DailySummary(
                    date = it.optString("date", LocalDate.now().toString()),
                    kcalEaten = it.optInt("kcalEaten"),
                    kcalGoal = it.optInt("kcalGoal"),
                    waterMl = it.optInt("waterMl"),
                    waterGoalMl = it.optInt("waterGoalMl"),
                )
            }
        } catch (e: Exception) {
            null
        }
    }
}

/** Zustand des laufenden Trainings auf dem Handy (app/(app)/active-workout.tsx). */
data class WorkoutState(
    val active: Boolean,
    val planName: String,
    val exercise: String,
    val setNumber: Int,
    val targetSets: Int,
    val reps: String,
    val weight: String,
    val targetDurationSec: Int,
    /** Epoch-Millis, wann die Pause endet; 0 = keine Pause. */
    val restEndsAt: Long,
    val restTotalSec: Int,
    val isCircuit: Boolean,
    val round: Int,
    val totalRounds: Int,
    val exerciseIndex: Int,
    val exerciseCount: Int,
    val nextExercise: String,
    val finished: Boolean,
    val kcal: Int,
) {
    val isResting: Boolean get() = restEndsAt > System.currentTimeMillis()

    companion object {
        fun fromJson(json: String?): WorkoutState? = try {
            if (json.isNullOrBlank()) null else JSONObject(json).let {
                WorkoutState(
                    active = it.optBoolean("active"),
                    planName = it.optString("planName"),
                    exercise = it.optString("exercise"),
                    setNumber = it.optInt("setNumber", 1),
                    targetSets = it.optInt("targetSets"),
                    reps = it.optString("reps"),
                    weight = it.optString("weight"),
                    targetDurationSec = it.optInt("targetDurationSec"),
                    restEndsAt = it.optLong("restEndsAt"),
                    restTotalSec = it.optInt("restTotalSec"),
                    isCircuit = it.optBoolean("isCircuit"),
                    round = it.optInt("round", 1),
                    totalRounds = it.optInt("totalRounds"),
                    exerciseIndex = it.optInt("exerciseIndex"),
                    exerciseCount = it.optInt("exerciseCount"),
                    nextExercise = it.optString("nextExercise"),
                    finished = it.optBoolean("finished"),
                    kcal = it.optInt("kcal"),
                )
            }
        } catch (e: Exception) {
            null
        }
    }
}
