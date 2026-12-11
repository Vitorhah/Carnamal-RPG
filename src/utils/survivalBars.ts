import type {
  PendingDailySurvivalCheck,
  SurvivalBarKind,
  SurvivalBarMetric,
  SurvivalBarsState,
  SurvivalConditionsState,
  SurvivalDecayTracking,
  SurvivalKindRuleReference,
  SurvivalStageLevel,
  SurvivalStageRule,
} from "../types/survivalBars";
import type { StatusEffect } from "./statusEffects";
import { MINUTES_PER_DAY } from "./dayCycle";

export const DEFAULT_SURVIVAL_BAR_MAX = 6;
export const MIN_SURVIVAL_BAR_MAX = 3;
export const MAX_SURVIVAL_BAR_MAX = 12;

/**
 * Taxas oficiais de decaimento automático sincronizadas ao Sistema de Dias:
 * - Fome: -1 quadrado a cada 4 horas (240 min)
 * - Sede: -1 quadrado a cada 2 horas (120 min)
 * - Rolagem diária obrigatória: todo dia às 06:00+ caso Fome ou Sede não estejam cheias.
 */
export const HUNGER_DECAY_INTERVAL_HOURS = 4;
export const HUNGER_DECAY_INTERVAL_MINUTES = HUNGER_DECAY_INTERVAL_HOURS * 60;
export const THIRST_DECAY_INTERVAL_HOURS = 2;
export const THIRST_DECAY_INTERVAL_MINUTES = THIRST_DECAY_INTERVAL_HOURS * 60;
export const DAILY_SURVIVAL_CHECK_HOUR = 6;
export const DAILY_SURVIVAL_CHECK_MINUTE = DAILY_SURVIVAL_CHECK_HOUR * 60; // 06:00 BRT

export const SURVIVAL_HUNGER_STATUS_ID = "survival_hunger_stage";
export const SURVIVAL_THIRST_STATUS_ID = "survival_thirst_stage";

/**
 * Regras oficiais de Fome e Sede (documento oficial da campanha Carnamal).
 */
export const SURVIVAL_RULES_REFERENCE: Record<
  SurvivalBarKind,
  SurvivalKindRuleReference
> = {
  hunger: {
    kind: "hunger",
    name: "Fome",
    attribute: "SAN",
    stages: [
      {
        level: 1,
        label: "Fome I",
        severity: "Prejudicial",
        difficulty: 10,
        penalty: "-10 da sanidade mental máxima",
        smMaxDelta: -10,
      },
      {
        level: 2,
        label: "Fome 2",
        severity: "Perigosa",
        difficulty: 13,
        penalty: "-10 de sanidade máxima e -15 de SM",
        smMaxDelta: -10,
        smCurrentDelta: -15,
      },
      {
        level: 3,
        label: "Fome 3",
        severity: "Fatal",
        difficulty: 16,
        penalty: "-10 de sanidade máxima e -20 de SM",
        smMaxDelta: -10,
        smCurrentDelta: -20,
      },
    ],
  },
  thirst: {
    kind: "thirst",
    name: "Sede",
    attribute: "VIT",
    stages: [
      {
        level: 1,
        label: "Sede I",
        severity: "Prejudicial",
        difficulty: 8,
        penalty: "-10 da vida máxima",
        hpMaxDelta: -10,
      },
      {
        level: 2,
        label: "Sede 2",
        severity: "Perigosa",
        difficulty: 11,
        penalty: "-10 de vida máxima e -1 ação a cada 10 min",
        hpMaxDelta: -10,
        actionPenaltyNote: "-1 ação a cada 10 min",
      },
      {
        level: 3,
        label: "Sede 3",
        severity: "Fatal",
        difficulty: 14,
        penalty: "-10 de vida máxima e -15 de HP",
        hpMaxDelta: -10,
        hpCurrentDelta: -15,
      },
    ],
  },
};

export function getSurvivalStageRule(
  kind: SurvivalBarKind,
  level: 1 | 2 | 3,
): SurvivalStageRule {
  const ref = SURVIVAL_RULES_REFERENCE[kind];
  return ref.stages[level - 1] ?? ref.stages[0];
}

export function getSurvivalTestFormula(kind: SurvivalBarKind): string {
  return `2d6+${SURVIVAL_RULES_REFERENCE[kind].attribute}`;
}

