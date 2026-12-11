import type { DayCycleState, DayPeriod } from "../types/dayCycle";
import { sanitizeRoomKey } from "./tabletopCustomization";

export const MINUTES_PER_DAY = 1440;

/**
 * Referência astronômica para o período de Natal no Rio Grande do Sul (RS),
 * no Horário de Brasília (America/Sao_Paulo, UTC-3):
 * - Amanhecer (nascer do sol em ~24–25 de dezembro no RS): 05:20 BRT
 * - Anoitecer (pôr do sol em ~24–25 de dezembro no RS): 19:30 BRT
 */
export const RS_CHRISTMAS_SUNRISE_MINUTES = 5 * 60 + 20; // 05:20 BRT
export const RS_CHRISTMAS_SUNSET_MINUTES = 19 * 60 + 30; // 19:30 BRT

export const DAY_CYCLE_QUICK_REWIND_HOURS = [-7, -1] as const;
export const DAY_CYCLE_QUICK_ADVANCE_HOURS = [1, 2, 5, 7, 12, 24] as const;

export const DAY_CYCLE_DEFAULT_DAY_MINUTE = 8 * 60; // 08:00 BRT
export const DAY_CYCLE_DEFAULT_NIGHT_MINUTE = 20 * 60; // 20:00 BRT

export function getDayCycleRecordId(roomId: string): string {
  return `DAY_CYCLE_${sanitizeRoomKey(roomId)}`;
}

export function getDayCycleLocalKey(roomId: string): string {
  return `carnamal_day_cycle_${sanitizeRoomKey(roomId)}_v1`;
}

export function normalizeMinuteOfDay(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return DAY_CYCLE_DEFAULT_DAY_MINUTE;
  const rounded = Math.floor(num);
  return ((rounded % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
}

export function normalizeDayNumber(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 1) return 1;
  return Math.min(9999, Math.floor(num));
}

/**
 * Obtém o minuto atual do dia (0..1439) no Horário de Brasília (America/Sao_Paulo, UTC-3).
 */
export function getCurrentBrasiliaMinuteOfDay(date: Date = new Date()): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: "America/Sao_Paulo",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    const parts = formatter.formatToParts(date);
    const hourPart = parts.find((p) => p.type === "hour")?.value;
    const minutePart = parts.find((p) => p.type === "minute")?.value;
    const h = Number(hourPart);
    const m = Number(minutePart);
    if (
      Number.isFinite(h) &&
      Number.isFinite(m) &&
      h >= 0 &&
      h <= 23 &&
      m >= 0 &&
      m <= 59
    ) {
      return h * 60 + m;
    }
  } catch {
    // Fallback determinístico UTC-3 (Horário de Brasília padrão sem horário de verão)
  }

  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes();
  return normalizeMinuteOfDay(utcMinutes - 3 * 60);
}

/**
 * Determina se é Dia ou Noite conforme o período de Natal no Rio Grande do Sul (BRT):
 * - Dia: 05:20 até 19:29
 * - Noite: 19:30 até 05:19
 */
export function resolveDayPeriod(minuteOfDay: number): DayPeriod {
  const normalized = normalizeMinuteOfDay(minuteOfDay);
  if (
    normalized >= RS_CHRISTMAS_SUNRISE_MINUTES &&
    normalized < RS_CHRISTMAS_SUNSET_MINUTES
  ) {
    return "day";
  }
  return "night";
}

