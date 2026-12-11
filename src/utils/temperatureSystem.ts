import type { DayCycleState } from "../types/dayCycle";
import type {
  TemperatureConfig,
  TemperatureReading,
  ThermalCondition,
  ThermalPeriodPhase,
  ThermalTrend,
} from "../types/temperature";
import {
  MINUTES_PER_DAY,
  RS_CHRISTMAS_SUNRISE_MINUTES,
  RS_CHRISTMAS_SUNSET_MINUTES,
  getDayCycleTotalMinutes,
  normalizeDayNumber,
  normalizeMinuteOfDay,
} from "./dayCycle";

/**
 * Configuração centralizada do Sistema Dinâmico de Temperatura do Carnamal II.
 * Todos os limites térmicos, horários de pico/mínima e oscilações podem ser
 * ajustados aqui sem alterar a interface ou a sincronização do relógio.
 */
export const DEFAULT_TEMPERATURE_CONFIG: Readonly<TemperatureConfig> = {
  minTemperatureC: 11,
  maxTemperatureC: 29,
  coldestMinuteOfDay: 4 * 60 + 30, // 04:30 BRT (madrugada mais fria)
  hottestMinuteOfDay: 15 * 60, // 15:00 BRT (pico térmico da tarde)
  dailyVariationAmplitudeC: 2.0,
  dailyVariationPeriodDays: 4.7,
  coldThresholdC: 16,
  warmThresholdC: 25,
};

const CONDITION_LABELS: Record<ThermalCondition, string> = {
  cold: "Frio",
  mild: "Amena",
  warm: "Calor",
};

const PHASE_LABELS: Record<ThermalPeriodPhase, string> = {
  dawn: "Madrugada",
  morning: "Manhã",
  afternoon: "Tarde",
  evening: "Anoitecer",
  night: "Noite",
};

export function normalizeTemperatureConfig(
  overrides?: Partial<TemperatureConfig>,
): TemperatureConfig {
  const merged = {
    ...DEFAULT_TEMPERATURE_CONFIG,
    ...(overrides ?? {}),
  };

  const minTemperatureC = Number.isFinite(merged.minTemperatureC)
    ? merged.minTemperatureC
    : DEFAULT_TEMPERATURE_CONFIG.minTemperatureC;
  const rawMax = Number.isFinite(merged.maxTemperatureC)
    ? merged.maxTemperatureC
    : DEFAULT_TEMPERATURE_CONFIG.maxTemperatureC;
  const maxTemperatureC = Math.max(minTemperatureC + 1, rawMax);

  const coldestMinuteOfDay = normalizeMinuteOfDay(merged.coldestMinuteOfDay);
  let hottestMinuteOfDay = normalizeMinuteOfDay(merged.hottestMinuteOfDay);
  if (hottestMinuteOfDay === coldestMinuteOfDay) {
    hottestMinuteOfDay = normalizeMinuteOfDay(coldestMinuteOfDay + 600);
  }

  const dailyVariationAmplitudeC =
    Number.isFinite(merged.dailyVariationAmplitudeC) &&
    merged.dailyVariationAmplitudeC >= 0
      ? merged.dailyVariationAmplitudeC
      : DEFAULT_TEMPERATURE_CONFIG.dailyVariationAmplitudeC;

  const dailyVariationPeriodDays =
    Number.isFinite(merged.dailyVariationPeriodDays) &&
    merged.dailyVariationPeriodDays > 0
      ? merged.dailyVariationPeriodDays
      : DEFAULT_TEMPERATURE_CONFIG.dailyVariationPeriodDays;

  const coldThresholdC = Number.isFinite(merged.coldThresholdC)
    ? merged.coldThresholdC
    : DEFAULT_TEMPERATURE_CONFIG.coldThresholdC;
  const rawWarm = Number.isFinite(merged.warmThresholdC)
    ? merged.warmThresholdC
    : DEFAULT_TEMPERATURE_CONFIG.warmThresholdC;
  const warmThresholdC = Math.max(coldThresholdC + 1, rawWarm);

  return {
    minTemperatureC,
    maxTemperatureC,
    coldestMinuteOfDay,
    hottestMinuteOfDay,
    dailyVariationAmplitudeC,
    dailyVariationPeriodDays,
    coldThresholdC,
    warmThresholdC,
  };
}

/**
 * Classifica o horário interno do relógio (0..1439) na fase térmica do dia,
 * respeitando o amanhecer (05:20) e o anoitecer (19:30) do ciclo oficial.
 */
export function resolveThermalPhase(minuteOfDay: number): ThermalPeriodPhase {
  const m = normalizeMinuteOfDay(minuteOfDay);
  if (m < RS_CHRISTMAS_SUNRISE_MINUTES) return "dawn";
  if (m < 12 * 60) return "morning";
  if (m < 18 * 60) return "afternoon";
  if (m < RS_CHRISTMAS_SUNSET_MINUTES + 90) return "evening"; // 18:00–20:59
  return "night";
}

export function resolveThermalCondition(
  celsius: number,
  config: TemperatureConfig = DEFAULT_TEMPERATURE_CONFIG,
): ThermalCondition {
  const rounded = Math.round(celsius);
  if (rounded <= config.coldThresholdC) return "cold";
  if (rounded >= config.warmThresholdC) return "warm";
  return "mild";
}

export function formatTemperatureCelsius(celsius: number): string {
  const safe = Number.isFinite(celsius) ? Math.round(celsius) : 0;
  // Evita "-0°C"
  const normalized = safe === 0 ? 0 : safe;
  return `${normalized}°C`;
}