/**
 * Retorna qual "dia de verificação" (06:00+) já foi alcançado para um (day, minuteOfDay):
 * - A partir das 06:00 do Dia N -> retorna N.
 * - Antes das 06:00 do Dia N -> retorna N - 1 (ou 0 no Dia 1 antes das 06:00).
 */
export function getSurvivalCheckDayForCycle(
  day: number,
  minuteOfDay: number,
): number {
  const safeDay = Number.isFinite(day) && day >= 1 ? Math.floor(day) : 1;
  const safeMin =
    Number.isFinite(minuteOfDay) && minuteOfDay >= 0
      ? Math.floor(minuteOfDay) % MINUTES_PER_DAY
      : 0;
  return safeMin >= DAILY_SURVIVAL_CHECK_MINUTE
    ? safeDay
    : Math.max(0, safeDay - 1);
}

export function getSurvivalCheckDayFromTotalMinutes(
  totalMinutes: number,
): number {
  const safeTotal =
    Number.isFinite(totalMinutes) && totalMinutes >= 0
      ? Math.floor(totalMinutes)
      : 0;
  const day = Math.floor(safeTotal / MINUTES_PER_DAY) + 1;
  const minuteOfDay = safeTotal % MINUTES_PER_DAY;
  return getSurvivalCheckDayForCycle(day, minuteOfDay);
}

export function createDefaultSurvivalDecayTracking(): SurvivalDecayTracking {
  return {
    lastDayTotalMinutes: null,
    hungerElapsedMinutes: 0,
    thirstElapsedMinutes: 0,
    lastCheckedDay: null,
  };
}

export function createDefaultSurvivalConditions(): SurvivalConditionsState {
  return {
    hungerStage: 0,
    thirstStage: 0,
    appliedHpMaxPenalty: 0,
    appliedSmMaxPenalty: 0,
  };
}

export function createDefaultSurvivalBarsState(): SurvivalBarsState {
  return {
    hunger: {
      current: DEFAULT_SURVIVAL_BAR_MAX,
      max: DEFAULT_SURVIVAL_BAR_MAX,
    },
    thirst: {
      current: DEFAULT_SURVIVAL_BAR_MAX,
      max: DEFAULT_SURVIVAL_BAR_MAX,
    },
    tracking: createDefaultSurvivalDecayTracking(),
    conditions: createDefaultSurvivalConditions(),
    pendingCheck: null,
  };
}

