import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { router, useFocusEffect } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppState,
  Dimensions,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LineChart } from "react-native-gifted-charts";
import Animated, {
  FadeInDown,
  useAnimatedProps,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";

import { CalorieBreakdownModal } from "@/components/CalorieBreakdownModal";
import { FoodScanner } from "@/components/FoodScanner";
import { TipDetailModal } from "@/components/TipDetailModal";
import PremiumHintCard from "@/components/PremiumHintCard";
import { weightChartScale, weightChartSpacing, weightLabelStep } from "@/lib/weightChart";
import { TipOfTheDayCard } from "@/components/TipOfTheDayCard";
import { Toast } from "@/components/Toast";
import { useCalorieGoal } from "@/hooks/useCalorieGoal";
import { useHealthData } from "@/hooks/useHealthData";
import { useStepGoal } from "@/hooks/useStepGoal";
import { useTipOfTheDay } from "@/hooks/useTipOfTheDay";
import { useWaterIntake } from "@/hooks/useWaterIntake";
import { isStale, loadCache, saveCache } from "@/lib/dashboardCache";
import { clearCredentials } from "@/lib/credentialStore";
import { HealthManager } from "@/lib/healthManager";
import { formatNumber, getLanguage, getLocale, t, tList, useTranslation } from "@/lib/i18n";
import { syncHealthToSupabase } from "@/lib/healthSync";
import { CTA_ROUTES, type TipCta } from "@/lib/tips";
import { onGarminLinked, syncWatchGoals } from "@/lib/garmin";
import { onWearEnabledChange, syncSummaryToWatch } from "@/lib/wearSync";
import { resolveDayIndexForDate } from "@/services/gemini/trainingProvider";
import { supabase } from "@/services/supabaseClient";
import type { FoodAnalysis } from "@/types/vision";

// ─────────────────────────────────────────
// Types
// ─────────────────────────────────────────

type Profile = {
  display_name: string | null;
  weight_kg: number | null;
  protein_per_kg: number | null;
};

type WeightEntry = { value: number; measured_at: string };
type Plan = { id: string; title: string; scheduled_days: number[] | null };
type DailyLogRow = { date: string; tags: string[] | null };
type WeightTagInfo = { period: boolean; alcohol: boolean };

// ─────────────────────────────────────────
// Constants
// ─────────────────────────────────────────

const CHART_W = Dimensions.get("window").width - 88;
const CHART_H = 90; // LineChart height prop
const YAXIS_W = 35; // gifted-charts default yAxisLabelWidth
const CHART_PAD = 12; // initialSpacing = endSpacing
const CHART_SECTIONS = 3;
/** So viele der neuesten Gewichtswerte zeigt das Dashboard. */
const WEIGHT_POINTS = 20;

const RING_SIZE = 168;
const R_OUT = 76;
const W_OUT = 11;
const R_MID = 62;
const W_MID = 10;
const R_IN = 48;
const W_IN = 9;
const R_H2O = 35;
const W_H2O = 8;

const CIRC_OUT = 2 * Math.PI * R_OUT;
const CIRC_MID = 2 * Math.PI * R_MID;
const CIRC_IN = 2 * Math.PI * R_IN;
const CIRC_H2O = 2 * Math.PI * R_H2O;

const SPRING_CFG = {
  damping: 14,
  stiffness: 55,
  overshootClamping: false,
} as const;

const COLOR_CALORIES = "#00E5FF"; // allgemeiner UI-Akzent (Buttons, Chart, Links)
const COLOR_STEPS    = "#FF9100";
const COLOR_PROTEIN  = "#FF5252";
const COLOR_WATER    = "#29B6F6";
/** Kalorien-Ring: kräftiges Grün, klar getrennt vom Wasser-Blau. */
const COLOR_CAL_RING = "#22C55E";

// Tag IDs as defined in calendar.tsx DEFAULT_TAGS
const TAG_ID_PERIOD = "period";
const TAG_ID_ALCOHOL = "no_alcohol";

// ─────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
function tomorrowISO() {
  return new Date(Date.now() + 86400000).toISOString().slice(0, 10);
}
function sixtyDaysAgoISO() {
  return new Date(Date.now() - 60 * 86400000).toISOString().slice(0, 10);
}

function calcProteinGoal(p: Profile): number {
  if (!p.weight_kg) return 0;
  return Math.round(p.weight_kg * (p.protein_per_kg ?? 2.0));
}

function nextScheduledDayName(
  scheduledDays: number[] | null | undefined,
): string | null {
  if (!scheduledDays || scheduledDays.length === 0) return null;
  const today = new Date().getDay();
  for (let i = 1; i <= 7; i++) {
    const candidate = (today + i) % 7;
    if (scheduledDays.includes(candidate)) return tList("common.weekdaysShort")[candidate];
  }
  return null;
}

function isoToLabel(iso: string): string {
  const sep = getLanguage() === "de" ? "." : "/";
  return iso.substring(8, 10) + sep + iso.substring(5, 7) + (sep === "." ? "." : "");
}

/**
 * Build chart data with per-point colors + date field for tooltip.
 * Period  → red  (#FF5252)
 * Alcohol → yellow (#FFD600)
 * Normal  → white
 */
function toChartData(
  entries: WeightEntry[],
  tagMap: Map<string, WeightTagInfo>,
) {
  const step = weightLabelStep(entries.length);
  const last = entries.length - 1;
  return entries.map((e, i) => {
    const date = e.measured_at.slice(0, 10);
    const info = tagMap.get(date);
    let dataPointColor = "#fff";
    let dataPointRadius = 3;
    if (info?.period) {
      dataPointColor = "#FF5252";
      dataPointRadius = 5;
    } else if (info?.alcohol) {
      dataPointColor = "#FFD600";
      dataPointRadius = 5;
    }
    return {
      value: e.value,
      // Erster und letzter Punkt immer beschriftet, dazwischen jeder `step`-te
      // (aber nicht direkt vor dem letzten, sonst überlappen die Datumsangaben).
      label:
        i === last || (i % step === 0 && last - i >= Math.ceil(step / 2))
          ? isoToLabel(e.measured_at)
          : "",
      dataPointText: "",
      dataPointColor,
      dataPointRadius,
      date, // used by pointerLabelComponent
    };
  });
}

/**
 * For each tagged data point, compute an absolute-positioned background strip.
 * Strips sit behind the chart at the x-position of the tagged measurement.
 */
function buildChartStrips(
  entries: WeightEntry[],
  tagMap: Map<string, WeightTagInfo>,
): { left: number; width: number; color: string }[] {
  if (entries.length < 2) return [];
  const spacing = weightChartSpacing(entries.length, CHART_W, CHART_PAD);
  return entries.flatMap((e, i) => {
    const info = tagMap.get(e.measured_at.slice(0, 10));
    if (!info?.period && !info?.alcohol) return [];
    const cx = CHART_PAD + i * spacing;
    const left = Math.max(0, cx - spacing / 2);
    const right = Math.min(CHART_W, cx + spacing / 2);
    return [
      {
        left,
        width: right - left,
        color: info.period ? "rgba(255,82,82,0.13)" : "rgba(255,213,0,0.09)",
      },
    ];
  });
}

/**
 * Compute a human-readable weight insight.
 * Priority 1 – period correlation via average comparison (needs ≥2 period entries).
 * Priority 2 – single largest jump correlated with period or alcohol.
 */
function computeWeightInsight(
  entries: WeightEntry[],
  tagMap: Map<string, WeightTagInfo>,
): string | null {
  if (entries.length < 3) return null;

  const periodEntries = entries.filter(
    (e) => tagMap.get(e.measured_at.slice(0, 10))?.period,
  );
  const normalEntries = entries.filter(
    (e) => !tagMap.get(e.measured_at.slice(0, 10))?.period,
  );

  // Correlation analysis: enough data on both sides?
  if (periodEntries.length >= 2 && normalEntries.length >= 2) {
    const avgP =
      periodEntries.reduce((s, e) => s + e.value, 0) / periodEntries.length;
    const avgN =
      normalEntries.reduce((s, e) => s + e.value, 0) / normalEntries.length;
    if (avgP - avgN > 0.3) {
      const lo = Math.min(...periodEntries.map((e) => e.value));
      const hi = Math.max(...periodEntries.map((e) => e.value));
      return t("home.insightPeriodRange", { range: (hi - lo).toFixed(1) });
    }
  }

  // Fallback: single largest jump
  let maxJump = 0,
    maxIdx = -1;
  for (let i = 1; i < entries.length; i++) {
    const d = entries[i].value - entries[i - 1].value;
    if (d > maxJump) {
      maxJump = d;
      maxIdx = i;
    }
  }
  if (maxJump >= 0.5 && maxIdx >= 0) {
    const d1 = entries[maxIdx].measured_at.slice(0, 10);
    const d2 = entries[maxIdx - 1].measured_at.slice(0, 10);
    if (tagMap.get(d1)?.period || tagMap.get(d2)?.period)
      return t("home.insightPeriodJump", { jump: maxJump.toFixed(1) });
    if (tagMap.get(d1)?.alcohol || tagMap.get(d2)?.alcohol)
      return t("home.insightAlcoholJump", { jump: maxJump.toFixed(1) });
  }

  return null;
}

// ─────────────────────────────────────────
// AnimatedCircle
// ─────────────────────────────────────────

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// ─────────────────────────────────────────
// TripleRing
// ─────────────────────────────────────────

/** Stand eines Rings für die Detail-Anzeige in der Ringmitte. */
export type RingDetail = { label: string; value: string; goal: string; color: string };

/** Ring-Index unter dem Tipp (0 kcal, 1 Schritte, 2 Protein, 3 Wasser) oder -1 (Mitte/Rand). */
export function ringIndexAt(x: number, y: number): number {
  const d = Math.hypot(x - RING_SIZE / 2, y - RING_SIZE / 2);
  const rings: [number, number][] = [[R_OUT, W_OUT], [R_MID, W_MID], [R_IN, W_IN], [R_H2O, W_H2O]];
  for (let i = 0; i < rings.length; i++) {
    const [r, w] = rings[i];
    if (Math.abs(d - r) <= w / 2 + 3) return i;
  }
  return -1;
}

function GoalRings({
  calorieProgress,
  stepsProgress,
  proteinProgress,
  waterProgress,
  remaining,
  details,
  selected,
  onSelect,
}: {
  calorieProgress: number;
  stepsProgress: number;
  proteinProgress: number;
  waterProgress: number;
  remaining: number;
  /** Stand je Ring (kcal, Schritte, Protein, Wasser) — Tippen zeigt ihn in der Mitte */
  details: RingDetail[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const offOut = useSharedValue(CIRC_OUT);
  const offMid = useSharedValue(CIRC_MID);
  const offIn = useSharedValue(CIRC_IN);
  const offH2o = useSharedValue(CIRC_H2O);

  useEffect(() => {
    offOut.value = withSpring(
      CIRC_OUT * (1 - Math.min(calorieProgress, 1)),
      SPRING_CFG,
    );
    offMid.value = withSpring(
      CIRC_MID * (1 - Math.min(stepsProgress, 1)),
      SPRING_CFG,
    );
    offIn.value = withSpring(
      CIRC_IN * (1 - Math.min(proteinProgress, 1)),
      SPRING_CFG,
    );
    offH2o.value = withSpring(
      CIRC_H2O * (1 - Math.min(waterProgress, 1)),
      SPRING_CFG,
    );
  }, [calorieProgress, stepsProgress, proteinProgress, waterProgress]);

  const propsOut = useAnimatedProps(() => ({ strokeDashoffset: offOut.value }));
  const propsMid = useAnimatedProps(() => ({ strokeDashoffset: offMid.value }));
  const propsIn  = useAnimatedProps(() => ({ strokeDashoffset: offIn.value  }));
  const propsH2o = useAnimatedProps(() => ({ strokeDashoffset: offH2o.value }));

  const displayRemaining = remaining < 0 ? 0 : remaining;
  const detail = selected >= 0 ? details[selected] : null;

  return (
    <Pressable
      style={{ width: RING_SIZE, height: RING_SIZE }}
      onPress={(e) => {
        const i = ringIndexAt(e.nativeEvent.locationX, e.nativeEvent.locationY);
        // Tippen in die Mitte schließt die Detail-Anzeige
        onSelect(i);
      }}
      accessibilityRole="button"
      accessibilityLabel={details.map((d) => `${d.label} ${d.value} ${d.goal}`).join(', ')}
    >
      <Svg
        width={RING_SIZE}
        height={RING_SIZE}
        style={{ transform: [{ rotate: "-90deg" }] }}
      >
        {/* Hintergrund-Ringe */}
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_OUT} stroke="#1a2a2a" strokeWidth={W_OUT} fill="none" />
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_MID} stroke="#2a1a08" strokeWidth={W_MID} fill="none" />
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_IN}  stroke="#2a0d0d" strokeWidth={W_IN}  fill="none" />
        <Circle cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_H2O} stroke="#0a1f28" strokeWidth={W_H2O} fill="none" />
        {/* Animierte Fortschritts-Ringe */}
        <AnimatedCircle
          cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_OUT}
          stroke={COLOR_CAL_RING} strokeWidth={W_OUT} fill="none"
          strokeDasharray={CIRC_OUT} strokeLinecap="round"
          animatedProps={propsOut}
        />
        <AnimatedCircle
          cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_MID}
          stroke={COLOR_STEPS} strokeWidth={W_MID} fill="none"
          strokeDasharray={CIRC_MID} strokeLinecap="round"
          animatedProps={propsMid}
        />
        <AnimatedCircle
          cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_IN}
          stroke={COLOR_PROTEIN} strokeWidth={W_IN} fill="none"
          strokeDasharray={CIRC_IN} strokeLinecap="round"
          animatedProps={propsIn}
        />
        <AnimatedCircle
          cx={RING_SIZE / 2} cy={RING_SIZE / 2} r={R_H2O}
          stroke={COLOR_WATER} strokeWidth={W_H2O} fill="none"
          strokeDasharray={CIRC_H2O} strokeLinecap="round"
          animatedProps={propsH2o}
        />
      </Svg>
      {/* Ringmitte: "Noch X kcal" bzw. Stand des angetippten Rings */}
      <View style={ringStyles.center} pointerEvents="none">
        {detail ? (
          <>
            <Text style={[ringStyles.noch, { color: detail.color }]}>{detail.label}</Text>
            <Text style={[ringStyles.detailValue]} numberOfLines={1} adjustsFontSizeToFit>{detail.value}</Text>
            {detail.goal ? <Text style={ringStyles.sub}>{detail.goal}</Text> : null}
          </>
        ) : (
          <>
            <Text style={ringStyles.noch}>{t("home.ringRemaining")}</Text>
            <Text style={ringStyles.pct}>{displayRemaining}</Text>
            <Text style={ringStyles.sub}>kcal</Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const ringStyles = StyleSheet.create({
  center: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  noch: {
    color: "#888",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 1,
  },
  pct: {
    fontSize: 22,
    fontWeight: "800",
    color: COLOR_CAL_RING,
    lineHeight: 24,
  },
  sub: {
    color: "#888",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginTop: 2,
  },
  detailValue: {
    fontSize: 17,
    fontWeight: "800",
    color: "#fff",
    lineHeight: 22,
    maxWidth: R_H2O * 2 - W_H2O - 6,
  },
});

// ─────────────────────────────────────────
// Screen
// ─────────────────────────────────────────

export default function HomeScreen() {
  const { language } = useTranslation();
  // ── Calorie goal (TDEE + training burn + luteal bonus) via shared hook ────────
  const { healthBurnKcal, healthSteps, healthProtein, syncHealth, refreshHealth } = useHealthData();
  // Nur Schritte über dem Schrittziel erhöhen das Kalorienziel (siehe useCalorieGoal)
  const { currentGoal, bonusActive, breakdown } = useCalorieGoal(syncHealth ? healthSteps : null);
  const [breakdownOpen, setBreakdownOpen] = useState(false);
  // Angetippter Ring (−1 = keiner) — nach 4 s wieder „Noch X kcal“
  const [selectedRing, setSelectedRing] = useState(-1);
  const ringTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectRing = useCallback((index: number) => {
    if (ringTimer.current) clearTimeout(ringTimer.current);
    setSelectedRing(index);
    if (index >= 0) ringTimer.current = setTimeout(() => setSelectedRing(-1), 4000);
  }, []);
  useEffect(() => () => { if (ringTimer.current) clearTimeout(ringTimer.current); }, []);
  const { stepGoal } = useStepGoal();
  const water = useWaterIntake();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [proteinGoal, setProteinGoal] = useState(0);
  const [todayKcal, setTodayKcal] = useState(0);
  const [todayProtein, setTodayProtein] = useState(0);
  const [burnedKcal, setBurnedKcal] = useState(0);
  const [weightData, setWeightData] = useState<WeightEntry[]>([]);
  const [scheduledPlan, setScheduledPlan] = useState<Plan | null>(null);
  const [lastPlan, setLastPlan] = useState<Plan | null>(null);
  const [trainedToday, setTrainedToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date | null>(null);
  const [hmStatus, setHmStatus] = useState(HealthManager.getStatus());
  // Mirrors HealthManager._isNativeReady — prevents any HC call during the
  // Android startup window before the permission launcher is registered.
  const [nativeReady, setNativeReady] = useState(HealthManager.isNativeReady());
  // 'loading' = kein Cache + kein Live-Fetch fertig
  // 'cache'   = zeigt lokale Daten, Live-Fetch läuft noch/fehlgeschlagen
  // 'live'    = frische Daten aus Supabase/Health
  const [dataSource, setDataSource] = useState<"loading" | "cache" | "live">(
    "loading",
  );
  const [cacheTimestamp, setCacheTimestamp] = useState<number | null>(null);

  // Ref für aktuelle Health-Werte, damit fetchDashboardData (useCallback ohne
  // deps) trotzdem aktuelle Werte in den Cache schreiben kann.
  const latestHealthRef = useRef<{ steps: number; burnKcal: number }>({
    steps: 0,
    burnKcal: 0,
  });

  // Weight-chart tag overlay
  const [weightTagMap, setWeightTagMap] = useState<Map<string, WeightTagInfo>>(
    new Map(),
  );
  const [weightInsight, setWeightInsight] = useState<string | null>(null);

  // Food scanner
  const [scannerOpen, setScannerOpen] = useState(false);

  // Tipp des Tages (lib/tips.ts)
  const tipOfDay = useTipOfTheDay();
  const [tipOpen, setTipOpen] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const waterSectionY = useRef(0);

  function openTip() {
    setTipOpen(true);
    tipOfDay.markOpened();
  }

  function handleTipCta(cta: TipCta) {
    setTipOpen(false);
    if (cta === "scan") {
      setScannerOpen(true);
    } else if (cta === "water") {
      scrollRef.current?.scrollTo({ y: Math.max(0, waterSectionY.current - 16), animated: true });
    } else if (cta === "day_log") {
      router.push({ pathname: CTA_ROUTES.day_log.pathname as never, params: { dayLog: String(Date.now()) } });
    } else {
      router.push(CTA_ROUTES[cta].pathname as never);
    }
  }

  // Wasser: frei eingegebene Menge
  const [customWaterMl, setCustomWaterMl] = useState("");
  const [waterToast, setWaterToast] = useState<string | null>(null);

  async function handleAddWater(ml: number) {
    const ok = await water.addIntake(ml);
    setWaterToast(
      ok ? t("home.waterAdded", { ml }) : t("home.waterSaveFailed"),
    );
  }

  function addCustomWater() {
    const ml = parseInt(customWaterMl, 10);
    if (!Number.isFinite(ml) || ml <= 0) return;
    void handleAddWater(Math.min(ml, 3000));
    setCustomWaterMl("");
  }

  function handleFoodDetected(data: FoodAnalysis) {
    setTodayKcal((prev) => prev + data.calories);
    setTodayProtein((prev) => prev + data.protein);
  }

  // Löst bei Split-Plänen (plan_days) den heutigen Trainingstag auf und startet ihn.
  async function handleStartPlan(plan: Plan) {
    const dayIndex = resolveDayIndexForDate(plan.scheduled_days, new Date());
    const { data: day } = await supabase
      .from("plan_days")
      .select("id")
      .eq("plan_id", plan.id)
      .eq("day_index", dayIndex)
      .maybeSingle();

    router.push({
      pathname: "/active-workout",
      params: {
        planId: plan.id,
        planName: plan.title,
        ...(day ? { dayId: day.id } : {}),
      },
    });
  }

  // Health-Ref aktuell halten, damit fetchDashboardData (leere deps) beim
  // Speichern des Caches immer die neuesten Health-Werte sieht.
  useEffect(() => {
    latestHealthRef.current = { steps: healthSteps, burnKcal: healthBurnKcal };
  }, [healthSteps, healthBurnKcal]);

  // Startup guard: init() läuft einmalig beim Mount.
  // syncHealthToSupabase() und alle nativen HC-Calls werden erst ausgeführt,
  // wenn _isNativeReady true ist (nach initialize() + 500 ms Anlaufzeit).
  // Solange nativeReady false ist, bleiben Sync-Button und Pull-to-Refresh
  // für HC-Operationen gesperrt — kein Kotlin-Crash durch uninitialized launcher.
  useEffect(() => {
    setHmStatus("pending");
    setNativeReady(false);
    HealthManager.init().then(ready => {
      setHmStatus(HealthManager.getStatus());
      setNativeReady(HealthManager.isNativeReady());
      if (ready) {
        // Beim Öffnen der App Health-Daten holen und anzeigen, wann zuletzt.
        void syncHealthToSupabase().then(() => setLastSynced(new Date()));
      }
    });
  }, []);

  // Kcal ticker
  const [displayKcal, setDisplayKcal] = useState(0);
  const kcalRaf = useRef<ReturnType<typeof requestAnimationFrame> | null>(null);

  useEffect(() => {
    if (loading || todayKcal === 0) {
      setDisplayKcal(0);
      return;
    }
    const duration = 900;
    const start = Date.now();
    const target = todayKcal;
    const tick = () => {
      const t = Math.min((Date.now() - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayKcal(Math.round(target * eased));
      if (t < 1) kcalRaf.current = requestAnimationFrame(tick);
    };
    kcalRaf.current = requestAnimationFrame(tick);
    return () => {
      if (kcalRaf.current) cancelAnimationFrame(kcalRaf.current);
    };
  }, [todayKcal, loading]);

  // ── Wear-OS-Uhr: Tageswerte für Startseite + Tile (no-op ohne Uhr / auf iOS) ──
  // wearTick: beim Einschalten im Profil sofort mit kcal-Ziel nachsenden
  const [wearTick, setWearTick] = useState(0);
  useEffect(() => onWearEnabledChange(() => setWearTick((n) => n + 1)), []);
  useEffect(() => onGarminLinked(() => setWearTick((n) => n + 1)), []);
  useEffect(() => {
    if (loading || water.loading || currentGoal <= 0) return;
    void syncSummaryToWatch({
      kcalEaten: Math.round(todayKcal),
      kcalGoal: Math.round(currentGoal),
      waterMl: water.consumedMl,
      waterGoalMl: water.goalMl,
      proteinG: Math.round(todayProtein),
      proteinGoalG: Math.round(proteinGoal),
      steps: healthSteps,
      stepGoal,
    });
    // Garmin (watch-api): nur die Ziele — Ist-Werte zählt der Server selbst
    void syncWatchGoals(currentGoal, water.goalMl, proteinGoal);
  }, [loading, water.loading, todayKcal, currentGoal, water.consumedMl, water.goalMl, proteinGoal, todayProtein,
      healthSteps, stepGoal, wearTick]);

  // ── Data fetch ──────────────────────────────────────────────────────────────

  // Counter-based cancellation: incrementing before a new fetch invalidates
  // any in-flight promise from a previous call.
  const fetchCountRef = useRef(0);

  const fetchDashboardData = useCallback(async (): Promise<boolean> => {
    const fetchId = ++fetchCountRef.current;

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || fetchCountRef.current !== fetchId) return false;

      const today = todayISO();
      const tomorrow = tomorrowISO();
      const todayDay = new Date().getDay();

      const [
        profileRes,
        foodRes,
        weightRes,
        scheduledRes,
        lastPlanRes,
        trainRes,
        burnedRes,
        dailyLogsRes,
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name, weight_kg, protein_per_kg")
          .eq("id", user.id)
          .single(),
        supabase
          .from("food_logs")
          .select("calories, protein")
          .eq("user_id", user.id)
          .gte("created_at", today)
          .lt("created_at", tomorrow),
        supabase
          .from("body_measurements")
          .select("value, measured_at")
          .eq("user_id", user.id)
          .eq("region", "Gewicht")
          // Die NEUESTEN Werte laden (absteigend + Limit), unten wieder
          // chronologisch sortiert. Aufsteigend + Limit lieferte die ältesten
          // 14 Einträge — neue Messungen fehlten dann im Diagramm.
          .order("measured_at", { ascending: false })
          .limit(WEIGHT_POINTS),
        supabase
          .from("workout_plans")
          .select("id, title, scheduled_days")
          .eq("user_id", user.id)
          .contains("scheduled_days", [todayDay])
          .limit(1),
        supabase
          .from("workout_plans")
          .select("id, title, scheduled_days")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("exercise_logs")
          .select("id")
          .eq("user_id", user.id)
          .gte("created_at", today)
          .lt("created_at", tomorrow)
          .limit(1),
        supabase
          .from("exercise_logs")
          .select("calories_burned")
          .eq("user_id", user.id)
          .gte("created_at", today)
          .lt("created_at", tomorrow),
        // Daily logs for last 60 days — for weight chart tag overlay + luteal detection
        supabase
          .from("daily_logs")
          .select("date, tags")
          .eq("user_id", user.id)
          .gte("date", sixtyDaysAgoISO())
          .lte("date", today),
      ]);

      if (fetchCountRef.current !== fetchId) return false;

      let prof: Profile | null = null;
      if (profileRes.data) {
        prof = profileRes.data as Profile;
        setProfile(prof);
      }

      const kcal =
        foodRes.data?.reduce((s, l) => s + (l.calories ?? 0), 0) ?? 0;
      const prot =
        foodRes.data?.reduce((s, l) => s + (l.protein ?? 0), 0) ?? 0;
      const burned =
        burnedRes.data?.reduce((s, l) => s + (l.calories_burned ?? 0), 0) ?? 0;
      const pg = prof ? calcProteinGoal(prof) : 0;

      setTodayKcal(kcal);
      setTodayProtein(prot);
      setBurnedKcal(burned);
      setScheduledPlan(scheduledRes.data?.[0] ?? null);
      setLastPlan(lastPlanRes.data?.[0] ?? null);
      setTrainedToday((trainRes.data?.length ?? 0) > 0);
      if (prof) setProteinGoal(pg);

      const logRows: DailyLogRow[] = (dailyLogsRes.data ?? []) as DailyLogRow[];
      const entries: WeightEntry[] = [...(weightRes.data ?? [])].reverse();
      setWeightData(entries);

      const tMap = new Map<string, WeightTagInfo>();
      for (const row of logRows) {
        const t = row.tags ?? [];
        tMap.set(row.date, {
          period: t.includes(TAG_ID_PERIOD),
          alcohol: t.includes(TAG_ID_ALCOHOL),
        });
      }
      setWeightTagMap(tMap);
      setWeightInsight(computeWeightInsight(entries, tMap));

      // Erfolgreichen Fetch in den lokalen Cache schreiben
      void saveCache({
        todayKcal: kcal,
        todayProtein: prot,
        burnedKcal: burned,
        proteinGoal: pg,
        healthSteps: latestHealthRef.current.steps,
        healthBurnKcal: latestHealthRef.current.burnKcal,
      });

      return true;
    } catch (error) {
      console.warn("[Dashboard] Laden fehlgeschlagen (offline?):", error);
      return false;
    }
  }, []);

  // Tipp des Tages bei jedem Fokus neu bestimmen (neuer Tag, Profil-Schalter)
  const reloadTip = tipOfDay.reload;
  useFocusEffect(
    useCallback(() => {
      void reloadTip();
    }, [reloadTip]),
  );

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      async function run() {
        // ── Schritt 1: Cache sofort laden und anzeigen ──────────────────────
        const cache = await loadCache();
        if (cancelled) return;

        if (cache) {
          // Cache vorhanden → UI sofort befüllen, kein Ladebalken nötig
          setTodayKcal(cache.todayKcal);
          setTodayProtein(cache.todayProtein);
          setBurnedKcal(cache.burnedKcal);
          setProteinGoal(cache.proteinGoal);
          setDataSource("cache");
          setCacheTimestamp(cache.cachedAt);
          setLoading(false);
        } else {
          // Kein Cache → Ladebalken zeigen bis Live-Daten ankommen
          setLoading(true);
        }

        // ── Schritt 2: Live-Daten im Hintergrund laden ──────────────────────
        const success = await fetchDashboardData();
        if (cancelled) return;

        setLoading(false);
        if (success) {
          setDataSource("live");
          setCacheTimestamp(null);
        }
        // Bei Fehler: dataSource bleibt 'cache' (oder 'loading' ohne Cache)
      }

      run();

      return () => {
        cancelled = true;
        fetchCountRef.current++; // laufenden Fetch ungültig machen
      };
    }, [fetchDashboardData]),
  );

  const handleManualSync = useCallback(async () => {
    setIsSyncing(true);
    try {
      // Guard: HC-Sync nur wenn nativer Launcher bereit ist.
      // nativeReady spiegelt HealthManager._isNativeReady wider und ist erst
      // true nachdem initialize() + 500 ms Wartezeit abgeschlossen sind.
      const [success] = await Promise.all([
        fetchDashboardData(),
        nativeReady
          ? syncHealthToSupabase().then(() => refreshHealth())
          : (__DEV__
              ? Promise.resolve(void console.log("[HomeScreen] health sync skipped — native not ready"))
              : Promise.resolve()),
      ]);
      setLastSynced(new Date());
      if (success) {
        setDataSource("live");
        setCacheTimestamp(null);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [fetchDashboardData, refreshHealth, nativeReady]);

  // Kommt die App aus dem Hintergrund zurück, Health-Daten und Dashboard still
  // (ohne Lade-Spinner) neu holen — beim Kaltstart übernimmt das der Fokus-Effekt.
  // Höchstens einmal pro Minute, damit schnelles Hin- und Herwechseln nichts flutet.
  const lastForegroundSyncRef = useRef(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || !nativeReady) return;
      const now = Date.now();
      if (now - lastForegroundSyncRef.current < 60_000) return;
      lastForegroundSyncRef.current = now;
      void syncHealthToSupabase()
        .then(() => Promise.all([refreshHealth(), fetchDashboardData()]))
        .then(() => setLastSynced(new Date()))
        .catch(() => {});
    });
    return () => sub.remove();
  }, [fetchDashboardData, refreshHealth, nativeReady]);

  async function handleLogout() {
    await clearCredentials();
    await supabase.auth.signOut();
  }

  // ── Derived ──────────────────────────────────────────────────────────────────

  const { calorieRatio, proteinRatio, remaining } = useMemo(
    () => ({
      calorieRatio: currentGoal > 0 ? todayKcal / currentGoal : 0,
      // In DEV mock mode healthProtein changes on every sync, making the
      // protein ring animate visibly. In production healthProtein is 0 and
      // todayProtein (from food_logs) is used instead.
      proteinRatio:
        proteinGoal > 0
          ? (__DEV__ && healthProtein > 0 ? healthProtein : todayProtein) /
            proteinGoal
          : 0,
      remaining: currentGoal - displayKcal,
    }),
    [currentGoal, todayKcal, proteinGoal, todayProtein, healthProtein, displayKcal],
  );

  const { chartData, latestWeight, hasTaggedPoints, chartStrips, chartScale, chartSpacing } = useMemo(
    () => ({
      chartData: toChartData(weightData, weightTagMap),
      latestWeight:
        weightData.length > 0 ? weightData[weightData.length - 1].value : null,
      hasTaggedPoints: weightData.some((e) => {
        const info = weightTagMap.get(e.measured_at.slice(0, 10));
        return info?.period || info?.alcohol;
      }),
      chartStrips: buildChartStrips(weightData, weightTagMap),
      chartScale: weightChartScale(weightData.map((e) => e.value), CHART_SECTIONS),
      chartSpacing: weightChartSpacing(weightData.length, CHART_W, CHART_PAD),
    }),
    [weightData, weightTagMap, language],
  );

  const {
    displayPlan,
    isPlanScheduledToday,
    planDays,
    isTodayTrainingDay,
    nextDayName,
  } = useMemo(() => {
    const plan = scheduledPlan ?? lastPlan;
    const dayNum = new Date().getDay();
    const days = plan?.scheduled_days ?? null;
    const isToday = days ? days.includes(dayNum) : false;
    return {
      displayPlan: plan,
      isPlanScheduledToday: !!scheduledPlan,
      planDays: days,
      isTodayTrainingDay: isToday,
      nextDayName: !isToday ? nextScheduledDayName(days) : null,
    };
  }, [scheduledPlan, lastPlan, language]);

  // Tooltip renderer (closure over weightTagMap)
  const renderTooltip = (items: any[]) => {
    const item = items[0];
    if (!item) return null;
    const info = weightTagMap.get(item.date as string);
    const tags: string[] = [];
    if (info?.period) tags.push(t("home.tagPeriod"));
    if (info?.alcohol) tags.push(t("home.tagAlcohol"));
    return (
      <View style={styles.tooltip}>
        <Text style={styles.tooltipWeight}>{item.value} kg</Text>
        {tags.length > 0 && (
          <Text style={styles.tooltipTags}>{tags.join(" · ")}</Text>
        )}
        {item.date && (
          <Text style={styles.tooltipDate}>
            {isoToLabel(item.date as string)}
          </Text>
        )}
      </View>
    );
  };

  return (
    <View style={styles.flex}>
      <FoodScanner
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleFoodDetected}
        dailyKcalGoal={currentGoal > 0 ? currentGoal : undefined}
        proteinGoal={proteinGoal > 0 ? proteinGoal : undefined}
      />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isSyncing}
            onRefresh={handleManualSync}
            tintColor="#00E5FF"
            colors={["#00E5FF"]}
          />
        }
      >
        {/* ══ HEADER ══ */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>
              {profile?.display_name
                ? t("home.greetingName", { name: profile.display_name })
                : t("home.greeting")}
            </Text>
            <Text style={styles.appName}>AvoraSport</Text>
            {lastSynced && (
              <Text style={styles.syncText}>
                {t("home.syncedAt", {
                  time: lastSynced.toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" }),
                })}
              </Text>
            )}
          </View>
          <View style={styles.headerActions}>
            {/* Sync: Apple Health / Health Connect neu abfragen + Dashboard neu laden */}
            <TouchableOpacity
              style={[styles.iconBtn, styles.syncBtn, isSyncing && { opacity: 0.6 }]}
              onPress={handleManualSync}
              disabled={isSyncing}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={t("home.syncNow")}
            >
              <MaterialIcons
                name={isSyncing ? "hourglass-top" : "sync"}
                size={20}
                color={COLOR_CALORIES}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              onPress={handleLogout}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <MaterialIcons name="logout" size={20} color="#888" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Offline-Indikator ── */}
        {dataSource === "cache" && !loading && (
          <View style={styles.offlineBanner}>
            <MaterialIcons name="cloud-off" size={12} color="#FF9100" />
            <Text style={styles.offlineBannerText}>
              {cacheTimestamp && isStale(cacheTimestamp)
                ? t("home.offlineCache", { time: new Date(cacheTimestamp).toLocaleTimeString(getLocale(), { hour: "2-digit", minute: "2-digit" }) })
                : t("home.offlineLocal")}
            </Text>
          </View>
        )}

        {!loading && (
          <>
            {/* ── Eigener Premium-Hinweis (Gratis-Nutzer ab Tag 30, lib/premiumHint.ts) ── */}
            <PremiumHintCard />

            {/* ── Tipp des Tages ── */}
            {tipOfDay.tip && (
              <Animated.View entering={FadeInDown.delay(0).duration(600).springify()}>
                <TipOfTheDayCard tip={tipOfDay.tip} onPress={openTip} />
              </Animated.View>
            )}

            {/* ── Ernährungs-Widget ── */}
            {currentGoal > 0 && (
              <Animated.View
                entering={FadeInDown.delay(0).duration(600).springify()}
                style={styles.card}
              >
                <Text style={styles.cardLabel}>{t("home.nutritionToday")}</Text>
                <View style={styles.nutritionRow}>
                  {/* Ring + Legende als vertikale Einheit */}
                  <View style={styles.ringWithLegend}>
                    <GoalRings
                      calorieProgress={calorieRatio}
                      stepsProgress={healthSteps / stepGoal}
                      proteinProgress={proteinRatio}
                      waterProgress={water.goalMl > 0 ? water.consumedMl / water.goalMl : 0}
                      remaining={remaining}
                      selected={selectedRing}
                      onSelect={selectRing}
                      details={[
                        { label: "kcal", color: COLOR_CAL_RING, value: formatNumber(Math.round(todayKcal)),
                          goal: currentGoal > 0 ? `/ ${formatNumber(Math.round(currentGoal))}` : "" },
                        { label: t("home.legendSteps"), color: COLOR_STEPS, value: formatNumber(healthSteps),
                          goal: stepGoal > 0 ? `/ ${formatNumber(stepGoal)}` : "" },
                        { label: t("home.legendProtein"), color: COLOR_PROTEIN,
                          value: `${Math.round(__DEV__ && healthProtein > 0 ? healthProtein : todayProtein)} g`,
                          goal: proteinGoal > 0 ? `/ ${proteinGoal} g` : "" },
                        { label: t("home.legendWater"), color: COLOR_WATER,
                          value: `${formatNumber(water.consumedMl / 1000, { maximumFractionDigits: 1 })} l`,
                          goal: water.goalMl > 0 ? `/ ${formatNumber(water.goalMl / 1000, { maximumFractionDigits: 1 })} l` : "" },
                      ]}
                    />
                    <View style={styles.ringLegend}>
                      <Pressable style={styles.ringLegendItem} onPress={() => selectRing(0)} hitSlop={4}>
                        <View style={[styles.ringLegendDot, { backgroundColor: COLOR_CAL_RING }]} />
                        <Text style={[styles.ringLegendText, selectedRing === 0 && { color: "#fff" }]}>{t("home.legendKcal")}</Text>
                      </Pressable>
                      <Pressable style={styles.ringLegendItem} onPress={() => selectRing(1)} hitSlop={4}>
                        <View style={[styles.ringLegendDot, { backgroundColor: COLOR_STEPS }]} />
                        <Text style={[styles.ringLegendText, selectedRing === 1 && { color: "#fff" }]}>{t("home.legendSteps")}</Text>
                      </Pressable>
                      <Pressable style={styles.ringLegendItem} onPress={() => selectRing(2)} hitSlop={4}>
                        <View style={[styles.ringLegendDot, { backgroundColor: COLOR_PROTEIN }]} />
                        <Text style={[styles.ringLegendText, selectedRing === 2 && { color: "#fff" }]}>{t("home.legendProtein")}</Text>
                      </Pressable>
                      <Pressable style={styles.ringLegendItem} onPress={() => selectRing(3)} hitSlop={4}>
                        <View style={[styles.ringLegendDot, { backgroundColor: COLOR_WATER }]} />
                        <Text style={[styles.ringLegendText, selectedRing === 3 && { color: "#fff" }]}>{t("home.legendWater")}</Text>
                      </Pressable>
                    </View>
                  </View>
                  <View style={styles.nutritionInfo}>
                    <Text style={styles.kcalValue}>{displayKcal}</Text>
                    <TouchableOpacity
                      onPress={() => setBreakdownOpen(true)}
                      activeOpacity={0.7}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      style={styles.goalLink}
                    >
                      <Text style={styles.kcalUnit}>{t("home.ofKcal", { goal: currentGoal })}</Text>
                      <MaterialIcons name="info-outline" size={12} color="#999" />
                    </TouchableOpacity>
                    {bonusActive && (
                      <Text style={styles.lutealBonusText}>{t("home.cycleBonus")}</Text>
                    )}
                    <View style={styles.kcalDivider} />
                    <Text
                      style={[
                        styles.kcalRemaining,
                        {
                          color:
                            remaining < 0
                              ? "#f44336"
                              : remaining < currentGoal * 0.15
                                ? "#ff9800"
                                : COLOR_CAL_RING,
                        },
                      ]}
                    >
                      {remaining < 0 ? "+" : ""}
                      {Math.abs(remaining)}
                    </Text>
                    <Text style={styles.kcalUnit}>
                      {remaining < 0 ? t("home.kcalExceeded") : t("home.kcalAvailable")}
                    </Text>
                    <View style={styles.legendRow}>
                      {burnedKcal > 0 && (
                        <View style={styles.legendChip}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: COLOR_STEPS },
                            ]}
                          />
                          <Text style={styles.legendText}>
                            {burnedKcal} kcal
                          </Text>
                        </View>
                      )}
                      {healthBurnKcal > 0 && (
                        <View style={styles.legendChip}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: "#4CAF50" },
                            ]}
                          />
                          <Text style={styles.legendText}>
                            {healthBurnKcal} kcal ❤️
                          </Text>
                        </View>
                      )}
                      {proteinGoal > 0 && (
                        <View style={styles.legendChip}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: COLOR_PROTEIN },
                            ]}
                          />
                          <Text style={styles.legendText}>
                            {Math.round(todayProtein)}/{proteinGoal}g P
                          </Text>
                        </View>
                      )}
                      {water.goalMl > 0 && (
                        <View style={styles.legendChip}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: COLOR_WATER },
                            ]}
                          />
                          <Text style={styles.legendText}>
                            {formatNumber(water.consumedMl / 1000, { maximumFractionDigits: 1 })}/{formatNumber(water.goalMl / 1000, { maximumFractionDigits: 1 })} l
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.cardLink}
                  onPress={() => router.push("/(app)/(tabs)/nutrition")}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cardLinkText}>{t("home.logMeal")}</Text>
                  <MaterialIcons
                    name="chevron-right"
                    size={15}
                    color={COLOR_CALORIES}
                  />
                </TouchableOpacity>
              </Animated.View>
            )}

            {/* ── Aktivitäts-Karte ── */}
            {healthSteps > 0 && (
              <Animated.View
                entering={FadeInDown.delay(60).duration(500).springify()}
                style={styles.card}
              >
                <Text style={styles.cardLabel}>{t("home.activityToday")}</Text>

                {/* Schrittzahl + Prozent-Badge */}
                <View style={styles.activityHeader}>
                  <View>
                    <Text style={styles.activitySteps}>
                      {formatNumber(healthSteps)}
                    </Text>
                    <Text style={styles.activitySubtitle}>
                      {t("home.ofSteps", { goal: formatNumber(stepGoal) })}
                    </Text>
                  </View>
                  <View style={styles.activityBadge}>
                    <Text style={styles.activityBadgeText}>
                      {Math.min(Math.round((healthSteps / stepGoal) * 100), 100)} %
                    </Text>
                  </View>
                </View>

                {/* Fortschrittsbalken */}
                <View style={styles.activityBarTrack}>
                  <View
                    style={[
                      styles.activityBarFill,
                      { width: `${Math.min((healthSteps / stepGoal) * 100, 100)}%` },
                    ]}
                  />
                </View>

                {/* Platzhalter für spätere Fitnessdaten */}
                <View style={styles.activityExtras}>
                  {healthBurnKcal > 0 && (
                    <View style={styles.activityExtraItem}>
                      <MaterialIcons name="local-fire-department" size={14} color={COLOR_STEPS} />
                      <Text style={styles.activityExtraLabel}>{t("home.calories")}</Text>
                      <Text style={[styles.activityExtraValue, { color: COLOR_STEPS }]}>
                        {healthBurnKcal} kcal
                      </Text>
                    </View>
                  )}
                  <View style={styles.activityExtraItem}>
                    <MaterialIcons name="favorite-border" size={14} color="#333" />
                    <Text style={styles.activityExtraLabel}>{t("home.pulse")}</Text>
                    <Text style={styles.activityExtraValue}>— bpm</Text>
                  </View>
                  <View style={styles.activityExtraItem}>
                    <MaterialIcons name="timer" size={14} color="#333" />
                    <Text style={styles.activityExtraLabel}>{t("home.activeMinutes")}</Text>
                    <Text style={styles.activityExtraValue}>—</Text>
                  </View>
                </View>
              </Animated.View>
            )}

            {/* ── Gewichtsverlauf ──
                Immer sichtbar: sonst gäbe es ohne Gewichtswerte keinen Weg zu
                "Körperwerte erfassen". Das Diagramm erst ab zwei Messpunkten. */}
              <Animated.View
                entering={FadeInDown.delay(120).duration(600).springify()}
                style={styles.card}
              >
                <View style={styles.cardLabelRow}>
                  <Text style={styles.cardLabel}>{t("home.weightHistory")}</Text>
                  {latestWeight !== null && (
                    <View style={styles.weightBadge}>
                      <Text style={styles.weightBadgeText}>
                        {latestWeight} kg
                      </Text>
                    </View>
                  )}
                </View>

                {chartData.length < 2 ? (
                  <Text style={styles.weightEmptyText}>
                    {t(chartData.length === 0 ? "home.weightEmpty" : "home.weightOnePoint")}
                  </Text>
                ) : (<>
                {/* Chart with background strips overlay */}
                <View style={{ position: "relative" }}>
                  {/* Coloured background strips for tagged days */}
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { left: YAXIS_W, height: CHART_H },
                    ]}
                    pointerEvents="none"
                  >
                    {chartStrips.map((s, idx) => (
                      <View
                        key={idx}
                        style={{
                          position: "absolute",
                          left: s.left,
                          width: s.width,
                          top: 0,
                          height: CHART_H,
                          backgroundColor: s.color,
                          borderRadius: 4,
                        }}
                      />
                    ))}
                  </View>

                  <LineChart
                    data={chartData}
                    areaChart
                    width={CHART_W}
                    height={CHART_H}
                    color={COLOR_CALORIES}
                    thickness={2.5}
                    curved
                    startFillColor="rgba(0,229,255,0.30)"
                    endFillColor="rgba(0,229,255,0.0)"
                    startOpacity={1}
                    endOpacity={0}
                    hideRules
                    yAxisThickness={0}
                    xAxisThickness={1}
                    xAxisColor="#2a2a2a"
                    yAxisTextStyle={{ color: "#555", fontSize: 9 }}
                    xAxisLabelTextStyle={{ color: "#666", fontSize: 9 }}
                    initialSpacing={CHART_PAD}
                    endSpacing={CHART_PAD}
                    spacing={chartSpacing}
                    disableScroll
                    noOfSections={CHART_SECTIONS}
                    yAxisOffset={chartScale.yAxisOffset}
                    stepValue={chartScale.stepValue}
                    maxValue={chartScale.maxValue}
                    backgroundColor="transparent"
                    isAnimated
                    animationDuration={900}
                    pointerConfig={{
                      pointerStripHeight: CHART_H,
                      pointerStripColor: "#333",
                      pointerStripWidth: 1,
                      pointerColor: COLOR_CALORIES,
                      radius: 5,
                      pointerLabelWidth: 160,
                      pointerLabelHeight: 58,
                      autoAdjustPointerLabelPosition: true,
                      pointerLabelComponent: renderTooltip,
                    }}
                  />
                </View>

                {/* Tag legend — only shown when relevant points exist */}
                {hasTaggedPoints && (
                  <View style={styles.chartLegend}>
                    <View style={styles.legendChip}>
                      <View
                        style={[
                          styles.legendDot,
                          {
                            backgroundColor: "#FF5252",
                            width: 9,
                            height: 9,
                            borderRadius: 5,
                          },
                        ]}
                      />
                      <Text style={styles.legendText}>{t("home.legendPeriod")}</Text>
                    </View>
                    <View style={styles.legendChip}>
                      <View
                        style={[
                          styles.legendDot,
                          {
                            backgroundColor: "#FFD600",
                            width: 9,
                            height: 9,
                            borderRadius: 5,
                          },
                        ]}
                      />
                      <Text style={styles.legendText}>{t("home.legendAlcohol")}</Text>
                    </View>
                  </View>
                )}

                {/* Insight text */}
                {weightInsight && (
                  <View style={styles.insightBox}>
                    <Text style={styles.insightText}>{weightInsight}</Text>
                  </View>
                )}
                </>)}

                <TouchableOpacity
                  style={styles.cardLink}
                  onPress={() => router.push("/body-stats")}
                  activeOpacity={0.7}
                >
                  <Text style={styles.cardLinkText}>{t("home.logBodyStats")}</Text>
                  <MaterialIcons
                    name="chevron-right"
                    size={15}
                    color={COLOR_CALORIES}
                  />
                </TouchableOpacity>
              </Animated.View>

            {/* ── Training ── */}
            <Animated.View
              entering={FadeInDown.delay(240).duration(600).springify()}
            >
              <Text style={styles.sectionTitle}>{t("home.training")}</Text>

              {trainedToday && (
                <View style={[styles.card, styles.cardGreen]}>
                  <View style={styles.row}>
                    <MaterialIcons
                      name="check-circle"
                      size={18}
                      color="#4caf50"
                    />
                    <Text style={styles.successText}>{t("home.trainedToday")}</Text>
                  </View>
                </View>
              )}

              {displayPlan && (
                <View style={[styles.card, { marginBottom: 12 }]}>
                  <View style={styles.planCardHeader}>
                    <Text style={styles.cardLabel}>
                      {isPlanScheduledToday
                        ? t("home.planToday")
                        : trainedToday
                          ? t("home.lastPlan")
                          : t("home.readyToday")}
                    </Text>
                    {planDays && planDays.length > 0 && (
                      <View
                        style={[
                          styles.trainingBadge,
                          isTodayTrainingDay && styles.trainingBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.trainingBadgeText,
                            isTodayTrainingDay &&
                              styles.trainingBadgeTextActive,
                          ]}
                        >
                          {isTodayTrainingDay
                            ? t("home.trainingToday")
                            : nextDayName
                              ? t("home.nextTraining", { day: nextDayName })
                              : ""}
                        </Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.planRow}>
                    <View style={styles.planIcon}>
                      <MaterialIcons
                        name="fitness-center"
                        size={18}
                        color={COLOR_CALORIES}
                      />
                    </View>
                    <Text style={styles.planTitle} numberOfLines={1}>
                      {displayPlan.title}
                    </Text>
                    <TouchableOpacity
                      style={styles.planStartBtn}
                      onPress={() => handleStartPlan(displayPlan)}
                      activeOpacity={0.8}
                    >
                      <MaterialIcons name="play-arrow" size={17} color="#fff" />
                      <Text style={styles.planStartText}>{t("home.start")}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionPrimary]}
                  onPress={() => router.push("/active-workout")}
                  activeOpacity={0.8}
                >
                  <MaterialIcons name="fitness-center" size={18} color="#fff" />
                  <Text style={styles.actionText}>{t("home.freeWorkout")}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionSecondary]}
                  onPress={() => router.push("/workout-plans")}
                  activeOpacity={0.8}
                >
                  <MaterialIcons
                    name="list-alt"
                    size={18}
                    color={COLOR_CALORIES}
                  />
                  <Text style={[styles.actionText, { color: COLOR_CALORIES }]}>
                    {t("home.withPlan")}
                  </Text>
                </TouchableOpacity>
              </View>
            </Animated.View>

            {/* ── Wasser ── */}
            <Animated.View
              entering={FadeInDown.delay(280).duration(600).springify()}
              onLayout={(e) => { waterSectionY.current = e.nativeEvent.layout.y; }}
            >
              <Text style={styles.sectionTitle}>{t("home.water")}</Text>

              <View style={styles.card}>
                <View style={styles.waterHeaderRow}>
                  {water.remainingMl > 0 ? (
                    <Text style={styles.waterRemainingText}>
                      {t("home.waterProgress", { consumed: water.consumedMl, remaining: water.remainingMl })}
                    </Text>
                  ) : (
                    <View style={styles.row}>
                      <MaterialIcons name="check-circle" size={15} color="#4caf50" />
                      <Text style={styles.successText}>{t("home.waterGoalReached")}</Text>
                    </View>
                  )}
                  {water.hasIntakeToday && (
                    <TouchableOpacity onPress={() => water.removeLastIntake()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={styles.waterUndoText}>{t("home.undo")}</Text>
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.waterChipRow}>
                  {[150, 250, 500].map((ml) => (
                    <TouchableOpacity
                      key={ml}
                      style={styles.waterChip}
                      onPress={() => handleAddWater(ml)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.waterChipText}>+{ml} ml</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.waterCustomRow}>
                  <TextInput
                    style={styles.waterCustomInput}
                    value={customWaterMl}
                    onChangeText={(v) => setCustomWaterMl(v.replace(/[^0-9]/g, "").slice(0, 4))}
                    placeholder={t("home.customAmount")}
                    placeholderTextColor="#557"
                    keyboardType="number-pad"
                    returnKeyType="done"
                    onSubmitEditing={addCustomWater}
                  />
                  <TouchableOpacity
                    style={[styles.waterCustomBtn, !customWaterMl && styles.waterCustomBtnDisabled]}
                    onPress={addCustomWater}
                    disabled={!customWaterMl}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.waterCustomBtnText}>{t("common.add")}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </Animated.View>
          </>
        )}
      </ScrollView>

      {/* FAB — KI-Kamera */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setScannerOpen(true)}
        activeOpacity={0.85}
      >
        <MaterialIcons name="camera-alt" size={24} color="#121212" />
      </TouchableOpacity>

      <TipDetailModal
        visible={tipOpen}
        tip={tipOfDay.currentTip}
        state={tipOfDay.state}
        onClose={() => setTipOpen(false)}
        onReact={tipOfDay.react}
        onToggleSaved={tipOfDay.toggleSaved}
        onCta={handleTipCta}
      />

      <CalorieBreakdownModal
        visible={breakdownOpen}
        breakdown={breakdown}
        onClose={() => setBreakdownOpen(false)}
      />

      {waterToast && (
        <Toast
          message={waterToast}
          type={waterToast.startsWith("+") ? "success" : "error"}
          duration={1800}
          onDismiss={() => setWaterToast(null)}
        />
      )}
    </View>
  );
}

