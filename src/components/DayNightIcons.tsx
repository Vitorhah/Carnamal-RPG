import React from "react";
import type { DayPeriod } from "../types/dayCycle";

export interface DayNightIconProps {
  size?: number;
  className?: string;
}

/**
 * Ícone SVG minimalista de DIA — geometria limpa e angular alinhada ao visual Demologia / Carnamal.
 */
export const DayIconSvg: React.FC<DayNightIconProps> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Núcleo solar geométrico */}
    <circle
      cx="12"
      cy="12"
      r="4.25"
      stroke="currentColor"
      strokeWidth="1.65"
    />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" opacity="0.85" />
    {/* Raios cardinais nítidos */}
    <path
      d="M12 2.2V5.3M12 18.7V21.8M2.2 12H5.3M18.7 12H21.8"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="square"
    />
    {/* Raios diagonais minimalistas */}
    <path
      d="M5.2 5.2L7.3 7.3M16.7 16.7L18.8 18.8M18.8 5.2L16.7 7.3M7.3 16.7L5.2 18.8"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="square"
      opacity="0.78"
    />
  </svg>
);

/**
 * Ícone SVG minimalista de NOITE — lua crescente angular com dois brilhos estelares sutis.
 */
export const NightIconSvg: React.FC<DayNightIconProps> = ({
  size = 18,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={className}
  >
    {/* Crescente lunar limpa */}
    <path
      d="M14.7 3.6C10.1 4.2 6.6 8.1 6.6 12.8C6.6 17.9 10.7 21.8 15.8 21.8C17.8 21.8 19.6 21.1 21 19.9C16.9 19.8 13.5 16.4 13.5 12.2C13.5 8.8 15.5 5.8 18.3 4.4C17.2 3.8 16 3.5 14.7 3.6Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    {/* Estrelas minimalistas de 4 pontas */}
    <path
      d="M18.2 7.2L18.7 8.5L20 9L18.7 9.5L18.2 10.8L17.7 9.5L16.4 9L17.7 8.5L18.2 7.2Z"
      fill="currentColor"
    />
    <circle cx="19.8" cy="13.8" r="1" fill="currentColor" opacity="0.78" />
  </svg>
);

export const DayPeriodIconSvg: React.FC<
  DayNightIconProps & { period: DayPeriod }
> = ({ period, size = 18, className = "" }) =>
  period === "day" ? (
    <DayIconSvg size={size} className={className} />
  ) : (
    <NightIconSvg size={size} className={className} />
  );
