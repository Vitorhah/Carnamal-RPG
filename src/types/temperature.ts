export type ThermalCondition = "cold" | "mild" | "warm";

export type ThermalPeriodPhase =
  | "dawn"
  | "morning"
  | "afternoon"
  | "evening"
  | "night";

export type ThermalTrend = "rising" | "falling" | "steady";

export interface TemperatureConfig {
  /** Temperatura mínima base da curva diária (em °C, típica da madrugada). */
  minTemperatureC: number;
  /** Temperatura máxima base da curva diária (em °C, típica do pico da tarde). */
  maxTemperatureC: number;
  /** Minuto do dia em que ocorre a mínima térmica (0..1439, ex.: 04:30 = 270). */
  coldestMinuteOfDay: number;
  /** Minuto do dia em que ocorre o pico térmico (0..1439, ex.: 15:00 = 900). */
  hottestMinuteOfDay: number;
  /** Amplitude máxima (em °C) da oscilação suave entre dias consecutivos. */
  dailyVariationAmplitudeC: number;
  /** Período (em dias) da onda térmica suave entre dias. */
  dailyVariationPeriodDays: number;
  /** Limiar superior (em °C, inclusive) para classificar o clima como frio. */
  coldThresholdC: number;
  /** Limiar inferior (em °C, inclusive) para classificar o clima como calor. */
  warmThresholdC: number;
}

export interface TemperatureReading {
  /** Temperatura contínua arredondada a 1 casa decimal (em °C). */
  celsius: number;
  /** Temperatura inteira para leitura limpa no HUD (em °C). */
  displayCelsius: number;
  /** Texto formatado para exibição (ex.: "22°C"). */
  formatted: string;
  /** Faixa térmica atual: "cold" | "mild" | "warm". */
  condition: ThermalCondition;
  /** Rótulo legível da condição térmica em português. */
  conditionLabel: string;
  /** Fase do dia correspondente ao horário do relógio interno. */
  phase: ThermalPeriodPhase;
  /** Rótulo legível da fase do dia em português. */
  phaseLabel: string;
  /** Tendência térmica imediata com base na curva contínua. */
  trend: ThermalTrend;
  /** Dia do ciclo de campanha usado no cálculo. */
  day: number;
  /** Minuto do dia (0..1439) usado no cálculo. */
  minuteOfDay: number;
}
