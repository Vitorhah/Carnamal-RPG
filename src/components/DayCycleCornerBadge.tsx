import React from "react";
import type { DayPeriod } from "../types/dayCycle";
import { DayIconSvg, NightIconSvg } from "./DayNightIcons";

export interface DayCycleCornerBadgeProps {
  day: number;
  period: DayPeriod;
  formattedTime: string;
  isRlMode?: boolean;
  /** "floating" posiciona no canto superior direito; "stacked" integra dentro da pilha do canto superior direito; "inline" integra no cabeçalho do Mestre */
  variant?: "floating" | "stacked" | "inline";
  onClick?: () => void;
}

export const DayCycleCornerBadge: React.FC<DayCycleCornerBadgeProps> = ({
  day,
  period,
  formattedTime,
  isRlMode = false,
  variant = "floating",
  onClick,
}) => {
  const isNight = period === "night";
  const periodLabel = isNight ? "Noite" : "Dia";
  const tooltip = `Dia ${day} · ${formattedTime} BRT (${periodLabel})`;

  const textColorClass = isNight
    ? "text-[#e4ecff]"
    : isRlMode
      ? "text-[#fff0f0]"
      : "text-[#f2f2f5]";

  const iconColorClass = isNight ? "text-[#b7c9ff]" : "text-[#f0cd74]";

  const interactiveClass = onClick
    ? "pointer-events-auto cursor-pointer hover:brightness-125 active:scale-[0.96] transition-all duration-150"
    : "pointer-events-auto";

  const layoutClass =
    variant === "floating"
      ? "absolute right-3 lg:right-5 z-40 h-10 px-1"
      : variant === "stacked"
        ? "h-10 px-1 shrink-0"
        : "h-10 px-1.5 shrink-0";

  const content = (
    <>
      <span
        className={`text-[15px] font-mono font-bold uppercase tracking-[0.14em] tabular-nums whitespace-nowrap leading-none drop-shadow-[0_2px_5px_rgba(0,0,0,0.9)] ${textColorClass}`}
      >
        Dia {day}
      </span>
      <span
        className={`flex items-center justify-center shrink-0 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] ${iconColorClass}`}
      >
        {isNight ? <NightIconSvg size={22} /> : <DayIconSvg size={22} />}
      </span>
    </>
  );

  const floatingStyle =
    variant === "floating"
      ? { top: "max(0.75rem, env(safe-area-inset-top, 0.75rem))" }
      : undefined;

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        style={floatingStyle}
        data-testid="day-cycle-corner-badge"
        data-day-period={period}
        title={`${tooltip} — Abrir painel de Dias`}
        aria-label={`${tooltip}. Abrir controle de Dias`}
        className={`${layoutClass} ${interactiveClass} bg-transparent border-0 shadow-none rounded-none inline-flex items-center gap-2.5 select-none touch-manipulation`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      style={floatingStyle}
      data-testid="day-cycle-corner-badge"
      data-day-period={period}
      title={tooltip}
      aria-label={tooltip}
      className={`${layoutClass} ${interactiveClass} bg-transparent border-0 shadow-none rounded-none inline-flex items-center gap-2.5 select-none`}
    >
      {content}
    </div>
  );
};
