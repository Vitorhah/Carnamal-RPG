import React from "react";

export interface SurvivalIconProps {
  size?: number;
  className?: string;
}

/**
 * Ícone SVG minimalista de FOME — talheres cruzados geométricos no estilo linear industrial do Hub.
 */
export const HungerIconSvg: React.FC<SurvivalIconProps> = ({
  size = 16,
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
    {/* Garfo (esquerda) */}
    <path
      d="M6.5 3.5V9.2C6.5 10.9 7.8 12.2 9.5 12.2M12.5 3.5V9.2C12.5 10.9 11.2 12.2 9.5 12.2M9.5 3.5V20.5"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
    {/* Faca geométrica (direita) */}
    <path
      d="M17.5 20.5V3.5C15.5 4.9 14.8 7.4 14.8 10.2V13.4H17.5"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="square"
      strokeLinejoin="miter"
    />
  </svg>
);

/**
 * Ícone SVG minimalista de SEDE — gota d'água angular limpa com brilho interno discreto.
 */
export const ThirstIconSvg: React.FC<SurvivalIconProps> = ({
  size = 16,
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
    {/* Contorno da gota */}
    <path
      d="M12 3.2L17.4 11.1C18.4 12.6 18.8 13.8 18.8 15.1C18.8 18.8 15.8 21.4 12 21.4C8.2 21.4 5.2 18.8 5.2 15.1C5.2 13.8 5.6 12.6 6.6 11.1L12 3.2Z"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    {/* Reflexo interno minimalista */}
    <path
      d="M9.1 15.4C9.2 17 10.2 18.1 11.6 18.4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      opacity="0.82"
    />
  </svg>
);