export function normalizeSurvivalBarMetric(raw: unknown): SurvivalBarMetric {
  if (!raw || typeof raw !== "object") {
    return {
      current: DEFAULT_SURVIVAL_BAR_MAX,
      max: DEFAULT_SURVIVAL_BAR_MAX,
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawMax = Number(obj.max);
  const max = Number.isFinite(rawMax)
    ? Math.max(
        MIN_SURVIVAL_BAR_MAX,
        Math.min(MAX_SURVIVAL_BAR_MAX, Math.round(rawMax)),
      )
    : DEFAULT_SURVIVAL_BAR_MAX;

  const rawCurrent = Number(obj.current);
  const current = Number.isFinite(rawCurrent)
    ? Math.max(0, Math.min(max, Math.round(rawCurrent)))
    : max;

  return { current, max };
}

function normalizeStageLevel(raw: unknown): SurvivalStageLevel {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (num >= 3) return 3;
  return Math.floor(num) as SurvivalStageLevel;
}

export function normalizeSurvivalDecayTracking(
  raw: unknown,
): SurvivalDecayTracking {
  if (!raw || typeof raw !== "object") {
    return createDefaultSurvivalDecayTracking();
  }
  const obj = raw as Record<string, unknown>;
  const rawLast = obj.lastDayTotalMinutes;
  const parsedLast =
    rawLast === null || rawLast === undefined ? NaN : Number(rawLast);
  const lastDayTotalMinutes =
    Number.isFinite(parsedLast) && parsedLast >= 0
      ? Math.floor(parsedLast)
      : null;

  const rawHunger = Number(obj.hungerElapsedMinutes);
  const hungerElapsedMinutes =
    Number.isFinite(rawHunger) && rawHunger >= 0
      ? Math.floor(rawHunger) % HUNGER_DECAY_INTERVAL_MINUTES
      : 0;

  const rawThirst = Number(obj.thirstElapsedMinutes);
  const thirstElapsedMinutes =
    Number.isFinite(rawThirst) && rawThirst >= 0
      ? Math.floor(rawThirst) % THIRST_DECAY_INTERVAL_MINUTES
      : 0;

  const rawChecked = obj.lastCheckedDay;
  const parsedChecked =
    rawChecked === null || rawChecked === undefined ? NaN : Number(rawChecked);
  const lastCheckedDay =
    Number.isFinite(parsedChecked) && parsedChecked >= 0
      ? Math.floor(parsedChecked)
      : null;

  return {
    lastDayTotalMinutes,
    hungerElapsedMinutes,
    thirstElapsedMinutes,
    lastCheckedDay,
  };
}

export function normalizeSurvivalConditions(
  raw: unknown,
): SurvivalConditionsState {
  if (!raw || typeof raw !== "object") {
    return createDefaultSurvivalConditions();
  }
  const obj = raw as Record<string, unknown>;
  const hungerStage = normalizeStageLevel(obj.hungerStage);
  const thirstStage = normalizeStageLevel(obj.thirstStage);
  const rawHpPen = Number(obj.appliedHpMaxPenalty);
  const rawSmPen = Number(obj.appliedSmMaxPenalty);

  return {
    hungerStage,
    thirstStage,
    appliedHpMaxPenalty:
      thirstStage > 0 && Number.isFinite(rawHpPen) && rawHpPen > 0
        ? Math.min(300, Math.floor(rawHpPen))
        : 0,
    appliedSmMaxPenalty:
      hungerStage > 0 && Number.isFinite(rawSmPen) && rawSmPen > 0
        ? Math.min(300, Math.floor(rawSmPen))
        : 0,
  };
}

export function normalizePendingDailySurvivalCheck(
  raw: unknown,
): PendingDailySurvivalCheck | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const kind: SurvivalBarKind =
    obj.kind === "hunger" || obj.kind === "thirst" ? obj.kind : "thirst";
  const rawDay = Number(obj.day);
  if (!Number.isFinite(rawDay) || rawDay < 1) return null;
  const rawStage = Number(obj.targetStage);
  const targetStage: 1 | 2 | 3 =
    rawStage >= 3 ? 3 : rawStage === 2 ? 2 : 1;
  const rule = getSurvivalStageRule(kind, targetStage);
  const rawCreated = Number(obj.createdAt);

  return {
    day: Math.floor(rawDay),
    kind,
    tied: Boolean(obj.tied),
    targetStage,
    attribute: SURVIVAL_RULES_REFERENCE[kind].attribute,
    difficulty: rule.difficulty,
    createdAt:
      Number.isFinite(rawCreated) && rawCreated > 0
        ? Math.floor(rawCreated)
        : 0,
  };
}

export function normalizeSurvivalBarsState(raw: unknown): SurvivalBarsState {
  if (!raw || typeof raw !== "object") {
    return createDefaultSurvivalBarsState();
  }
  const obj = raw as Record<string, unknown>;
  return {
    hunger: normalizeSurvivalBarMetric(obj.hunger),
    thirst: normalizeSurvivalBarMetric(obj.thirst),
    tracking: normalizeSurvivalDecayTracking(obj.tracking),
    conditions: normalizeSurvivalConditions(obj.conditions),
    pendingCheck: normalizePendingDailySurvivalCheck(obj.pendingCheck),
  };
}

export function setSurvivalBarValue(
  state: SurvivalBarsState,
  kind: SurvivalBarKind,
  targetCurrent: number,
): SurvivalBarsState {
  const safe = normalizeSurvivalBarsState(state);
  const metric = safe[kind];
  const clamped = Number.isFinite(targetCurrent)
    ? Math.max(0, Math.min(metric.max, Math.round(targetCurrent)))
    : metric.current;

  if (clamped === metric.current) return safe;

  return {
    ...safe,
    [kind]: {
      ...metric,
      current: clamped,
    },
  };
}

export function adjustSurvivalBarValue(
  state: SurvivalBarsState,
  kind: SurvivalBarKind,
  delta: number,
): SurvivalBarsState {
  const safe = normalizeSurvivalBarsState(state);
  const step = Number.isFinite(delta) ? Math.trunc(delta) : 0;
  return setSurvivalBarValue(safe, kind, safe[kind].current + step);
}

/**
 * Interação direta nos quadrados (estilo relógios/timers):
 * - Clicar em um quadrado vazio ou menor que o preenchimento atual define o nível para aquele índice (1..max).
 * - Clicar exatamente no último quadrado preenchido reduz em 1, permitindo zerar a barra facilmente.
 */
export function toggleSurvivalBarSquare(
  state: SurvivalBarsState,
  kind: SurvivalBarKind,
  squareIndexZeroBased: number,
): SurvivalBarsState {
  const safe = normalizeSurvivalBarsState(state);
  const metric = safe[kind];
  if (
    !Number.isInteger(squareIndexZeroBased) ||
    squareIndexZeroBased < 0 ||
    squareIndexZeroBased >= metric.max
  ) {
    return safe;
  }
  const targetLevel = squareIndexZeroBased + 1;
  const nextCurrent =
    metric.current === targetLevel ? targetLevel - 1 : targetLevel;

  return setSurvivalBarValue(safe, kind, nextCurrent);
}

/**
 * Determina o teste diário (06:00+) conforme a regra oficial:
 * - Se ambas as barras estiverem cheias -> não precisa rolar (null).
 * - Caso contrário, o teste é definido pela barra menor (Fome -> SAN, Sede -> VIT).
 * - Em caso de empate entre barras não cheias, marca tied=true com Sede como padrão selecionável.
 */
export function determineDailySurvivalTestRequirement(
  state: SurvivalBarsState,
  day: number,
  now: number = Date.now(),
): PendingDailySurvivalCheck | null {
  const safe = normalizeSurvivalBarsState(state);
  const hungerFull = safe.hunger.current >= safe.hunger.max;
  const thirstFull = safe.thirst.current >= safe.thirst.max;

  if (hungerFull && thirstFull) {
    return null;
  }

  const hungerRatio =
    safe.hunger.max > 0 ? safe.hunger.current / safe.hunger.max : 1;
  const thirstRatio =
    safe.thirst.max > 0 ? safe.thirst.current / safe.thirst.max : 1;

  let kind: SurvivalBarKind;
  let tied = false;

  if (hungerRatio < thirstRatio) {
    kind = "hunger";
  } else if (thirstRatio < hungerRatio) {
    kind = "thirst";
  } else {
    // Ambas com a mesma proporção e abaixo do máximo
    kind = "thirst";
    tied = true;
  }

  const conditions = safe.conditions ?? createDefaultSurvivalConditions();
  const currentStage =
    kind === "hunger" ? conditions.hungerStage : conditions.thirstStage;
  const targetStage = Math.min(3, currentStage + 1) as 1 | 2 | 3;
  const rule = getSurvivalStageRule(kind, targetStage);

  return {
    day: Math.max(1, Math.floor(day)),
    kind,
    tied,
    targetStage,
    attribute: SURVIVAL_RULES_REFERENCE[kind].attribute,
    difficulty: rule.difficulty,
    createdAt: now,
  };
}

export function switchPendingCheckKind(
  pending: PendingDailySurvivalCheck,
  conditions: SurvivalConditionsState | undefined,
  nextKind: SurvivalBarKind,
): PendingDailySurvivalCheck {
  if (!pending.tied || pending.kind === nextKind) return pending;
  const safeCond = conditions ?? createDefaultSurvivalConditions();
  const currentStage =
    nextKind === "hunger" ? safeCond.hungerStage : safeCond.thirstStage;
  const targetStage = Math.min(3, currentStage + 1) as 1 | 2 | 3;
  const rule = getSurvivalStageRule(nextKind, targetStage);
  return {
    ...pending,
    kind: nextKind,
    targetStage,
    attribute: SURVIVAL_RULES_REFERENCE[nextKind].attribute,
    difficulty: rule.difficulty,
  };
}

export interface SurvivalDecayApplicationResult {
  next: SurvivalBarsState;
  hungerLost: number;
  thirstLost: number;
  triggeredDailyCheck: PendingDailySurvivalCheck | null;
  changed: boolean;
}

/**
 * Aplica a passagem de tempo do Sistema de Dias às barras de Fome (-1 / 4h) e Sede (-1 / 2h)
 * e dispara a rolagem diária obrigatória sempre que o relógio cruzar 06:00+ de um novo dia.
 * - Na primeira ancoragem (lastDayTotalMinutes === null), apenas fixa o marco temporal sem drenar barras nem abrir teste retroativo.
 * - Ao avançar o tempo (delta > 0), acumula minutos residuais, aplica o decaimento e verifica se um novo ciclo 06:00+ foi cruzado.
 * - Ao retroceder ou resetar dias (delta < 0), reancora sem drenar barras e limpa testes de dias futuros.
 */
export function applyDayCycleElapsedToSurvivalBars(
  state: SurvivalBarsState,
  nextDayTotalMinutes: number,
  now: number = Date.now(),
): SurvivalDecayApplicationResult {
  const safe = normalizeSurvivalBarsState(state);
  if (!Number.isFinite(nextDayTotalMinutes) || nextDayTotalMinutes < 0) {
    return {
      next: safe,
      hungerLost: 0,
      thirstLost: 0,
      triggeredDailyCheck: null,
      changed: false,
    };
  }

  const nextTotal = Math.floor(nextDayTotalMinutes);
  const currentCheckDay = getSurvivalCheckDayFromTotalMinutes(nextTotal);
  const tracking = safe.tracking ?? createDefaultSurvivalDecayTracking();
  const conditions = safe.conditions ?? createDefaultSurvivalConditions();

  // Primeira ancoragem: não drena barras nem dispara teste retroativamente ao entrar na mesa
  if (tracking.lastDayTotalMinutes === null) {
    return {
      next: {
        ...safe,
        tracking: {
          lastDayTotalMinutes: nextTotal,
          hungerElapsedMinutes: 0,
          thirstElapsedMinutes: 0,
          lastCheckedDay: currentCheckDay,
        },
        conditions,
      },
      hungerLost: 0,
      thirstLost: 0,
      triggeredDailyCheck: null,
      changed: true,
    };
  }

  const prevCheckDay =
    tracking.lastCheckedDay !== null
      ? tracking.lastCheckedDay
      : getSurvivalCheckDayFromTotalMinutes(tracking.lastDayTotalMinutes);

  const deltaMinutes = nextTotal - tracking.lastDayTotalMinutes;
  if (deltaMinutes === 0) {
    // Se já existia lastDayTotalMinutes mas lastCheckedDay era null (migração), fixa silenciosamente
    if (tracking.lastCheckedDay === null) {
      return {
        next: {
          ...safe,
          tracking: {
            ...tracking,
            lastCheckedDay: currentCheckDay,
          },
          conditions,
        },
        hungerLost: 0,
        thirstLost: 0,
        triggeredDailyCheck: null,
        changed: true,
      };
    }
    return {
      next: safe,
      hungerLost: 0,
      thirstLost: 0,
      triggeredDailyCheck: null,
      changed: false,
    };
  }

  // Retrocesso ou reset de dias: reancora e recua acumuladores parciais até no mínimo 0
  if (deltaMinutes < 0) {
    const nextHungerElapsed = Math.max(
      0,
      tracking.hungerElapsedMinutes + deltaMinutes,
    );
    const nextThirstElapsed = Math.max(
      0,
      tracking.thirstElapsedMinutes + deltaMinutes,
    );
    const nextPending =
      safe.pendingCheck && safe.pendingCheck.day > currentCheckDay
        ? null
        : safe.pendingCheck ?? null;

    return {
      next: {
        ...safe,
        tracking: {
          lastDayTotalMinutes: nextTotal,
          hungerElapsedMinutes: nextHungerElapsed,
          thirstElapsedMinutes: nextThirstElapsed,
          lastCheckedDay: currentCheckDay,
        },
        conditions,
        pendingCheck: nextPending,
      },
      hungerLost: 0,
      thirstLost: 0,
      triggeredDailyCheck: null,
      changed: true,
    };
  }

  // Avanço de tempo: acumula minutos e aplica ticks completos de Fome (4h) e Sede (2h)
  const totalHungerMinutes = tracking.hungerElapsedMinutes + deltaMinutes;
  const hungerTicks = Math.floor(
    totalHungerMinutes / HUNGER_DECAY_INTERVAL_MINUTES,
  );
  const nextHungerElapsed = totalHungerMinutes % HUNGER_DECAY_INTERVAL_MINUTES;
  const nextHungerCurrent = Math.max(0, safe.hunger.current - hungerTicks);
  const hungerLost = safe.hunger.current - nextHungerCurrent;

  const totalThirstMinutes = tracking.thirstElapsedMinutes + deltaMinutes;
  const thirstTicks = Math.floor(
    totalThirstMinutes / THIRST_DECAY_INTERVAL_MINUTES,
  );
  const nextThirstElapsed = totalThirstMinutes % THIRST_DECAY_INTERVAL_MINUTES;
  const nextThirstCurrent = Math.max(0, safe.thirst.current - thirstTicks);
  const thirstLost = safe.thirst.current - nextThirstCurrent;

  const afterDecayState: SurvivalBarsState = {
    hunger: {
      ...safe.hunger,
      current: nextHungerCurrent,
    },
    thirst: {
      ...safe.thirst,
      current: nextThirstCurrent,
    },
    tracking: {
      lastDayTotalMinutes: nextTotal,
      hungerElapsedMinutes: nextHungerElapsed,
      thirstElapsedMinutes: nextThirstElapsed,
      lastCheckedDay: currentCheckDay,
    },
    conditions,
    pendingCheck: safe.pendingCheck ?? null,
  };

  let triggeredDailyCheck: PendingDailySurvivalCheck | null = null;
  if (currentCheckDay > prevCheckDay) {
    const req = determineDailySurvivalTestRequirement(
      afterDecayState,
      currentCheckDay,
      now,
    );
    triggeredDailyCheck = req;
    if (req) {
      afterDecayState.pendingCheck = req;
    }
  }

  return {
    next: afterDecayState,
    hungerLost,
    thirstLost,
    triggeredDailyCheck,
    changed: true,
  };
}

/**
 * Sincroniza os Post-its nativos do HUD com os estágios ativos de Fome e Sede.
 */
export function syncSurvivalStatusEffects(
  statusEffects: ReadonlyArray<StatusEffect> | undefined | null,
  conditions: SurvivalConditionsState,
): StatusEffect[] {
  const base = Array.isArray(statusEffects)
    ? statusEffects.filter(
        (eff) =>
          eff &&
          eff.id !== SURVIVAL_HUNGER_STATUS_ID &&
          eff.id !== SURVIVAL_THIRST_STATUS_ID,
      )
    : [];

  const next = [...base];

  if (conditions.thirstStage > 0) {
    const rule = getSurvivalStageRule(
      "thirst",
      conditions.thirstStage as 1 | 2 | 3,
    );
    next.push({
      id: SURVIVAL_THIRST_STATUS_ID,
      label: `${rule.label} (${rule.severity})`,
      color: conditions.thirstStage === 3 ? "crimson" : "sky",
      note: rule.penalty,
    });
  }

  if (conditions.hungerStage > 0) {
    const rule = getSurvivalStageRule(
      "hunger",
      conditions.hungerStage as 1 | 2 | 3,
    );
    next.push({
      id: SURVIVAL_HUNGER_STATUS_ID,
      label: `${rule.label} (${rule.severity})`,
      color: conditions.hungerStage === 3 ? "crimson" : "orange",
      note: rule.penalty,
    });
  }

  return next;
}

export interface SurvivalAutoAppliedOtherEffect {
  kind: SurvivalBarKind;
  targetStage: 1 | 2 | 3;
  rule: SurvivalStageRule;
  summary: string;
}

export function getAutomaticOtherSurvivalEffect(
  pending: PendingDailySurvivalCheck | null | undefined,
  conditions: SurvivalConditionsState | undefined,
): SurvivalAutoAppliedOtherEffect | null {
  if (!pending || !pending.tied) return null;
  const safeCond = conditions ?? createDefaultSurvivalConditions();
  const otherKind: SurvivalBarKind =
    pending.kind === "thirst" ? "hunger" : "thirst";
  const currentStage =
    otherKind === "hunger" ? safeCond.hungerStage : safeCond.thirstStage;
  const targetStage = Math.min(3, currentStage + 1) as 1 | 2 | 3;
  const rule = getSurvivalStageRule(otherKind, targetStage);

  return {
    kind: otherKind,
    targetStage,
    rule,
    summary: `${rule.label} (${rule.severity}): ${rule.penalty}`,
  };
}

function applySurvivalStagePenalty(params: {
  kind: SurvivalBarKind;
  targetStage: 1 | 2 | 3;
  hp: { current: number; max: number };
  sm: { current: number; max: number };
  conditions: SurvivalConditionsState;
}): {
  hp: { current: number; max: number };
  sm: { current: number; max: number };
  conditions: SurvivalConditionsState;
  rule: SurvivalStageRule;
  summary: string;
} {
  const rule = getSurvivalStageRule(params.kind, params.targetStage);
  const summary = `${rule.label} (${rule.severity}): ${rule.penalty}`;

  if (params.kind === "thirst") {
    const hpMaxReduction = Math.abs(rule.hpMaxDelta ?? 0);
    const nextHpMax = Math.max(1, params.hp.max - hpMaxReduction);
    const actualHpMaxDelta = params.hp.max - nextHpMax;
    const hpCurrentDamage = Math.abs(rule.hpCurrentDelta ?? 0);
    const nextHpCurrent = Math.max(
      0,
      Math.min(params.hp.current, nextHpMax) - hpCurrentDamage,
    );

    return {
      hp: { current: nextHpCurrent, max: nextHpMax },
      sm: params.sm,
      conditions: {
        ...params.conditions,
        thirstStage: params.targetStage,
        appliedHpMaxPenalty:
          params.conditions.appliedHpMaxPenalty + actualHpMaxDelta,
      },
      rule,
      summary,
    };
  }

  const smMaxReduction = Math.abs(rule.smMaxDelta ?? 0);
  const nextSmMax = Math.max(1, params.sm.max - smMaxReduction);
  const actualSmMaxDelta = params.sm.max - nextSmMax;
  const smCurrentDamage = Math.abs(rule.smCurrentDelta ?? 0);
  const nextSmCurrent = Math.max(
    0,
    Math.min(params.sm.current, nextSmMax) - smCurrentDamage,
  );

  return {
    hp: params.hp,
    sm: { current: nextSmCurrent, max: nextSmMax },
    conditions: {
      ...params.conditions,
      hungerStage: params.targetStage,
      appliedSmMaxPenalty:
        params.conditions.appliedSmMaxPenalty + actualSmMaxDelta,
    },
    rule,
    summary,
  };
}

export interface SurvivalDailyRollResolution {
  success: boolean;
  kind: SurvivalBarKind;
  targetStage: 1 | 2 | 3;
  rule: SurvivalStageRule;
  attribute: "SAN" | "VIT";
  rollTotal: number;
  difficulty: number;
  nextSurvival: SurvivalBarsState;
  nextHp: { current: number; max: number };
  nextSm: { current: number; max: number };
  nextStatusEffects: StatusEffect[];
  penaltySummary: string | null;
  autoAppliedOther: SurvivalAutoAppliedOtherEffect | null;
}

/**
 * Resolve o resultado numérico da rolagem diária (2d6+VIT ou 2d6+SAN) contra a Tabela de Dificuldade oficial:
 * - Sucesso (rollTotal >= difficulty): resiste ao estágio testado sem sofrer a penalidade dele.
 * - Falha (rollTotal < difficulty): avança para o estágio testado e aplica exatamente a consequência oficial em HP/SM + Post-it no HUD.
 * - Em empate (escolha do teste de resistência): o efeito da barra não escolhida é aplicado automaticamente.
 */
export function resolveDailySurvivalCheckRoll(params: {
  survival: SurvivalBarsState;
  hp: { current: number; max: number };
  sm: { current: number; max: number };
  statusEffects: ReadonlyArray<StatusEffect> | undefined | null;
  rollTotal: number;
  chosenKind?: SurvivalBarKind;
}): SurvivalDailyRollResolution | null {
  const safe = normalizeSurvivalBarsState(params.survival);
  const rawPending = safe.pendingCheck;
  if (!rawPending) return null;

  const baseConditions = safe.conditions ?? createDefaultSurvivalConditions();
  const activePending =
    params.chosenKind && rawPending.tied
      ? switchPendingCheckKind(rawPending, baseConditions, params.chosenKind)
      : rawPending;

  const rule = getSurvivalStageRule(
    activePending.kind,
    activePending.targetStage,
  );
  const rollTotal = Number.isFinite(params.rollTotal)
    ? Math.round(params.rollTotal)
    : 0;
  const success = rollTotal >= rule.difficulty;

  const prevHpMax = Math.max(1, Math.round(Number(params.hp?.max) || 1));
  const prevHpCurrent = Math.max(0, Math.round(Number(params.hp?.current) || 0));
  const prevSmMax = Math.max(1, Math.round(Number(params.sm?.max) || 1));
  const prevSmCurrent = Math.max(0, Math.round(Number(params.sm?.current) || 0));

  let nextHp = { current: prevHpCurrent, max: prevHpMax };
  let nextSm = { current: prevSmCurrent, max: prevSmMax };
  let nextConditions: SurvivalConditionsState = { ...baseConditions };
  let penaltySummary: string | null = null;
  let autoAppliedOther: SurvivalAutoAppliedOtherEffect | null = null;

  if (!success) {
    const applied = applySurvivalStagePenalty({
      kind: activePending.kind,
      targetStage: activePending.targetStage,
      hp: nextHp,
      sm: nextSm,
      conditions: nextConditions,
    });
    nextHp = applied.hp;
    nextSm = applied.sm;
    nextConditions = applied.conditions;
    penaltySummary = applied.summary;
  }

  if (activePending.tied) {
    const otherPreview = getAutomaticOtherSurvivalEffect(
      activePending,
      nextConditions,
    );
    if (otherPreview) {
      const appliedOther = applySurvivalStagePenalty({
        kind: otherPreview.kind,
        targetStage: otherPreview.targetStage,
        hp: nextHp,
        sm: nextSm,
        conditions: nextConditions,
      });
      nextHp = appliedOther.hp;
      nextSm = appliedOther.sm;
      nextConditions = appliedOther.conditions;
      autoAppliedOther = {
        kind: otherPreview.kind,
        targetStage: otherPreview.targetStage,
        rule: appliedOther.rule,
        summary: appliedOther.summary,
      };
    }
  }

  const nextSurvival: SurvivalBarsState = {
    ...safe,
    conditions: nextConditions,
    pendingCheck: null,
  };

  const nextStatusEffects = syncSurvivalStatusEffects(
    params.statusEffects,
    nextConditions,
  );

  return {
    success,
    kind: activePending.kind,
    targetStage: activePending.targetStage,
    rule,
    attribute: activePending.attribute,
    rollTotal,
    difficulty: rule.difficulty,
    nextSurvival,
    nextHp,
    nextSm,
    nextStatusEffects,
    penaltySummary,
    autoAppliedOther,
  };
}

/**
 * Quando o jogador enche totalmente a barra de Fome ou Sede (current === max),
 * limpa o estágio ativo correspondente, devolve a penalidade acumulada de Vida Máx / Sanidade Máx
 * e remove o Post-it de condição do HUD automaticamente.
 */
export function reconcileSurvivalRecovery(params: {
  survival: SurvivalBarsState;
  hp: { current: number; max: number };
  sm: { current: number; max: number };
  statusEffects: ReadonlyArray<StatusEffect> | undefined | null;
}): {
  survival: SurvivalBarsState;
  hp: { current: number; max: number };
  sm: { current: number; max: number };
  statusEffects: StatusEffect[];
  recoveredKinds: SurvivalBarKind[];
} {
  const safe = normalizeSurvivalBarsState(params.survival);
  const cond = safe.conditions ?? createDefaultSurvivalConditions();
  let nextConditions: SurvivalConditionsState = { ...cond };
  let nextHp = {
    current: Math.max(0, Math.round(Number(params.hp?.current) || 0)),
    max: Math.max(1, Math.round(Number(params.hp?.max) || 1)),
  };
  let nextSm = {
    current: Math.max(0, Math.round(Number(params.sm?.current) || 0)),
    max: Math.max(1, Math.round(Number(params.sm?.max) || 1)),
  };
  const recoveredKinds: SurvivalBarKind[] = [];

  if (safe.thirst.current >= safe.thirst.max && cond.thirstStage > 0) {
    if (cond.appliedHpMaxPenalty > 0) {
      nextHp = {
        ...nextHp,
        max: nextHp.max + cond.appliedHpMaxPenalty,
      };
    }
    nextConditions = {
      ...nextConditions,
      thirstStage: 0,
      appliedHpMaxPenalty: 0,
    };
    recoveredKinds.push("thirst");
  }

  if (safe.hunger.current >= safe.hunger.max && cond.hungerStage > 0) {
    if (cond.appliedSmMaxPenalty > 0) {
      nextSm = {
        ...nextSm,
        max: nextSm.max + cond.appliedSmMaxPenalty,
      };
    }
    nextConditions = {
      ...nextConditions,
      hungerStage: 0,
      appliedSmMaxPenalty: 0,
    };
    recoveredKinds.push("hunger");
  }

  if (recoveredKinds.length === 0) {
    return {
      survival: safe,
      hp: nextHp,
      sm: nextSm,
      statusEffects: Array.isArray(params.statusEffects)
        ? [...params.statusEffects]
        : [],
      recoveredKinds,
    };
  }

  return {
    survival: {
      ...safe,
      conditions: nextConditions,
    },
    hp: nextHp,
    sm: nextSm,
    statusEffects: syncSurvivalStatusEffects(
      params.statusEffects,
      nextConditions,
    ),
    recoveredKinds,
  };
}

export function formatSurvivalDecaySummary(
  hungerLost: number,
  thirstLost: number,
): string | null {
  const parts: string[] = [];
  if (hungerLost > 0) parts.push(`-${hungerLost} Fome`);
  if (thirstLost > 0) parts.push(`-${thirstLost} Sede`);
  return parts.length > 0 ? parts.join(" · ") : null;
}
