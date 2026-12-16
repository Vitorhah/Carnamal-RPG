import React, { useId } from "react";
import type { MaskIconId } from "../types/masks";

export interface MaskIconProps {
  iconId: MaskIconId;
  size?: number;
  className?: string;
}

/**
 * Ícone minimalista técnico para abas e cabeçalhos do sistema.
 */
export const MaskTabIcon: React.FC<{ size?: number; className?: string }> = ({
  size = 14,
  className = "",
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M5.5 7C5.5 4.2 8.4 2.6 12 2.6C15.6 2.6 18.5 4.2 18.5 7V12.5C18.5 17.2 15.5 21.2 12 21.4C8.5 21.2 5.5 17.2 5.5 12.5V7Z" />
    <path d="M8 10.2C8.8 9.6 10.2 9.7 10.9 10.4C10.1 11.1 8.8 11.1 8 10.2Z" fill="currentColor" stroke="none" />
    <path d="M16 10.2C15.2 9.6 13.8 9.7 13.1 10.4C13.9 11.1 15.2 11.1 16 10.2Z" fill="currentColor" stroke="none" />
    <path d="M9.5 16.2H14.5" strokeWidth="1.5" />
    <path d="M12 5.6V7.4" strokeWidth="1.4" />
  </svg>
);

/**
 * Coleção de máscaras assassinas de Carnamal com acabamento realista sombrio:
 * modelagem chiaroscuro volumétrica, desgaste físico, rachaduras finas e sangue coagulado,
 * sem contornos grossos ou traços estilizados de desenho animado.
 */
export const MaskIconSvg: React.FC<MaskIconProps> = React.memo(
  function MaskIconSvg({ iconId, size = 50, className = "" }) {
    const uid = useId().replace(/:/g, "");
    const common = {
      width: size,
      height: size,
      viewBox: "0 0 64 64",
      fill: "none",
      xmlns: "http://www.w3.org/2000/svg",
      className,
      "aria-hidden": true as const,
    };

    switch (iconId) {
      case "hockey_mutilador":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-shell`} cx="38%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#ded6c6" />
                <stop offset="48%" stopColor="#b8ae9b" />
                <stop offset="82%" stopColor="#776d5e" />
                <stop offset="100%" stopColor="#3c352d" />
              </radialGradient>
              <linearGradient id={`${uid}-blood`} x1="18" y1="6" x2="48" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#5e0c18" stopOpacity="0.92" />
                <stop offset="52%" stopColor="#3f0610" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#260309" stopOpacity="0.82" />
              </linearGradient>
              <radialGradient id={`${uid}-vignette`} cx="50%" cy="46%" r="54%">
                <stop offset="58%" stopColor="#000000" stopOpacity="0" />
                <stop offset="100%" stopColor="#090707" stopOpacity="0.58" />
              </radialGradient>
              <clipPath id={`${uid}-clip`}>
                <path d="M14.5 18.5C15 10.2 22.2 5.5 32 5.5C41.8 5.5 49 10.2 49.5 18.5L49 34.5C48.4 45.8 41.2 57.5 32 58.2C22.8 57.5 15.6 45.8 15 34.5L14.5 18.5Z" />
              </clipPath>
            </defs>
            {/* Sombra projetada realista da casca */}
            <path
              d="M14.5 18.5C15 10.2 22.2 5.5 32 5.5C41.8 5.5 49 10.2 49.5 18.5L49 34.5C48.4 45.8 41.2 57.5 32 58.2C22.8 57.5 15.6 45.8 15 34.5L14.5 18.5Z"
              fill={`url(#${uid}-shell)`}
              stroke="#241f1c"
              strokeWidth="0.95"
            />
            <g clipPath={`url(#${uid}-clip)`}>
              {/* Pintura gasta e riscada diagonal */}
              <path
                d="M42.5 4.5L51.5 7.5L21 59.5L13 54.5L42.5 4.5Z"
                fill={`url(#${uid}-blood)`}
              />
              {/* Desgaste metálico e arranhões sobre a pintura */}
              <path d="M36 16L43 22M26 34L35 38M18 46L27 42" stroke="#cfc5b2" strokeOpacity="0.24" strokeWidth="0.9" />
              {/* Sombra anatômica do arco nasal e maçãs do rosto */}
              <path d="M15 31C20 34 25 34.5 29 33.5M49 31C44 34 39 34.5 35 33.5" stroke="#352d26" strokeOpacity="0.45" strokeWidth="1.4" />
              <path d="M32 23.5L29.6 34.8H34.4L32 23.5Z" fill="#2c241e" fillOpacity="0.28" />
              {/* Sujeira coagulada no queixo */}
              <path d="M16 44C24 47.5 39 48.5 48 42V59H15V44Z" fill="#240b0b" fillOpacity="0.32" />
              <rect width="64" height="64" fill={`url(#${uid}-vignette)`} />
            </g>
            {/* Fivelas desgastadas de metal */}
            <rect x="29.6" y="6.8" width="4.8" height="2.8" fill="#1e1b19" stroke="#5b544c" strokeWidth="0.6" />
            <rect x="13.4" y="28.5" width="2.8" height="4.8" fill="#1e1b19" stroke="#5b544c" strokeWidth="0.6" />
            <rect x="47.8" y="28.5" width="2.8" height="4.8" fill="#1e1b19" stroke="#5b544c" strokeWidth="0.6" />
            {/* Órbitas fundas com bisel sombrio */}
            <path d="M18.6 26.8C19.4 23.8 25.8 23.5 27.6 26.4C26.5 29.8 20.1 30.2 18.6 26.8Z" fill="#070607" stroke="#453c34" strokeWidth="0.85" />
            <path d="M45.4 26.8C44.6 23.8 38.2 23.5 36.4 26.4C37.5 29.8 43.9 30.2 45.4 26.8Z" fill="#070607" stroke="#453c34" strokeWidth="0.85" />
            {/* Furos perfurados assimétricos com profundidade */}
            <g fill="#100e0e">
              <circle cx="24.2" cy="14.5" r="1.25" />
              <circle cx="39.8" cy="14.5" r="1.25" />
              <circle cx="28.2" cy="16.4" r="1.15" />
              <circle cx="35.8" cy="16.4" r="1.15" />
              <circle cx="21.5" cy="39.2" r="1.35" />
              <circle cx="26.7" cy="40.6" r="1.35" />
              <circle cx="32" cy="41.2" r="1.35" />
              <circle cx="37.3" cy="40.6" r="1.35" />
              <circle cx="42.5" cy="39.2" r="1.35" />
              <circle cx="24.8" cy="46.6" r="1.3" />
              <circle cx="32" cy="47.8" r="1.3" />
              <circle cx="39.2" cy="46.6" r="1.3" />
              <circle cx="28.6" cy="52.2" r="1.1" />
              <circle cx="35.4" cy="52.2" r="1.1" />
            </g>
            {/* Rachadura fina de impacto */}
            <path d="M40.5 7.5L38.2 15.2L40.8 20.4L38.9 23.6" stroke="#1e1715" strokeWidth="0.85" strokeLinecap="round" />
          </svg>
        );

      case "sorriso_fendido":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-porcelain`} cx="40%" cy="26%" r="72%">
                <stop offset="0%" stopColor="#e8e2d5" />
                <stop offset="54%" stopColor="#bfb6a4" />
                <stop offset="86%" stopColor="#756b5d" />
                <stop offset="100%" stopColor="#2e2924" />
              </radialGradient>
              <clipPath id={`${uid}-clip`}>
                <path d="M15.5 16.5C16.2 9 23 5.5 32 5.5C41 5.5 47.8 9 48.5 16.5L48 35C47.2 46.8 40.5 57.5 32 58.2C23.5 57.5 16.8 46.8 16 35L15.5 16.5Z" />
              </clipPath>
            </defs>
            <path
              d="M15.5 16.5C16.2 9 23 5.5 32 5.5C41 5.5 47.8 9 48.5 16.5L48 35C47.2 46.8 40.5 57.5 32 58.2C23.5 57.5 16.8 46.8 16 35L15.5 16.5Z"
              fill={`url(#${uid}-porcelain)`}
              stroke="#241f1c"
              strokeWidth="0.95"
            />
            <g clipPath={`url(#${uid}-clip)`}>
              {/* Planos sombrios das bochechas */}
              <path d="M16 32C21 36 24 44 20 55H14V32Z" fill="#1b1514" fillOpacity="0.28" />
              <path d="M48 32C43 36 40 44 44 55H50V32Z" fill="#1b1514" fillOpacity="0.34" />
              {/* Fissura ramificada com sangue seco infiltrado */}
              <path d="M39.5 6.5L36.2 15.8L39.4 22.2L36.8 29.5L40.2 38" stroke="#181211" strokeWidth="1.05" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M36.2 15.8L32.8 19.2M39.4 22.2L44.5 20.5" stroke="#2c1d1b" strokeWidth="0.65" />
              <path d="M37 28C37.8 31.8 39 34.2 37.9 38.2" stroke="#5c080e" strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.85" />
              {/* Mancha coagulada sutil na têmpora */}
              <ellipse cx="42" cy="14" rx="6" ry="9" fill="#42070c" fillOpacity="0.24" />
            </g>
            {/* Olhos fundos em fenda fria */}
            <path d="M19.2 25.2C22 22.8 26.2 23 28.4 25.8C25.8 27.6 21.8 27.5 19.2 25.2Z" fill="#070607" stroke="#53493e" strokeWidth="0.7" />
            <path d="M44.8 25.2C42 22.8 37.8 23 35.6 25.8C38.2 27.6 42.2 27.5 44.8 25.2Z" fill="#070607" stroke="#53493e" strokeWidth="0.7" />
            {/* Ponte nasal sombreada */}
            <path d="M32 23L30.2 34.2L32 35.2L33.8 34.2" stroke="#473e36" strokeWidth="0.85" strokeOpacity="0.7" />
            {/* Boca fendida irregular */}
            <path d="M18.8 39.2C24.2 46.8 39.8 46.8 45.2 39.2C39.8 42.6 24.2 42.6 18.8 39.2Z" fill="#0a0607" stroke="#4d0b10" strokeWidth="1" />
            <path d="M23.5 41.2V44.8M27.8 42.2V45.8M32 42.5V46.2M36.2 42.2V45.8M40.5 41.2V44.8" stroke="#b9af9c" strokeWidth="0.95" strokeOpacity="0.82" />
          </svg>
        );

      case "bico_praga":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-leather`} cx="38%" cy="24%" r="74%">
                <stop offset="0%" stopColor="#3c373a" />
                <stop offset="55%" stopColor="#1e1b1e" />
                <stop offset="100%" stopColor="#0b0a0d" />
              </radialGradient>
              <linearGradient id={`${uid}-beak`} x1="25" y1="29" x2="39" y2="56" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#c5b8a2" />
                <stop offset="55%" stopColor="#897d6b" />
                <stop offset="100%" stopColor="#3e362e" />
              </linearGradient>
            </defs>
            <path
              d="M15.5 19C16 10.5 23 6 32 6C41 6 48 10.5 48.5 19L48 33.5C47.5 41 42 46 36.8 48.2L32 58.2L27.2 48.2C22 46 16.5 41 16 33.5L15.5 19Z"
              fill={`url(#${uid}-leather)`}
              stroke="#070609"
              strokeWidth="0.95"
            />
            {/* Costura central de couro gasto */}
            <path d="M32 7.5V28.5" stroke="#5a5154" strokeWidth="0.9" strokeDasharray="2 2.2" />
            <path d="M29.8 11H34.2M29.8 16H34.2M29.8 21H34.2" stroke="#453d40" strokeWidth="0.65" />
            {/* Lentes de vidro escuro com aro de latão envelhecido */}
            <circle cx="23.5" cy="24" r="5.3" fill="#080709" stroke="#6f624f" strokeWidth="1.35" />
            <circle cx="40.5" cy="24" r="5.3" fill="#080709" stroke="#6f624f" strokeWidth="1.35" />
            <path d="M20.5 21.8C21.5 20.6 23.2 20.4 24.5 21" stroke="#b3a694" strokeOpacity="0.35" strokeWidth="0.85" strokeLinecap="round" />
            <path d="M37.5 21.8C38.5 20.6 40.2 20.4 41.5 21" stroke="#b3a694" strokeOpacity="0.35" strokeWidth="0.85" strokeLinecap="round" />
            {/* Bico anatômico sombreado com aresta central */}
            <path d="M25.6 31.2L32 57.5L38.4 31.2C35.2 28.8 28.8 28.8 25.6 31.2Z" fill={`url(#${uid}-beak)`} stroke="#1a1615" strokeWidth="0.9" />
            <path d="M32 30.2V56.8L38.4 31.2C36.4 29.7 34.2 29.4 32 30.2Z" fill="#141010" fillOpacity="0.35" />
            <path d="M32 30.2V55.5" stroke="#4a090e" strokeWidth="0.9" strokeOpacity="0.7" />
            <circle cx="29.4" cy="40.5" r="0.85" fill="#141111" />
            <circle cx="34.6" cy="40.5" r="0.85" fill="#141111" />
          </svg>
        );

      case "cranio_cerimonial":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-bone`} cx="40%" cy="26%" r="74%">
                <stop offset="0%" stopColor="#ddd4c2" />
                <stop offset="56%" stopColor="#a99e8b" />
                <stop offset="88%" stopColor="#62584b" />
                <stop offset="100%" stopColor="#2b2520" />
              </radialGradient>
            </defs>
            <path
              d="M15.5 23C15.5 11.8 22.8 6 32 6C41.2 6 48.5 11.8 48.5 23C48.5 29.6 45.8 34.8 43.2 38.8L42.5 48.2C42.2 52.2 38.6 55.2 35 55.2H29C25.4 55.2 21.8 52.2 21.5 48.2L20.8 38.8C18.2 34.8 15.5 29.6 15.5 23Z"
              fill={`url(#${uid}-bone)`}
              stroke="#201c19"
              strokeWidth="0.95"
            />
            {/* Sutura craniana e marca seca de sangue */}
            <path d="M32 7.5L31.2 12L32.8 15.5L31.8 20.5" stroke="#4c090e" strokeWidth="1.25" strokeLinecap="round" strokeOpacity="0.82" />
            <path d="M27.8 14.5H36.2" stroke="#4c090e" strokeWidth="1.15" strokeLinecap="round" strokeOpacity="0.78" />
            {/* Arcos zigomáticos sombreados */}
            <path d="M16.5 30.5C20 33.5 24 35.5 26 37.5M47.5 30.5C44 33.5 40 35.5 38 37.5" stroke="#362e27" strokeWidth="1.1" strokeOpacity="0.65" />
            {/* Órbitas profundas irregulares */}
            <path d="M19 28C19.2 23.8 23.2 22.8 26.5 24.8C28.2 26.2 28 29.8 25.2 31.4C22 32.8 19 30.8 19 28Z" fill="#080708" stroke="#3f362e" strokeWidth="0.8" />
            <path d="M45 28C44.8 23.8 40.8 22.8 37.5 24.8C35.8 26.2 36 29.8 38.8 31.4C42 32.8 45 30.8 45 28Z" fill="#080708" stroke="#3f362e" strokeWidth="0.8" />
            {/* Fossa nasal anatômica */}
            <path d="M32 32.2L29.4 39.2L32 38.2L34.6 39.2L32 32.2Z" fill="#090809" />
            {/* Arcada dentária realista */}
            <path d="M23.8 45.2H40.2" stroke="#1c1714" strokeWidth="1.1" />
            <path d="M25.2 44.2V52.4M28.6 44.2V53.4M32 44.2V53.8M35.4 44.2V53.4M38.8 44.2V52.4" stroke="#221d19" strokeWidth="1.05" />
          </svg>
        );

      case "chifres_abismo":
        return (
          <svg {...common}>
            <defs>
              <linearGradient id={`${uid}-horn`} x1="12" y1="4" x2="28" y2="20" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#140d0e" />
                <stop offset="65%" stopColor="#35191d" />
                <stop offset="100%" stopColor="#564941" />
              </linearGradient>
              <radialGradient id={`${uid}-face`} cx="42%" cy="30%" r="74%">
                <stop offset="0%" stopColor="#2e292e" />
                <stop offset="55%" stopColor="#171418" />
                <stop offset="100%" stopColor="#08070a" />
              </radialGradient>
            </defs>
            <path d="M21 19C14.5 14.5 11.8 8.5 15.2 4.5C16.8 9.2 20.4 11.5 25.5 12.6" fill={`url(#${uid}-horn)`} stroke="#0a0809" strokeWidth="0.9" />
            <path d="M43 19C49.5 14.5 52.2 8.5 48.8 4.5C47.2 9.2 43.6 11.5 38.5 12.6" fill={`url(#${uid}-horn)`} stroke="#0a0809" strokeWidth="0.9" />
            <path
              d="M16.5 20.5C17 13.2 23.5 10 32 10C40.5 10 47 13.2 47.5 20.5L47 35C46.5 46.2 39.8 55.8 32 58C24.2 55.8 17.5 46.2 17 35L16.5 20.5Z"
              fill={`url(#${uid}-face)`}
              stroke="#070608"
              strokeWidth="0.95"
            />
            {/* Entalhes rituais finos em cinza-osso */}
            <path d="M32 14.5V26.5M27.5 19.2L32 23L36.5 19.2" stroke="#b9b09f" strokeOpacity="0.62" strokeWidth="1.05" strokeLinecap="round" />
            {/* Olhos estreitos afundados com brasa contida */}
            <path d="M20.2 27.6L28.8 30.2L21.4 31.8L20.2 27.6Z" fill="#050406" stroke="#641016" strokeWidth="0.7" />
            <path d="M43.8 27.6L35.2 30.2L42.6 31.8L43.8 27.6Z" fill="#050406" stroke="#641016" strokeWidth="0.7" />
            <circle cx="24.5" cy="29.9" r="1.05" fill="#9f161d" />
            <circle cx="39.5" cy="29.9" r="1.05" fill="#9f161d" />
            {/* Fissura inferior */}
            <path d="M24.5 44.5L32 48.2L39.5 44.5" stroke="#6e1118" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M27.5 44.5L28.5 47M32 45.8V48.5M36.5 44.5L35.5 47" stroke="#9e9688" strokeOpacity="0.55" strokeWidth="0.85" />
          </svg>
        );

      case "olho_cego":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-gauze`} cx="40%" cy="28%" r="72%">
                <stop offset="0%" stopColor="#cfc5b2" />
                <stop offset="58%" stopColor="#9c907d" />
                <stop offset="100%" stopColor="#463e34" />
              </radialGradient>
              <radialGradient id={`${uid}-bleed`} cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#3a0408" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#610a11" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#4a070c" stopOpacity="0" />
              </radialGradient>
              <clipPath id={`${uid}-clip`}>
                <path d="M15.5 17.5C16 10 22.8 5.8 32 5.8C41.2 5.8 48 10 48.5 17.5L48 35.5C47.5 47.2 40.5 57.2 32 58C23.5 57.2 16.5 47.2 16 35.5L15.5 17.5Z" />
              </clipPath>
            </defs>
            <path
              d="M15.5 17.5C16 10 22.8 5.8 32 5.8C41.2 5.8 48 10 48.5 17.5L48 35.5C47.5 47.2 40.5 57.2 32 58C23.5 57.2 16.5 47.2 16 35.5L15.5 17.5Z"
              fill={`url(#${uid}-gauze)`}
              stroke="#241e19"
              strokeWidth="0.95"
            />
            <g clipPath={`url(#${uid}-clip)`}>
              {/* Camadas sobrepostas de gaze suja */}
              <path d="M12 19L52 24.5V31.5L12 26V19Z" fill="#b4a792" stroke="#4b4238" strokeWidth="0.7" />
              <path d="M12 29.5L52 21V27.5L12 36V29.5Z" fill="#c9beaa" stroke="#4b4238" strokeWidth="0.7" />
              {/* Sangue infiltrado na trama da atadura */}
              <ellipse cx="32" cy="27.5" rx="10" ry="7.5" fill={`url(#${uid}-bleed)`} />
              <path d="M32 32.5V47.5M29.4 32L28.6 40.5M34.6 32L35.4 39.2" stroke="#4d070c" strokeWidth="1.2" strokeOpacity="0.82" strokeLinecap="round" />
            </g>
            <path d="M28.2 27.5C29.8 25.8 34.2 25.8 35.8 27.5C34.2 29.2 29.8 29.2 28.2 27.5Z" fill="#070506" />
            <circle cx="32" cy="27.5" r="0.95" fill="#9c141c" />
            <path d="M24.5 46.5H39.5" stroke="#241e19" strokeWidth="1.25" strokeLinecap="round" />
          </svg>
        );

      case "palhaco_macabro":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-chalk`} cx="40%" cy="26%" r="74%">
                <stop offset="0%" stopColor="#ded8cb" />
                <stop offset="56%" stopColor="#b3aa99" />
                <stop offset="88%" stopColor="#6d6457" />
                <stop offset="100%" stopColor="#2c2722" />
              </radialGradient>
            </defs>
            <path
              d="M15.5 18C16 10 22.8 5.8 32 5.8C41.2 5.8 48 10 48.5 18L48 35.5C47.5 47.2 40.5 57.2 32 58C23.5 57.2 16.5 47.2 16 35.5L15.5 18Z"
              fill={`url(#${uid}-chalk)`}
              stroke="#221e1b"
              strokeWidth="0.95"
            />
            {/* Maquiagem gasta e borrada */}
            <path d="M23.5 17.8L27.8 26.2L23.5 34.5L19.2 26.2L23.5 17.8Z" fill="#5e0b12" fillOpacity="0.85" />
            <path d="M40.5 17.8L44.8 26.2L40.5 34.5L36.2 26.2L40.5 17.8Z" fill="#18151a" fillOpacity="0.88" />
            <ellipse cx="23.5" cy="26.2" rx="2.6" ry="1.9" fill="#070607" />
            <ellipse cx="40.5" cy="26.2" rx="2.6" ry="1.9" fill="#070607" />
            <circle cx="40.5" cy="26.2" r="0.85" fill="#bfb6a6" fillOpacity="0.7" />
            {/* Nariz desgastado sombreado */}
            <ellipse cx="32" cy="34" rx="2.8" ry="2.4" fill="#630a11" stroke="#240608" strokeWidth="0.75" />
            {/* Sorriso pintado desbotado e fendido */}
            <path d="M18.8 41.2C23.6 49.5 40.4 49.5 45.2 41.2" stroke="#5d0b11" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.85" />
            <path d="M21 42.6C25.2 47.2 38.8 47.2 43 42.6" stroke="#0c090a" strokeWidth="1.2" strokeLinecap="round" />
            <path d="M25 8.5L26.5 16M39 50L36.5 55.5" stroke="#241c19" strokeWidth="0.75" strokeOpacity="0.65" />
          </svg>
        );

      case "costura_pele":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-hide`} cx="38%" cy="28%" r="74%">
                <stop offset="0%" stopColor="#a78e73" />
                <stop offset="56%" stopColor="#7c6650" />
                <stop offset="90%" stopColor="#46372a" />
                <stop offset="100%" stopColor="#211913" />
              </radialGradient>
            </defs>
            <path
              d="M15.8 17.5C16.2 10.2 22.8 6 32 6C41.2 6 47.8 10.2 48.2 17.5L49 36.8C48 47.6 40.5 56.8 32 57.6C23.5 56.8 16 47.6 15 36.8L15.8 17.5Z"
              fill={`url(#${uid}-hide)`}
              stroke="#1d1612"
              strokeWidth="0.95"
            />
            {/* Suturas cirúrgicas irregulares */}
            <path d="M32 6.5L31.4 25L32.8 39L31.8 57" stroke="#231410" strokeWidth="1.15" />
            <path d="M29.2 12.2L34.5 11.4M29.4 17.8L34.6 18.4M29.6 35.5L34.8 36.2M29.5 49.4L34.4 48.8" stroke="#18100d" strokeWidth="1.1" strokeLinecap="round" />
            <path d="M16 33.2L32 30.2L48.5 34" stroke="#450a0f" strokeWidth="0.95" strokeDasharray="2.5 2" />
            {/* Órbitas assimétricas */}
            <ellipse cx="23.2" cy="24.8" rx="3.9" ry="3.2" fill="#090707" stroke="#31241c" strokeWidth="0.9" />
            <path d="M36.5 23L44.5 27.2M44.2 22.8L36.8 27.4" stroke="#110c0b" strokeWidth="1.75" strokeLinecap="round" />
            {/* Boca suturada */}
            <path d="M21.5 43.6H42.5" stroke="#1a110e" strokeWidth="1.4" strokeLinecap="round" />
            <path d="M24.2 40.8V46.2M28.8 40.6V46.4M35.2 40.6V46.4M39.8 40.8V46.2" stroke="#49090e" strokeWidth="1.15" strokeLinecap="round" />
          </svg>
        );

      case "espelho_vazio":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-blank`} cx="36%" cy="24%" r="76%">
                <stop offset="0%" stopColor="#e3dfd7" />
                <stop offset="55%" stopColor="#b0aba1" />
                <stop offset="86%" stopColor="#656058" />
                <stop offset="100%" stopColor="#262422" />
              </radialGradient>
            </defs>
            <path
              d="M15.5 18C16 10 22.8 5.8 32 5.8C41.2 5.8 48 10 48.5 18L48 35.5C47.5 47.5 40.5 57.6 32 58.2C23.5 57.6 16.5 47.5 16 35.5L15.5 18Z"
              fill={`url(#${uid}-blank)`}
              stroke="#1f1d1d"
              strokeWidth="0.95"
            />
            {/* Fenda vertical quebrada profunda */}
            <path d="M32 7.2L30.2 21.8L34.2 31.2L29.8 42.2L32 56.5" stroke="#0b090a" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M32 10.5L30.6 22L33.8 31.2L30.2 42.2L32 53.5" stroke="#6b0a10" strokeWidth="0.95" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M30.2 21.8L25.5 24.5M34.2 31.2L39.2 30.2" stroke="#242020" strokeWidth="0.7" strokeOpacity="0.7" />
          </svg>
        );

      case "presa_noturna":
        return (
          <svg {...common}>
            <defs>
              <radialGradient id={`${uid}-obsidian`} cx="40%" cy="26%" r="74%">
                <stop offset="0%" stopColor="#312f36" />
                <stop offset="55%" stopColor="#17161c" />
                <stop offset="100%" stopColor="#070609" />
              </radialGradient>
            </defs>
            <path
              d="M15.5 19.5C16 11.2 22.8 6.5 32 6.5C41.2 6.5 48 11.2 48.5 19.5L48 35C47.5 45.8 40.5 56 32 57.8C23.5 56 16.5 45.8 16 35L15.5 19.5Z"
              fill={`url(#${uid}-obsidian)`}
              stroke="#070609"
              strokeWidth="0.95"
            />
            {/* Fendas oculares estreitas */}
            <path d="M18.8 25.2C22 22.8 26.2 23.2 28.5 26C25.8 27.6 21.6 27.4 18.8 25.2Z" fill="#060507" stroke="#5b1218" strokeWidth="0.7" />
            <path d="M45.2 25.2C42 22.8 37.8 23.2 35.5 26C38.2 27.6 42.4 27.4 45.2 25.2Z" fill="#060507" stroke="#5b1218" strokeWidth="0.7" />
            <circle cx="23.8" cy="25.5" r="1.05" fill="#a8161d" />
            <circle cx="40.2" cy="25.5" r="1.05" fill="#a8161d" />
            {/* Mandíbula escura com presas de osso envelhecido */}
            <path d="M18.8 37.5C23.5 40.8 40.5 40.8 45.2 37.5L42.4 48.8C37.8 52.6 26.2 52.6 21.6 48.8L18.8 37.5Z" fill="#2b070a" stroke="#100607" strokeWidth="0.9" />
            <path
              d="M21.5 39.2L24.6 47.4L28 40.2L32 46.8L36 40.2L39.4 47.4L42.5 39.2"
              fill="#cfc4b0"
              stroke="#191413"
              strokeWidth="0.8"
              strokeLinejoin="round"
            />
          </svg>
        );
    }
  },
);
