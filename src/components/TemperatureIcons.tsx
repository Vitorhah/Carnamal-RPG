import React from "react";
import type { ThermalCondition } from "../types/temperature";

export interface TemperatureIconProps {
  size?: number;
  className?: string;
}

/**
 * Ícone SVG exclusivo de FRIO — floco de neve cristalino geométrico de 6 eixos.
 */
export const ColdSnowflakeIconSvg: React.FC<TemperatureIconProps> = ({
  size = 20,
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
    {/* Eixos principais (vertical e diagonais 60°) */}
    <path
      d="M12 2.4V21.6M3.7 7.2L20.3 16.8M20.3 7.2L3.7 16.8"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
    />
    {/* Ramificações cristalinas nas 6 pontas */}
    <path
      d="M9.6 4.7L12 6.8L14.4 4.7M9.6 19.3L12 17.2L14.4 19.3"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4.8 10.2L7.5 9.4L6.6 6.7M17.4 17.3L16.5 14.6L19.2 13.8"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M19.2 10.2L16.5 9.4L17.4 6.7M6.6 17.3L7.5 14.6L4.8 13.8"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Núcleo hexagonal de gelo */}
    <polygon
      points="12,9.8 13.9,10.9 13.9,13.1 12,14.2 10.1,13.1 10.1,10.9"
      fill="currentColor"
      opacity="0.3"
      stroke="currentColor"
      strokeWidth="1.2"
    />
  </svg>
);

/**
 * Ícone SVG exclusivo de TEMPERATURA AMENA — termômetro clínico com escala lateral.
 */
export const MildThermometerIconSvg: React.FC<TemperatureIconProps> = ({
  size = 20,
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
    {/* Corpo do termômetro */}
    <path
      d="M12.75 13.8V5.1C12.75 3.66 11.59 2.5 10.15 2.5C8.71 2.5 7.55 3.66 7.55 5.1V13.8C6.35 14.56 5.65 15.88 5.65 17.3C5.65 19.79 7.66 21.8 10.15 21.8C12.64 21.8 14.65 19.79 14.65 17.3C14.65 15.88 13.95 14.56 12.75 13.8Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    {/* Coluna interna + bulbo de mercúrio (nível ameno central) */}
    <path
      d="M10.15 9.8V16.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <circle cx="10.15" cy="17.3" r="2.1" fill="currentColor" />
    {/* Marcações técnicas da escala */}
    <path
      d="M15.4 6.2H18.4M15.4 9.2H17.5M15.4 12.2H18.4"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinecap="square"
      opacity="0.82"
    />
  </svg>
);

/**
 * Ícone SVG exclusivo de CALOR — sol térmico com núcleo sólido e chamas triangulares radiais.
 * Projetado com geometria própria distinta do ícone de Dia/Noite e de qualquer símbolo do JNO.
 */
export const WarmSunIconSvg: React.FC<TemperatureIconProps> = ({
  size = 20,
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
    {/* Núcleo solar preenchido + anel térmico sutil */}
    <circle cx="12" cy="12" r="4.1" fill="currentColor" />
    <circle
      cx="12"
      cy="12"
      r="5.6"
      stroke="currentColor"
      strokeWidth="1.05"
      opacity="0.45"
    />
    {/* 8 labaredas triangulares (4 cardinais maiores + 4 diagonais) */}
    <path
      d="M12 1.8L13.35 5.1H10.65L12 1.8ZM12 22.2L10.65 18.9H13.35L12 22.2ZM1.8 12L5.1 10.65V13.35L1.8 12ZM22.2 12L18.9 13.35V10.65L22.2 12Z"
      fill="currentColor"
    />
    <path
      d="M4.85 4.85L7.85 6.4L6.4 7.85L4.85 4.85ZM19.15 4.85L17.6 7.85L16.15 6.4L19.15 4.85ZM19.15 19.15L16.15 17.6L17.6 16.15L19.15 19.15ZM4.85 19.15L6.4 16.15L7.85 17.6L4.85 19.15Z"
      fill="currentColor"
      opacity="0.82"
    />
  </svg>
);

export const TemperatureConditionIconSvg: React.FC<
  TemperatureIconProps & { condition: ThermalCondition }
> = ({ condition, size = 20, className = "" }) => {
  if (condition === "cold") {
    return <ColdSnowflakeIconSvg size={size} className={className} />;
  }
  if (condition === "warm") {
    return <WarmSunIconSvg size={size} className={className} />;
  }
  return <MildThermometerIconSvg size={size} className={className} />;
};