// ─────────────────────────────────────────
// Styles
// ─────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: "#121212" },
  container: { padding: 24, paddingTop: 56, paddingBottom: 56 },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 24,
  },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#1e1e1e",
    borderWidth: 1,
    borderColor: "#2a2a2a",
    alignItems: "center",
    justifyContent: "center",
  },
  syncBtn: { borderColor: "#00E5FF55" },
  greeting: { fontSize: 22, fontWeight: "800", color: "#fff" },
  appName: {
    fontSize: 12,
    color: COLOR_CALORIES,
    fontWeight: "600",
    letterSpacing: 0.5,
    marginTop: 2,
  },
  syncText: {
    fontSize: 10,
    color: "#777",
    marginTop: 3,
  },
  card: {
    backgroundColor: "#1e1e1e",
    borderRadius: 20,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2a2a2a",
  },
  cardGreen: {
    borderColor: "#1a3a28",
    backgroundColor: "#0d1f14",
    padding: 14,
    marginBottom: 12,
  },
  cardLabel: {
    color: "#BBBBBB",
    fontSize: 10,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 16,
  },
  cardLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardLink: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    borderTopWidth: 1,
    borderTopColor: "#2a2a2a",
    paddingTop: 12,
    marginTop: 8,
    gap: 2,
  },
  cardLinkText: { color: COLOR_CALORIES, fontSize: 12, fontWeight: "600" },

  nutritionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
    marginBottom: 12,
  },
  nutritionInfo: { flex: 1 },
  kcalValue: { color: "#fff", fontSize: 30, fontWeight: "800", lineHeight: 34 },
  kcalUnit: { color: "#999", fontSize: 11, marginBottom: 2 },
  goalLink: { flexDirection: "row", alignItems: "center", gap: 3 },
  lutealBonusText: {
    color: "#FF9100",
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 2,
  },
  kcalDivider: { height: 1, backgroundColor: "#2a2a2a", marginVertical: 10 },
  kcalRemaining: { fontSize: 22, fontWeight: "800", lineHeight: 26 },

  legendRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  legendChip: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { color: "#999", fontSize: 10, fontWeight: "600" },

  weightBadge: {
    backgroundColor: "#0a1a1e",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLOR_CALORIES,
  },
  weightBadgeText: { color: COLOR_CALORIES, fontSize: 12, fontWeight: "700" },

  // Chart extras
  chartLegend: { flexDirection: "row", gap: 14, marginTop: 8 },
  weightEmptyText: { color: "#888", fontSize: 13, lineHeight: 19, marginTop: 4, marginBottom: 4 },
  insightBox: {
    backgroundColor: "#1a1a2e",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#2a2a4a",
    padding: 12,
    marginTop: 10,
  },
  insightText: { color: "#aaa", fontSize: 12, lineHeight: 18 },

  // Pointer tooltip
  tooltip: {
    backgroundColor: "#1e1e1e",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#2a2a2a",
    padding: 10,
    gap: 2,
  },
  tooltipWeight: { color: "#fff", fontSize: 14, fontWeight: "800" },
  tooltipTags: { color: "#aaa", fontSize: 11, fontWeight: "600" },
  tooltipDate: { color: "#888", fontSize: 10 },

  sectionTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 14,
    marginTop: 28,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#262626",
  },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  successText: { color: "#4caf50", fontSize: 13, fontWeight: "600" },

  waterHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  waterUndoText: { color: "#888", fontSize: 12, fontWeight: "600" },
  waterRemainingText: { color: "#ccc", fontSize: 13, fontWeight: "600" },
  waterChipRow: { flexDirection: "row", gap: 10 },
  waterChip: {
    flex: 1, backgroundColor: "#0d2733", borderRadius: 10, borderWidth: 1, borderColor: "#154a5f",
    paddingVertical: 10, alignItems: "center",
  },
  waterChipText: { color: "#29B6F6", fontSize: 13, fontWeight: "700" },
  waterCustomRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  waterCustomInput: {
    flex: 1, backgroundColor: "#161616", borderRadius: 10, borderWidth: 1, borderColor: "#2a2a2a",
    paddingHorizontal: 12, paddingVertical: 10, color: "#fff", fontSize: 13,
  },
  waterCustomBtn: {
    backgroundColor: "#0d2733", borderRadius: 10, borderWidth: 1, borderColor: "#154a5f",
    paddingHorizontal: 16, alignItems: "center", justifyContent: "center",
  },
  waterCustomBtnDisabled: { opacity: 0.4 },
  waterCustomBtnText: { color: "#29B6F6", fontSize: 13, fontWeight: "700" },

  planRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  planIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#0a1a1e",
    alignItems: "center",
    justifyContent: "center",
  },
  planTitle: { flex: 1, color: "#fff", fontSize: 15, fontWeight: "600" },
  planStartBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLOR_CALORIES,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  planStartText: { color: "#121212", fontSize: 13, fontWeight: "700" },

  actionRow: { flexDirection: "row", gap: 12 },
  actionBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    paddingVertical: 15,
  },
  planCardHeader: { marginBottom: 12 },
  trainingBadge: {
    alignSelf: "flex-start",
    marginTop: 6,
    marginBottom: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#1e1e1e",
    borderWidth: 1,
    borderColor: "#333",
  },
  trainingBadgeActive: { backgroundColor: "#0d2a14", borderColor: "#4caf50" },
  trainingBadgeText: { color: "#888", fontSize: 11, fontWeight: "600" },
  trainingBadgeTextActive: { color: "#4caf50" },

  fab: {
    position: "absolute",
    bottom: 32,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLOR_CALORIES,
    alignItems: "center",
    justifyContent: "center",
    elevation: 8,
    shadowColor: COLOR_CALORIES,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },

  actionPrimary: { backgroundColor: COLOR_CALORIES },
  actionSecondary: {
    backgroundColor: "#1e1e1e",
    borderWidth: 1,
    borderColor: COLOR_CALORIES,
  },
  actionText: { color: "#121212", fontSize: 14, fontWeight: "700" },

  // ── Offline-Indikator ────────────────────────────────────────────────────────
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#1a1200",
    borderWidth: 1,
    borderColor: "#3a2800",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 16,
  },
  offlineBannerText: {
    color: "#FF9100",
    fontSize: 11,
    fontWeight: "600",
  },

  // ── Ring-Legende ─────────────────────────────────────────────────────────────
  ringWithLegend: {
    alignItems: "center",
  },
  ringLegend: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 10,
    rowGap: 5,
    marginTop: 10,
    maxWidth: RING_SIZE,
  },
  ringLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  ringLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  ringLegendText: {
    color: "#888",
    fontSize: 9,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  // ── Aktivitäts-Karte ─────────────────────────────────────────────────────────
  activityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginBottom: 6,
  },
  activitySteps: {
    fontSize: 34,
    fontWeight: "800",
    color: "#fff",
    lineHeight: 38,
  },
  activitySubtitle: {
    fontSize: 11,
    color: "#999",
    marginTop: 2,
  },
  activityBadge: {
    backgroundColor: "#1a1a08",
    borderWidth: 1,
    borderColor: COLOR_STEPS,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activityBadgeText: {
    color: COLOR_STEPS,
    fontSize: 12,
    fontWeight: "700",
  },
  activityBarTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#2a2a2a",
    marginTop: 12,
    marginBottom: 16,
    overflow: "hidden",
  },
  activityBarFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLOR_STEPS,
  },
  activityExtras: {
    flexDirection: "row",
    gap: 0,
    borderTopWidth: 1,
    borderTopColor: "#2a2a2a",
    paddingTop: 12,
  },
  activityExtraItem: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  activityExtraLabel: {
    fontSize: 9,
    color: "#888",
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  activityExtraValue: {
    fontSize: 12,
    color: "#999",
    fontWeight: "600",
  },
});
