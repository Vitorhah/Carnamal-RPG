export type DayPeriod = "day" | "night";

export interface DayCycleState {
  roomId: string;
  day: number;
  /** Minutos decorridos desde 00:00 no Horário de Brasília (0..1439) */
  minuteOfDay: number;
  updatedAt: number;
  updatedBy?: string;
}

export interface DayCycleActionResult {
  ok: boolean;
  error?: string;
}
