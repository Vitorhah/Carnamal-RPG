export type SurvivalBarKind = "hunger" | "thirst";

export type SurvivalStageLevel = 0 | 1 | 2 | 3;

export interface SurvivalBarMetric {
  current: number;
  max: number;
}

export interface SurvivalDecayTracking {
  lastDayTotalMinutes: number | null;
  hungerElapsedMinutes: number;
  thirstElapsedMinutes: number;
  lastCheckedDay: number | null;
}

export interface SurvivalConditionsState {
  hungerStage: SurvivalStageLevel;
  thirstStage: SurvivalStageLevel;
  appliedHpMaxPenalty: number;
  appliedSmMaxPenalty: number;
}

export interface PendingDailySurvivalCheck {
  day: number;
  kind: SurvivalBarKind;
  tied: boolean;
  targetStage: 1 | 2 | 3;
  attribute: "SAN" | "VIT";
  difficulty: number;
  createdAt: number;
}

export interface SurvivalBarsState {
  hunger: SurvivalBarMetric;
  thirst: SurvivalBarMetric;
  tracking?: SurvivalDecayTracking;
  conditions?: SurvivalConditionsState;
  pendingCheck?: PendingDailySurvivalCheck | null;
}

export interface SurvivalStageRule {
  level: 1 | 2 | 3;
  label: string;
  severity: "Prejudicial" | "Perigosa" | "Fatal";
  difficulty: number;
  penalty: string;
  hpMaxDelta?: number;
  hpCurrentDelta?: number;
  smMaxDelta?: number;
  smCurrentDelta?: number;
  actionPenaltyNote?: string;
}

export interface SurvivalKindRuleReference {
  kind: SurvivalBarKind;
  name: string;
  attribute: "SAN" | "VIT";
  stages: readonly SurvivalStageRule[];
}
