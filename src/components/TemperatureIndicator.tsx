import React, { useMemo } from "react";
import type { TemperatureConfig, ThermalCondition } from "../types/temperature";
import {
  calculateAmbientTemperature,
  formatTemperatureCelsius,
} from "../utils/temperatureSystem";
import { TemperatureConditionIconSvg } from "./TemperatureIcons";

export interface TemperatureIndicatorProps {
  /** Dia atual proveniente do relógio interno (`dayCycleSync.state.day`). */
  day: number;
  /** Minuto atual do dia proveniente do relógio interno (`dayCycleSync.state.minuteOfDay`). */
  minuteOfDay: number;
  /** Sobrescrita opcional dos parâmetros térmicos configuráveis. */
  config?: Partial<TemperatureConfig>;
  /** Modo visual compatível com o DayCycleCornerBadge. */
  variant?: "stacked" | "inline";
  isRlMode?: boolean;
  /** Quando verdadeiro, indica que o jogador tem a tag "está na base" e a Lareira está aquecendo o local. */
  isBaseRegulated?: boolean;
  /** Temperatura regulada exibida enquanto a Lareira da Base mantém o ambiente aquecido. */
  regulatedTempC?: number;
  onClick?: () => void;
}

const CONDITION_ICON_COLORS: Record<ThermalCondition, string> = {
  cold: "text-[#93c5fd]",
  mild: "text-[#d5d7e4]",
  warm: "text-[#f59e0b]",
};

const CONDITION_TEXT_COLORS: Record<ThermalCondition, string> = {
  cold: "text-[#e0efff]",
  mild: "text-[#f0f1f6]",
  warm: "text-[#fde6b8]",
};

/**
 * Indicador visual de temperatura ambiente do Carnamal II.
 * Transparente e minimalista para alinhar diretamente ao lado esquerdo do indicador Dia/Noite.
 */
export const TemperatureIndicator: React.FC<TemperatureIndicatorProps> =
  React.memo(function TemperatureIndicator({
    day,
    minuteOfDay,
    config,
    variant = "stacked",
    isRlMode = false,
    isBaseRegulated = false,
    regulatedTempC = 21,
    onClick,
  }) {
    const reading = useMemo(
      () => calculateAmbientTemperature({ day, minuteOfDay }, config),
      [day, minuteOfDay, config],
    );

    const effectiveCondition: ThermalCondition = isBaseRegulated
      ? "mild"
      : reading.condition;
    const effectiveTempC = isBaseRegulated
      ? Math.round(regulatedTempC)
      : reading.displayCelsius;
    const effectiveFormatted = isBaseRegulated
      ? formatTemperatureCelsius(effectiveTempC)
      : reading.formatted;

    const iconColorClass = isBaseRegulated
      ? "text-[#f59e0b]"
      : CONDITION_ICON_COLORS[reading.condition];
    const textColorClass = isBaseRegulated
      ? "text-[#fde6b8]"
      : isRlMode && reading.condition === "mild"
        ? "text-[#fff0f0]"
        : CONDITION_TEXT_COLORS[reading.condition];

    const tooltip = isBaseRegulated
      ? `Temperatura regulada (Lareira da Base): ${effectiveFormatted} · Externo: ${reading.formatted} (${reading.phaseLabel})`
      : `Temperatura ambiente: ${reading.formatted} · ${reading.conditionLabel} (${reading.phaseLabel})`;

    const layoutClass =
      variant === "inline" ? "h-10 px-1.5 shrink-0" : "h-10 px-1 shrink-0";

    const interactiveClass = onClick
      ? "pointer-events-auto cursor-pointer hover:brightness-125 active:scale-[0.96] transition-all duration-150"
      : "pointer-events-auto";

    const content = (
      <>
        <span
          className={`flex items-center justify-center shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)] transition-colors duration-300 ${iconColorClass}`}
        >
          <TemperatureConditionIconSvg
            condition={effectiveCondition}
            size={variant === "inline" ? 19 : 21}
          />
        </span>
        <span
          data-testid="temperature-indicator-value"
          className={`text-[15px] font-mono font-bold tracking-[0.06em] tabular-nums whitespace-nowrap leading-none drop-shadow-[0_2px_5px_rgba(0,0,0,0.92)] transition-colors duration-300 ${textColorClass}`}
        >
          {effectiveFormatted}
        </span>
      </>
    );

    if (onClick) {
      return (
        <button
          type="button"
          onClick={onClick}
          data-testid="temperature-indicator"
          data-thermal-condition={effectiveCondition}
          data-thermal-phase={reading.phase}
          data-thermal-regulated={isBaseRegulated ? "true" : "false"}
          data-temperature-c={effectiveTempC}
          title={`${tooltip} — Abrir painel de Dias`}
          aria-label={`${tooltip}. Abrir controle de Dias`}
          className={`${layoutClass} ${interactiveClass} bg-transparent border-0 shadow-none rounded-none inline-flex items-center gap-1.5 select-none touch-manipulation`}
        >
          {content}
        </button>
      );
    }

    return (
      <div
        data-testid="temperature-indicator"
        data-thermal-condition={effectiveCondition}
        data-thermal-phase={reading.phase}
        data-thermal-regulated={isBaseRegulated ? "true" : "false"}
        data-temperature-c={effectiveTempC}
        title={tooltip}
        aria-label={tooltip}
        className={`${layoutClass} ${interactiveClass} bg-transparent border-0 shadow-none rounded-none inline-flex items-center gap-1.5 select-none`}
      >
        {content}
      </div>
    );
  });
