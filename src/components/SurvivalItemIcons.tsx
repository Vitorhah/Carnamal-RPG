import React from "react";
import type { SurvivalItemIconId } from "../types/survivalInventory";

export interface SurvivalItemIconProps {
  iconId: SurvivalItemIconId;
  className?: string;
}

/**
 * Ícones SVG autorais inspirados em survival horror clássico e dossiês do Carnamal.
 * Desenhados em viewBox horizontal/quadrado para rotacionar naturalmente em 90° na grade.
 */
export const SurvivalItemIconSvg: React.FC<SurvivalItemIconProps> = ({
  iconId,
  className = "",
}) => {
  switch (iconId) {
    case "knife":
      return (
        <svg viewBox="0 0 48 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 15.5L13.5 14L15.2 10L41 6.5C43 6.3 44.5 7.4 44.5 9.2C44.5 11.4 39.2 15.2 31.5 15.2H15.5L13.5 17.5L4 17.5V15.5Z"
            fill="currentColor"
            fillOpacity="0.14"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M14 9V18" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
          <path d="M19.5 12.2H36" stroke="currentColor" strokeWidth="1.1" opacity="0.65" />
        </svg>
      );

    case "pistol":
      return (
        <svg viewBox="0 0 36 32" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 9H28.5V14.5H20.5L18 18.5H13.5L10.5 27H5.2L8.2 16.5H5V9Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="17.5" cy="11.8" r="2.6" stroke="currentColor" strokeWidth="1.2" opacity="0.85" />
          <path d="M13 15.5H16.5V18.8" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
          <path d="M28.5 10.5H31.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      );

    case "shotgun":
      return (
        <svg viewBox="0 0 60 28" fill="none" className={className} aria-hidden="true">
          <path
            d="M4 17.5L13.5 12.2H55.5V15.2H27.5L23.5 18.2H16L8.5 23.2L4 17.5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M31 15.4H45.5V17.8H31V15.4Z" fill="currentColor" fillOpacity="0.35" stroke="currentColor" strokeWidth="1.1" />
          <path d="M21 15.2V18.2" stroke="currentColor" strokeWidth="1.2" />
          <path d="M24 9.5H55.5" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
        </svg>
      );

    case "axe":
      return (
        <svg viewBox="0 0 56 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 13.5H45V16.5H5V13.5Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M36 5H47.5L51 12.2L45.5 19.5C41.5 18.6 38.2 16.5 36 13.5V5Z"
            fill="currentColor"
            fillOpacity="0.24"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M47 7L49.5 12.2L45.2 17.8" stroke="currentColor" strokeWidth="1.1" opacity="0.8" />
        </svg>
      );

    case "crowbar":
      return (
        <svg viewBox="0 0 56 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M7.5 18.5C5.2 18.5 4 16.8 4 14.5C4 11.2 6.8 9.2 10.5 9.2H42.5L49 5.5L52 8.2L45 12.8H11C8.8 12.8 8 13.8 8 15.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "canned_food":
      return (
        <svg viewBox="0 0 44 24" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="4.5" width="30" height="15" rx="1" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 9.5H37M7 14.5H37" stroke="currentColor" strokeWidth="1.1" opacity="0.6" />
          <path d="M16 4.5V19.5M28 4.5V19.5" stroke="currentColor" strokeWidth="1.1" opacity="0.45" />
          <circle cx="22" cy="12" r="2.1" fill="currentColor" opacity="0.85" />
        </svg>
      );

    case "ration_bar":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4" y="6.5" width="16" height="11" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.5" />
          <path d="M9.5 6.5V17.5M14.5 6.5V17.5M4 12H20" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
        </svg>
      );

    case "canteen":
      return (
        <svg viewBox="0 0 24 40" fill="none" className={className} aria-hidden="true">
          <rect x="9.5" y="3.5" width="5" height="4" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M8.5 8H15.5L18.5 14V31C18.5 33.8 15.8 36 12 36C8.2 36 5.5 33.8 5.5 31V14L8.5 8Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M6.5 23.5H17.5" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
          <path d="M12 15.5L14.5 19.5C14.8 20.6 13.7 21.8 12 21.8C10.3 21.8 9.2 20.6 9.5 19.5L12 15.5Z" fill="currentColor" opacity="0.85" />
        </svg>
      );

    case "water_bottle":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="9.5" y="2.5" width="5" height="3" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M9.5 5.5H14.5L16.5 9V20.5H7.5V9L9.5 5.5Z"
            fill="currentColor"
            fillOpacity="0.15"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M8 13.5H16" stroke="currentColor" strokeWidth="1.3" opacity="0.75" />
        </svg>
      );

    case "hot_meal":
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M5.5 15.5H26.5C26.5 21.5 22 25.5 16 25.5C10 25.5 5.5 21.5 5.5 15.5Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.6" />
          <path d="M9.5 26.5H22.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
          <path d="M11 6.5C10 8.5 12 9.8 11 12M16 5.5C15 7.5 17 8.8 16 11M21 6.5C20 8.5 22 9.8 21 12" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
        </svg>
      );

    case "medkit":
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M12 8V5.5H20V8" stroke="currentColor" strokeWidth="1.5" />
          <rect x="4.5" y="8" width="23" height="18" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <path d="M16 12V22M11 17H21" stroke="currentColor" strokeWidth="2.6" strokeLinecap="square" />
        </svg>
      );

    case "bandage":
      return (
        <svg viewBox="0 0 44 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="6.5" width="34" height="11" rx="2" fill="currentColor" fillOpacity="0.15" stroke="currentColor" strokeWidth="1.5" />
          <rect x="16" y="6.5" width="12" height="11" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="19.5" cy="10.2" r="0.9" fill="currentColor" />
          <circle cx="24.5" cy="10.2" r="0.9" fill="currentColor" />
          <circle cx="19.5" cy="13.8" r="0.9" fill="currentColor" />
          <circle cx="24.5" cy="13.8" r="0.9" fill="currentColor" />
        </svg>
      );

    case "pills":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="4" width="10" height="3.2" stroke="currentColor" strokeWidth="1.4" />
          <rect x="6" y="7.5" width="12" height="13" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 11V17M9 14H15" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      );

    case "herb":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 20V7M12 14C8.2 14 5.5 11.4 5.5 7.5C9.2 7.5 12 10 12 14ZM12 11.5C15.8 11.5 18.5 8.9 18.5 5C14.8 5 12 7.5 12 11.5Z"
            fill="currentColor"
            fillOpacity="0.18"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case "flashlight":
      return (
        <svg viewBox="0 0 44 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 8.5H27L33.5 5.5H39V18.5H33.5L27 15.5H5V8.5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <rect x="14" y="10" width="4" height="2" fill="currentColor" />
          <path d="M39 8.5L42.5 7M39 12H43M39 15.5L42.5 17" stroke="currentColor" strokeWidth="1.3" opacity="0.8" />
        </svg>
      );

    case "lighter":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3.2C14.2 5.4 14.5 7.6 12 8.8C9.5 7.6 9.8 5.4 12 3.2Z" fill="currentColor" opacity="0.85" />
          <rect x="7" y="10" width="10" height="10.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M7 13H17" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
        </svg>
      );

    case "lockpick":
      return (
        <svg viewBox="0 0 44 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="10" width="14" height="4" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.4" />
          <path d="M19 12H36L39 8.5M32 12L34.5 15.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
          <path d="M8 17.5H30L33 19.5" stroke="currentColor" strokeWidth="1.3" opacity="0.7" />
        </svg>
      );

    case "radio":
      return (
        <svg viewBox="0 0 24 40" fill="none" className={className} aria-hidden="true">
          <path d="M8 3.5V12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="square" />
          <rect x="5.5" y="12" width="13" height="24" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <rect x="8" y="15.5" width="8" height="5" stroke="currentColor" strokeWidth="1.1" />
          <path d="M8 25H16M8 28.5H16M8 32H16" stroke="currentColor" strokeWidth="1.2" opacity="0.7" />
        </svg>
      );

    case "ammo":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M7 19V9.5L8.5 5.5L10 9.5V19H7Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.3" />
          <path d="M14 19V9.5L15.5 5.5L17 9.5V19H14Z" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5.5 19H18.5" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      );

    case "battery":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="3.5" width="6" height="2.2" fill="currentColor" />
          <rect x="6.5" y="6" width="11" height="14.5" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12.5 9.5L9.8 13.5H12.2L11.5 17L14.2 13H11.8L12.5 9.5Z" fill="currentColor" />
        </svg>
      );

    case "candle":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3C13.8 5 13.8 7 12 8C10.2 7 10.2 5 12 3Z" fill="currentColor" />
          <rect x="8.5" y="9.5" width="7" height="11" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6.5 20.5H17.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
        </svg>
      );

    case "wood":
      return (
        <svg viewBox="0 0 44 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M5 7H35L39 10.5V17H9L5 13.5V7Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M5 12H35L39 15" stroke="currentColor" strokeWidth="1.2" opacity="0.75" />
          <path d="M12 7L15 10.5M23 7L26 10.5M35 7V17" stroke="currentColor" strokeWidth="1.15" opacity="0.65" />
          <path d="M10.5 14.5H28.5" stroke="currentColor" strokeWidth="1.1" opacity="0.55" />
          <circle cx="37" cy="12" r="1.2" fill="currentColor" opacity="0.85" />
        </svg>
      );

    case "scrap":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 7.5L13.5 4.5L19.5 9.5L17.5 18.5L7.5 19.5L4.5 14V7.5Z"
            fill="currentColor"
            fillOpacity="0.16"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M12 7.5V9.2M12 14.8V16.5M7.5 12H9.2M14.8 12H16.5"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="square"
          />
          <circle cx="7.6" cy="9.2" r="0.9" fill="currentColor" opacity="0.8" />
          <circle cx="15.4" cy="15.8" r="0.9" fill="currentColor" opacity="0.8" />
        </svg>
      );

    case "key":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="8" cy="12" r="3.6" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.6" />
          <path d="M11.6 12H20.5M17.2 12V15.5M20 12V14.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
        </svg>
      );

    case "cassette":
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="3.5" y="6" width="17" height="12" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="8.5" cy="11.5" r="2" stroke="currentColor" strokeWidth="1.2" />
          <circle cx="15.5" cy="11.5" r="2" stroke="currentColor" strokeWidth="1.2" />
          <path d="M7.5 18L9 15H15L16.5 18" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );

    case "document":
      return (
        <svg viewBox="0 0 44 24" fill="none" className={className} aria-hidden="true">
          <path d="M6 4.5H17L19.5 7H38V19.5H6V4.5Z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          <path d="M11 11.5H33M11 15H26" stroke="currentColor" strokeWidth="1.3" opacity="0.75" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="4.5" y="5.5" width="15" height="13" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.5" />
          <path d="M4.5 10.5H19.5M12 5.5V10.5" stroke="currentColor" strokeWidth="1.3" opacity="0.75" />
        </svg>
      );
  }
};