/**
 * Avalia o fator diurno contínuo [0..1] entre o ponto mais frio e o ponto mais quente
 * utilizando interpolação cossenoidal assimétrica (derivada nula nos extremos,
 * transição C¹ suave em todo o ciclo de 24h incluindo a virada da meia-noite).
 */
function evaluateDiurnalWave(
  minuteOfDay: number,
  coldestMinute: number,
  hottestMinute: number,
): number {
  const warmingDuration =
    (hottestMinute - coldestMinute + MINUTES_PER_DAY) % MINUTES_PER_DAY || 1;
  const coolingDuration = MINUTES_PER_DAY - warmingDuration || 1;
  const elapsedFromColdest =
    (minuteOfDay - coldestMinute + MINUTES_PER_DAY) % MINUTES_PER_DAY;

  if (elapsedFromColdest <= warmingDuration) {
    const progress = elapsedFromColdest / warmingDuration;
    return 0.5 * (1 - Math.cos(Math.PI * progress));
  }

  const coolingProgress =
    (elapsedFromColdest - warmingDuration) / coolingDuration;
  return 0.5 * (1 + Math.cos(Math.PI * coolingProgress));
}

/**
 * Avalia a temperatura contínua exata (sem arredondar) para um (day, minuteOfDay)
 * usando exclusivamente o relógio interno do jogo.
 */
function evaluateContinuousTemperatureC(
  totalMinutes: number,
  minuteOfDay: number,
  config: TemperatureConfig,
): number {
  const diurnalFactor = evaluateDiurnalWave(
    minuteOfDay,
    config.coldestMinuteOfDay,
    config.hottestMinuteOfDay,
  );
  const baseTemp =
    config.minTemperatureC +
    (config.maxTemperatureC - config.minTemperatureC) * diurnalFactor;

  if (config.dailyVariationAmplitudeC <= 0) {
    return baseTemp;
  }

  // Onda sinótica suave em função do tempo contínuo da campanha (sem saltos na virada do dia)
  const elapsedDays = totalMinutes / MINUTES_PER_DAY;
  const synopticAngle =
    (2 * Math.PI * elapsedDays) / config.dailyVariationPeriodDays + 0.65;
  const synopticOffset =
    Math.sin(synopticAngle) * config.dailyVariationAmplitudeC;

  return baseTemp + synopticOffset;
}

/**
 * Calcula a leitura térmica completa a partir do estado do relógio interno do jogo.
 * Função pura e determinística: todos os jogadores conectados ao mesmo `DayCycleState`
 * obtêm exatamente a mesma temperatura, que permanece estável se o relógio não avançar.
 */
export function calculateAmbientTemperature(
  clock: Pick<DayCycleState, "day" | "minuteOfDay">,
  overrides?: Partial<TemperatureConfig>,
): TemperatureReading {
  const config = overrides
    ? normalizeTemperatureConfig(overrides)
    : DEFAULT_TEMPERATURE_CONFIG;

  const day = normalizeDayNumber(clock.day);
  const minuteOfDay = normalizeMinuteOfDay(clock.minuteOfDay);
  const totalMinutes = getDayCycleTotalMinutes({ day, minuteOfDay });

  const exactTemp = evaluateContinuousTemperatureC(
    totalMinutes,
    minuteOfDay,
    config,
  );

  // Tendência imediata comparando ±15 minutos na mesma curva contínua
  const sampleDelta = 15;
  const prevTotal = Math.max(0, totalMinutes - sampleDelta);
  const prevMinute = prevTotal % MINUTES_PER_DAY;
  const nextTotal = totalMinutes + sampleDelta;
  const nextMinute = nextTotal % MINUTES_PER_DAY;

  const prevTemp = evaluateContinuousTemperatureC(prevTotal, prevMinute, config);
  const nextTemp = evaluateContinuousTemperatureC(nextTotal, nextMinute, config);
  const slope = nextTemp - prevTemp;

  let trend: ThermalTrend = "steady";
  if (slope > 0.08) trend = "rising";
  else if (slope < -0.08) trend = "falling";

  const celsius = Math.round(exactTemp * 10) / 10;
  const displayCelsius = Math.round(exactTemp) === 0 ? 0 : Math.round(exactTemp);
  const condition = resolveThermalCondition(displayCelsius, config);
  const phase = resolveThermalPhase(minuteOfDay);

  return {
    celsius,
    displayCelsius,
    formatted: formatTemperatureCelsius(displayCelsius),
    condition,
    conditionLabel: CONDITION_LABELS[condition],
    phase,
    phaseLabel: PHASE_LABELS[phase],
    trend,
    day,
    minuteOfDay,
  };
}

/**
 * Amostra a curva térmica completa ao longo das 24 horas de um dia específico
 * (útil para testes e diagnósticos da progressão térmica).
 */
export function sampleDailyTemperatureCurve(
  day: number,
  stepMinutes: number = 60,
  overrides?: Partial<TemperatureConfig>,
): TemperatureReading[] {
  const safeDay = normalizeDayNumber(day);
  const safeStep = Math.max(1, Math.min(240, Math.floor(stepMinutes)));
  const samples: TemperatureReading[] = [];

  for (let minute = 0; minute < MINUTES_PER_DAY; minute += safeStep) {
    samples.push(
      calculateAmbientTemperature(
        { day: safeDay, minuteOfDay: minute },
        overrides,
      ),
    );
  }

  return samples;
}