export function formatBrasiliaTime(minuteOfDay: number): string {
  const normalized = normalizeMinuteOfDay(minuteOfDay);
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function getNextPeriodTransition(minuteOfDay: number): {
  nextPeriod: DayPeriod;
  transitionMinute: number;
  remainingMinutes: number;
} {
  const current = normalizeMinuteOfDay(minuteOfDay);
  const period = resolveDayPeriod(current);

  if (period === "day") {
    return {
      nextPeriod: "night",
      transitionMinute: RS_CHRISTMAS_SUNSET_MINUTES,
      remainingMinutes: RS_CHRISTMAS_SUNSET_MINUTES - current,
    };
  }

  const remaining =
    current < RS_CHRISTMAS_SUNRISE_MINUTES
      ? RS_CHRISTMAS_SUNRISE_MINUTES - current
      : MINUTES_PER_DAY - current + RS_CHRISTMAS_SUNRISE_MINUTES;

  return {
    nextPeriod: "day",
    transitionMinute: RS_CHRISTMAS_SUNRISE_MINUTES,
    remainingMinutes: remaining,
  };
}

export function formatDurationPt(totalMinutes: number): string {
  const clamped = Math.max(0, Math.floor(totalMinutes));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${String(m).padStart(2, "0")}min`;
}

export function createDefaultDayCycleState(
  roomId: string,
  now: number = Date.now(),
  referenceDate: Date = new Date(),
): DayCycleState {
  return {
    roomId: sanitizeRoomKey(roomId),
    day: 1,
    minuteOfDay: getCurrentBrasiliaMinuteOfDay(referenceDate),
    updatedAt: now,
  };
}

export function normalizeDayCycleState(
  raw: unknown,
  roomId: string,
): DayCycleState {
  const safeRoom = sanitizeRoomKey(roomId);
  if (!raw || typeof raw !== "object") {
    return createDefaultDayCycleState(safeRoom, 0);
  }
  const obj = raw as Record<string, unknown>;
  const updatedAt = Number(obj.updatedAt);

  return {
    roomId: safeRoom,
    day: normalizeDayNumber(obj.day),
    minuteOfDay: normalizeMinuteOfDay(obj.minuteOfDay),
    updatedAt: Number.isFinite(updatedAt) && updatedAt >= 0 ? Math.floor(updatedAt) : 0,
    updatedBy:
      typeof obj.updatedBy === "string" && obj.updatedBy.trim()
        ? obj.updatedBy.trim().slice(0, 96)
        : undefined,
  };
}

export function getDayCycleTotalMinutes(
  state: Pick<DayCycleState, "day" | "minuteOfDay">,
): number {
  return (
    (normalizeDayNumber(state.day) - 1) * MINUTES_PER_DAY +
    normalizeMinuteOfDay(state.minuteOfDay)
  );
}

export function advanceDayCycleHours(
  state: DayCycleState,
  hours: number,
  now: number = Date.now(),
  updatedBy?: string,
): DayCycleState {
  const deltaMinutes = Math.round(Number(hours) * 60);
  if (!Number.isFinite(deltaMinutes) || deltaMinutes === 0) {
    return state;
  }

  const currentTotalMinutes = getDayCycleTotalMinutes(state);
  const nextTotalMinutes = Math.max(0, currentTotalMinutes + deltaMinutes);
  const nextDay = normalizeDayNumber(
    Math.floor(nextTotalMinutes / MINUTES_PER_DAY) + 1,
  );
  const nextMinute = nextTotalMinutes % MINUTES_PER_DAY;

  return {
    ...state,
    day: nextDay,
    minuteOfDay: nextMinute,
    updatedAt: now,
    updatedBy: updatedBy ?? state.updatedBy,
  };
}

export function setDayCycleTime(
  state: DayCycleState,
  hour: number,
  minute: number,
  now: number = Date.now(),
  updatedBy?: string,
): DayCycleState {
  const safeHour = Math.max(0, Math.min(23, Math.floor(Number(hour) || 0)));
  const safeMinute = Math.max(0, Math.min(59, Math.floor(Number(minute) || 0)));
  return {
    ...state,
    minuteOfDay: safeHour * 60 + safeMinute,
    updatedAt: now,
    updatedBy: updatedBy ?? state.updatedBy,
  };
}

export function setDayCycleDay(
  state: DayCycleState,
  day: number,
  now: number = Date.now(),
  updatedBy?: string,
): DayCycleState {
  return {
    ...state,
    day: normalizeDayNumber(day),
    updatedAt: now,
    updatedBy: updatedBy ?? state.updatedBy,
  };
}

export function resetDayCycleState(
  roomId: string,
  now: number = Date.now(),
  referenceDate: Date = new Date(),
  updatedBy?: string,
): DayCycleState {
  return {
    roomId: sanitizeRoomKey(roomId),
    day: 1,
    minuteOfDay: getCurrentBrasiliaMinuteOfDay(referenceDate),
    updatedAt: now,
    updatedBy,
  };
}

export function areDayCycleStatesEqual(
  a: DayCycleState,
  b: DayCycleState,
): boolean {
  return (
    a.roomId === b.roomId &&
    a.day === b.day &&
    a.minuteOfDay === b.minuteOfDay
  );
}
