import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from "react";
import {
  Menu,
  X,
  Edit2,
  Trash2,
  Minus,
  Plus,
  Dices,
  Maximize,
  FileText,
  Music,
  RotateCcw,
  Ghost,
  Copy,
  Cloud,
  CloudOff,
  Zap,
  Users,
  User,
  Radio,
  RefreshCw,
  ArrowLeft,
  Eye,
  EyeOff,
} from "lucide-react";
import { supabase, supabaseUrl, supabaseAnonKey } from "./lib/supabase";
import { MusicSync, PlaybackState, Track } from "./services/musicSync";
import { useHandoutsSync } from "./services/useHandoutsSync";
import { PasswordAuthModal } from "./components/PasswordAuthModal";
import { ModeTransitionEffect } from "./components/ModeTransitionEffect";
import { StatMathInput } from "./components/StatMathInput";
import { QuickDiceSection } from "./components/QuickDiceSection";
import { RollingTerminal } from "./components/RollingTerminal";
import { FormulaShortcutsSection } from "./components/FormulaShortcutsSection";
import { NavigationSidebar } from "./components/NavigationSidebar";
import { clearMessages } from "./components/chat/chatStorage";
import { HandoutNotificationToast } from "./components/HandoutNotificationToast";
import { RollNotificationToast, RollToastData } from "./components/RollNotificationToast";
import { SheetHud } from "./components/SheetHud";
import { LazyModuleBoundary } from "./components/LazyModuleBoundary";
import { isSystemRecordId } from "./utils/handoutsLogic";
import {
  areStatusEffectsEqual,
  EMPTY_STATUS_EFFECTS,
  StatusEffect,
} from "./utils/statusEffects";
import {
  evaluateDiceFormula,
  getDefaultAttributeRollFormula,
  normalizeCustomFormulas,
  CustomRollFormula,
  canSelectExtraSheetForRoll,
  resolveRollActiveFichaId,
} from "./utils/diceFormula";
import {
  isOcultistaSheetName,
  shouldAutoSyncMainSheet,
  shouldAutoSyncExtraSheet,
  findOcultistaPlayerRecordIds,
} from "./utils/sheetSync";
import {
  CARNAMAL_DICE_OPTIONS,
  isDefaultStatusKey,
  isDiceStatusKey,
  normalizeCarnamalDie,
  canRemoveStatusVariable,
  canRenameStatusVariable,
  sanitizeCarnamalVariables,
} from "./utils/statusVariables";
import {
  normalizeEpValue,
  protectPlayerEpOnSave,
  resolveMasterEpUpdate,
} from "./utils/epLogic";
import {
  getAttributeLimitForLevel,
  getAttributeLimitForStat,
  isAttributeOverLimit,
  migrateSheetForLevelSystem,
  normalizeLevel,
  parseAndValidateLevelChange,
  protectPlayerLevelOnSave,
  resolveAttributeUpdateWithProfile,
  resolveMasterLevelUpdate,
} from "./utils/levelSystem";
import {
  CharacterProfileId,
  DEFAULT_CHARACTER_PROFILE,
  getProfileBonusEntries,
  getProfileBonusForStat,
  getProfileDefinition,
  isCharacterProfileId,
  normalizeCharacterProfile,
} from "./utils/profiles";
import {
  buildPlayersRevisionSignature,
  createVisibilityPoller,
} from "./utils/visibilityPolling";
import {
  isValidModeConfigPayload,
  isValidTargetBroadcastPayload,
  sanitizeImportedSheetJson,
  sanitizeRollHistoryHtml,
} from "./utils/security";
import { UltimoSuspiroMinigameModal } from "./components/UltimoSuspiroMinigameModal";
import { PdiSection } from "./components/PdiSection";
import { PdiEditorModal } from "./components/PdiEditorModal";
import {
  PROFILE_THEME_MAP,
  ProfileSymbolIcon,
} from "./components/CharacterProfileButton";
import { ProfileSelectorModal } from "./components/ProfileSelectorModal";
import { RitualsSection } from "./components/RitualsSection";
import { UseRitualModal } from "./components/UseRitualModal";
import {
  CreatureRichInlineText,
  CreatureRichText,
  CreatureRichTextQuickBar,
} from "./components/CreatureRichText";
import { stripCreatureRichTextForPreview } from "./utils/creatureRichText";
import {
  RITUAL_TEST_FORMULA,
  RitualItem,
  RitualTestOutcome,
  createDefaultRitual,
  evaluateRitualTestOutcome,
  getRitualAffiliationDefinition,
  getRitualCapacityState,
  normalizeRitualAffiliations,
  normalizeRitualCost,
  normalizeRitualDifficulty,
  normalizeRitualLevel,
  normalizeRituals,
} from "./utils/rituals";
import {
  InitiativeFilterState,
  createInitialInitiativeFilterState,
  reconcileInitiativeSelection,
  rollFilteredInitiatives,
} from "./utils/initiativeFilter";
import {
  DEFAULT_PDIS,
  PdiItem,
  getActivePdiBadgesForStat,
  normalizePdis,
  protectPlayerPdisOnSave,
  removePdiItem,
  togglePdiActive,
  upsertPdiItem,
} from "./utils/pdi";
import {
  advanceUltimoSuspiroTurn,
  applySurvivalTestResult,
  canCharacterAct,
  CoinSide,
  createDefaultUltimoSuspiroState,
  extractVitAttribute,
  formatUltimoSuspiroNotification,
  normalizeUltimoSuspiroState,
  protectUltimoSuspiroOnSave,
  reconcileHpChangeForUltimoSuspiro,
  resolveLastChanceCoinFlip,
  resolveMasterFinalizeDeath,
  resolveMasterRevive,
  UltimoSuspiroEventType,
  UltimoSuspiroRollSummary,
  UltimoSuspiroState,
} from "./utils/ultimoSuspiro";
import { useMinigamesSync } from "./services/useMinigamesSync";
import {
  useMasterDataPushSync,
  type DataPushFadePhase,
} from "./services/useMasterDataPushSync";
import {
  MODE_FADE_HOLD_AFTER_SWAP_MS,
  MODE_FADE_OUT_CLEANUP_MS,
  MODE_FADE_SWAP_DELAY_MS,
  resolveActiveGameMode,
  resolveModeTransitionAction,
} from "./utils/modeTransition";
import { useMasterLibrarySync } from "./services/useMasterLibrarySync";
import { useSceneDirectorSync } from "./services/useSceneDirectorSync";
import { useTabletopThemeSync } from "./services/useTabletopThemeSync";
import { useSessionUtilitiesSync } from "./services/useSessionUtilitiesSync";
import { useDayCycleSync } from "./services/useDayCycleSync";
import { useBaseAccessSync } from "./services/useBaseAccessSync";
import { useBaseStateSync } from "./services/useBaseStateSync";
import { getDayCycleTotalMinutes } from "./utils/dayCycle";
import { ensureBaseTag, hasBaseTag, removeBaseTag } from "./utils/baseAccess";
import {
  BASE_REGULATED_TEMPERATURE_C,
  applyDayCycleToBaseState,
  consumeInventoryBaseResources,
  countInventoryBaseResources,
  getWaterBottleCatalogTemplate,
  isPlayerTemperatureRegulatedByBase,
} from "./utils/baseSystem";
import { resolveEffectiveBranding } from "./utils/tabletopCustomization";
import { PlayerSceneOverlayBar } from "./components/PlayerSceneOverlayBar";
import { DayCycleCornerBadge } from "./components/DayCycleCornerBadge";
import { TemperatureIndicator } from "./components/TemperatureIndicator";
import { SurvivalBarsDropdown } from "./components/SurvivalBarsDropdown";
import { BaseAccessRequestModal } from "./components/BaseAccessRequestModal";
import { BaseAccessRequestToast } from "./components/BaseAccessRequestToast";
import { BaseView } from "./components/BaseView";
import {
  SurvivalDailyCheckModal,
  type DailySurvivalRollDisplayResult,
} from "./components/SurvivalDailyCheckModal";
import {
  SURVIVAL_RULES_REFERENCE,
  adjustSurvivalBarValue,
  applyDayCycleElapsedToSurvivalBars,
  createDefaultSurvivalBarsState,
  formatSurvivalDecaySummary,
  getSurvivalTestFormula,
  normalizeSurvivalBarsState,
  reconcileSurvivalRecovery,
  resolveDailySurvivalCheckRoll,
} from "./utils/survivalBars";
import type { SurvivalBarKind, SurvivalBarsState } from "./types/survivalBars";
import { SurvivalInventorySection } from "./components/SurvivalInventorySection";
import { SurvivalChestHudModal } from "./components/SurvivalChestHudModal";
import { useSurvivalChestSync } from "./services/useSurvivalChestSync";
import {
  addItemToSurvivalInventory,
  createDefaultSurvivalInventoryState,
  normalizeSurvivalInventoryState,
  updateItemQuantityInSurvivalInventory,
} from "./utils/survivalInventory";
import type {
  SurvivalInventoryItem,
  SurvivalInventoryState,
} from "./types/survivalInventory";
import type { MasterTabId } from "./components/MasterHeaderBar";
import type { NarrativeScene, SceneBackgroundPayload } from "./types/sceneDirector";
import type { SoundBoardEffect } from "./utils/soundBoard";
import {
  SCENE_BACKGROUND_LOCAL_KEY,
  SCENE_BACKGROUND_RECORD_ID,
  buildExecutionSchedule,
  clampBlackoutHoldSec,
  clampFadeTransitionSec,
  clampOstFadeOutSec,
  detectBackgroundMediaType,
  normalizeBlackoutEasingDirection,
  normalizeBlackoutEasingStyle,
  normalizeSceneBackgroundPayload,
  normalizeSceneFadeCuePayload,
  resolveFadeEasingCss,
  type SceneFadeCuePayload,
} from "./utils/sceneBuilder";
import { PlayerDataPushFadeOverlay } from "./components/PlayerDataPushFadeOverlay";
import { MaskActiveBackground } from "./components/MaskActiveBackground";
import { SheetMasksSection } from "./components/SheetMasksSection";
import { MaskTabIcon } from "./components/MaskIcons";
import { useMasksSync } from "./services/useMasksSync";
import {
  applyMaskTransitionToSheetState,
  buildActiveMaskAsPdiItem,
  createDefaultMaskState,
  getAvailableMasksForSheet,
  normalizeCharacterMaskState,
  reconcileSheetMaskWithCatalog,
  resolveActiveMaskRituals,
  resolveActiveMaskSkills,
} from "./utils/masks";
import { ConfettiCelebrationOverlay } from "./components/utilities/ConfettiCelebrationOverlay";
import {
  applyMasterDataToSheetState,
  summarizeMasterPush,
} from "./utils/masterDataPush";
import {
  playDiceRollSound,
  unlockDiceAudioContext,
} from "./utils/diceSound";
import { usePlayerSettings } from "./hooks/usePlayerSettings";
import { useWakeLock } from "./hooks/useWakeLock";
import { PlayerSettingsView } from "./components/PlayerSettingsView";
import { GameMode, GameModeConfig, HandoutItem } from "./types";
import { DEMOLOGIA_LOGO_URL } from "./constants/branding";
import { MotionConfig, AnimatePresence } from "motion/react";
import {
  MotionModalBackdrop,
  MotionSheetPanel,
  MotionAccordion,
  MotionTabSwitch,
} from "./components/MotionPrimitives";

const MasterHeaderBar = React.lazy(() =>
  import("./components/MasterHeaderBar").then((m) => ({ default: m.MasterHeaderBar }))
);
const MasterOstPanel = React.lazy(() =>
  import("./components/MasterOstPanel").then((m) => ({ default: m.MasterOstPanel }))
);
const MasterPlayersView = React.lazy(() =>
  import("./components/MasterPlayersView").then((m) => ({ default: m.MasterPlayersView }))
);
const MasterGameModeModal = React.lazy(() =>
  import("./components/MasterGameModeModal").then((m) => ({ default: m.MasterGameModeModal }))
);
const MasterUtilitiesView = React.lazy(() =>
  import("./components/MasterUtilitiesView").then((m) => ({ default: m.MasterUtilitiesView }))
);
const MasterDaysView = React.lazy(() =>
  import("./components/MasterDaysView").then((m) => ({ default: m.MasterDaysView }))
);
const MasterLibraryView = React.lazy(() =>
  import("./components/MasterLibraryView").then((m) => ({ default: m.MasterLibraryView }))
);
const MasterSceneDirectorView = React.lazy(() =>
  import("./components/MasterSceneDirectorView").then((m) => ({
    default: m.MasterSceneDirectorView,
  }))
);
const MasterCustomizationView = React.lazy(() =>
  import("./components/MasterCustomizationView").then((m) => ({
    default: m.MasterCustomizationView,
  }))
);
const MasterCreationsView = React.lazy(() =>
  import("./components/MasterCreationsView").then((m) => ({
    default: m.MasterCreationsView,
  }))
);
const MasterMasksView = React.lazy(() =>
  import("./components/MasterMasksView").then((m) => ({
    default: m.MasterMasksView,
  }))
);
const CadernoDeCampoView = React.lazy(() =>
  import("./components/CadernoDeCampoView").then((m) => ({ default: m.CadernoDeCampoView }))
);
const SupabaseDiagnosticPanel = React.lazy(() =>
  import("./components/SupabaseDiagnosticPanel").then((m) => ({
    default: m.SupabaseDiagnosticPanel,
  }))
);
const TabletopGrid = React.lazy(() =>
  import("./components/TabletopGrid").then((m) => ({ default: m.TabletopGrid }))
);
const ChatContainer = React.lazy(() =>
  import("./components/chat/ChatContainer").then((m) => ({ default: m.ChatContainer }))
);
const HandoutsView = React.lazy(() =>
  import("./components/HandoutsView").then((m) => ({ default: m.HandoutsView }))
);
const HandoutViewerModal = React.lazy(() =>
  import("./components/HandoutViewerModal").then((m) => ({ default: m.HandoutViewerModal }))
);
const PlayerMinigameOverlay = React.lazy(() =>
  import("./components/minigames/PlayerMinigameOverlay").then((m) => ({
    default: m.PlayerMinigameOverlay,
  }))
);
const MasterMinigameNotificationToast = React.lazy(() =>
  import("./components/minigames/MasterMinigameNotificationToast").then((m) => ({
    default: m.MasterMinigameNotificationToast,
  }))
);
const PlayerPauseOverlay = React.lazy(() =>
  import("./components/utilities/PlayerPauseOverlay").then((m) => ({
    default: m.PlayerPauseOverlay,
  }))
);
const PlayerPollModal = React.lazy(() =>
  import("./components/utilities/PlayerPollModal").then((m) => ({
    default: m.PlayerPollModal,
  }))
);

const MestreStatInput = StatMathInput;

const TypewriterText = ({ text, className, style, speed = 50 }: { text: string, className?: string, style?: any, speed?: number }) => {
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    setDisplayedText("");
    if (!text) return;
    
    let i = 0;
    const interval = setInterval(() => {
      setDisplayedText(text.substring(0, i + 1));
      i++;
      if (i >= text.length) clearInterval(interval);
    }, speed);
    
    return () => clearInterval(interval);
  }, [text, speed]);

  return <span className={className} style={{...style, display: 'inline-block'}}>{displayedText}</span>;
}

const isVideoBackground = (url: string | null | undefined): boolean => {
  if (!url) return false;
  return (
    url.startsWith("data:video/") ||
    url.endsWith(".mp4") ||
    url.toLowerCase().includes(".mp4") ||
    url.toLowerCase().includes(".webm")
  );
};

export const calculateMaxStats = (variables: Record<string, number | string> = {}) => {
  const findVal = (name: string): number => {
    const entry = Object.entries(variables).find(
      ([k]) => k.trim().toUpperCase() === name.toUpperCase()
    );
    if (entry !== undefined) {
      const parsed = Number(entry[1]);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  const vit = findVal("VIT");
  const agl = findVal("AGL");
  const san = findVal("SAN");

  const hpMax = Math.max(1, 20 + vit * 6);
  const peMax = Math.max(0, 5 + agl * 3 + san * 2);
  const smMax = Math.max(1, 30 + san * 4);

  return { hpMax, peMax, smMax, vit, agl, san };
};

const defaultInitialVariables: Record<string, number | string> = {
  VIT: 1,
  SAN: 1,
  OCU: 1,
  FS: "1d4",
  MT: "1d4",
};
const defaultInitialMax = calculateMaxStats(defaultInitialVariables);

const defaultState = {
  name: "Ocultista",
  hp: { current: defaultInitialMax.hpMax, max: defaultInitialMax.hpMax },
  pe: { current: defaultInitialMax.peMax, max: defaultInitialMax.peMax },
  sm: { current: defaultInitialMax.smMax, max: defaultInitialMax.smMax },
  ep: 0,
  lv: 1,
  autoMaxStats: true,
  variables: defaultInitialVariables,
  skills: [
    {
      id: 1,
      name: "JANE!",
      cost: 4,
      desc: "Aumenta em +1 a FOR dos aliados",
      test: "1d20+OCU",
      damage: "",
      testVar: "",
      damageVar: "",
    },
    {
      id: 2,
      name: "SMEELS",
      cost: 1,
      desc: "Ataque básico",
      test: "1d20+OCU",
      damage: "1d8+FOR",
      testVar: "",
      damageVar: "",
    },
  ],
  tributo: {
    name: "Sinfonia de Robert",
    desc: "Tributo capaz de tornar sinfonias e músicas em ataques e sensações.",
    passivo: "",
    ativo: "",
  },
  inventory: ["", "", "", "", "", ""],
  history: [] as string[],
  statusEffects: EMPTY_STATUS_EFFECTS,
  customFormulas: [] as CustomRollFormula[],
  ultimoSuspiro: createDefaultUltimoSuspiroState(),
  pdis: DEFAULT_PDIS,
  rituals: [] as RitualItem[],
  survival: createDefaultSurvivalBarsState(),
  survivalInventory: createDefaultSurvivalInventoryState(),
  profile: DEFAULT_CHARACTER_PROFILE as CharacterProfileId,
  tags: [] as string[],
  isInBase: false,
  maskState: createDefaultMaskState(),
};

export default function App() {
  const [mainState, setMainState] = useState(() => {
    try {
      const item = localStorage.getItem("rpgSheetState");
      if (item) {
        const parsed = JSON.parse(item);
        if (parsed && parsed.customFormulas === undefined) {
          try {
            const legacy = localStorage.getItem("op_custom_formula_shortcuts");
            if (legacy) {
              parsed.customFormulas = normalizeCustomFormulas(JSON.parse(legacy));
            }
          } catch {}
        }
        const hydratedVars = sanitizeCarnamalVariables(parsed?.variables);
        const hydratedHpCurrent = parsed?.hp?.current ?? parsed?.hpCurrent ?? defaultInitialMax.hpMax;
        const normalizedUs = normalizeUltimoSuspiroState(parsed?.ultimoSuspiro, hydratedHpCurrent);
        const normalizedProfile = normalizeCharacterProfile(parsed?.profile);
        const hydratedPdis = normalizePdis(
          Array.isArray(parsed?.pdis) ? parsed.pdis : parsed?.pericias,
          [],
        );
        return {
          ...parsed,
          variables: hydratedVars,
          hp: {
            current: normalizedUs.status === "dead" ? 0 : hydratedHpCurrent,
            max: parsed?.hp?.max ?? parsed?.hpMax ?? defaultInitialMax.hpMax,
          },
          ep: normalizeEpValue(parsed?.ep, 0),
          lv: normalizeLevel(
            parsed?.lv,
            hydratedVars,
            isCharacterProfileId(parsed?.profile) ? normalizedProfile : undefined,
          ),
          profile: normalizedProfile,
          ultimoSuspiro: normalizedUs,
          pdis: hydratedPdis,
          rituals: normalizeRituals(parsed?.rituals),
          survival: normalizeSurvivalBarsState(parsed?.survival),
          survivalInventory: normalizeSurvivalInventoryState(
            parsed?.survivalInventory,
            parsed?.inventory,
          ),
          tags: Array.isArray(parsed?.tags)
            ? parsed.tags.filter((t: unknown): t is string => typeof t === "string")
            : [],
          isInBase: Boolean(parsed?.isInBase) || hasBaseTag(parsed?.tags),
          maskState: normalizeCharacterMaskState(parsed?.maskState),
        };
      }
      return defaultState;
    } catch {
      return defaultState;
    }
  });
  const authoritativeEpRef = useRef<number>(normalizeEpValue(mainState?.ep, 0));
  const authoritativeLvRef = useRef<number>(
    normalizeLevel(mainState?.lv, mainState?.variables, mainState?.profile),
  );
  const authoritativeUltimoSuspiroRef = useRef<UltimoSuspiroState>(
    normalizeUltimoSuspiroState(mainState?.ultimoSuspiro, mainState?.hp?.current),
  );
  const authoritativePdisRef = useRef<PdiItem[]>(
    normalizePdis(mainState?.pdis, []),
  );
  const seenUltimoSuspiroEventsRef = useRef<Set<string>>(new Set());
  const [isUltimoSuspiroModalOpen, setIsUltimoSuspiroModalOpen] = useState(false);
  const [isPdiModalOpen, setIsPdiModalOpen] = useState(false);
  const [editingPdiItem, setEditingPdiItem] = useState<PdiItem | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const [extraFichas, setExtraFichas] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem("local_extra_fichas");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed.map((f: any) => {
            const prof = normalizeCharacterProfile(f?.profile);
            const cleanVars = sanitizeCarnamalVariables(f?.variables);
            return {
              ...f,
              variables: cleanVars,
              profile: prof,
              lv: normalizeLevel(
                f?.lv,
                cleanVars,
                isCharacterProfileId(f?.profile) ? prof : undefined,
              ),
              ultimoSuspiro: normalizeUltimoSuspiroState(
                f?.ultimoSuspiro,
                f?.hp?.current ?? f?.hpCurrent ?? defaultInitialMax.hpMax,
              ),
              pdis: normalizePdis(
                Array.isArray(f?.pdis) ? f.pdis : f?.pericias,
                [],
              ),
              rituals: normalizeRituals(f?.rituals),
              survival: normalizeSurvivalBarsState(f?.survival),
              survivalInventory: normalizeSurvivalInventoryState(
                f?.survivalInventory,
                f?.inventory,
              ),
              maskState: normalizeCharacterMaskState(f?.maskState),
            };
          });
        }
      }
    } catch (e) {}
    return [];
  });
  const extraFichasSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const extraFichasLatestRef = useRef<any[]>(extraFichas);
  useEffect(() => {
    extraFichasLatestRef.current = extraFichas;
    if (extraFichasSaveTimerRef.current) clearTimeout(extraFichasSaveTimerRef.current);
    extraFichasSaveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem("local_extra_fichas", JSON.stringify(extraFichas));
      } catch (e) {}
    }, 250);
    return () => {
      if (extraFichasSaveTimerRef.current) clearTimeout(extraFichasSaveTimerRef.current);
    };
  }, [extraFichas]);

  const [isMestreAuth, setIsMestreAuth] = useState(false);
  const [activeFichaId, setActiveFichaId] = useState("main"); // 'main' or the ID of an extra ficha

  useEffect(() => {
    if (!isMestreAuth && activeFichaId !== "main") {
      setActiveFichaId("main");
    }
  }, [isMestreAuth, activeFichaId]);

  const effectiveActiveFichaId = resolveRollActiveFichaId(isMestreAuth, activeFichaId);

  const rawState =
    effectiveActiveFichaId === "main"
      ? mainState
      : extraFichas.find((f) => f.id === effectiveActiveFichaId) || mainState;

  const stableUltimoSuspiro = useMemo(
    () =>
      normalizeUltimoSuspiroState(
        rawState.ultimoSuspiro,
        rawState.hp?.current ?? rawState.hpCurrent ?? defaultState.hp.current,
      ),
    [rawState.ultimoSuspiro, rawState.hp?.current, rawState.hpCurrent],
  );

  const state = {
    ...defaultState,
    ...rawState,
    hp: {
      current:
        rawState.hp?.current ??
        rawState.hpCurrent ??
        defaultState.hp.current,
      max: rawState.hp?.max ?? rawState.hpMax ?? defaultState.hp.max,
    },
    pe: {
      current:
        rawState.pe?.current ??
        rawState.peCurrent ??
        defaultState.pe.current,
      max: rawState.pe?.max ?? rawState.peMax ?? defaultState.pe.max,
    },
    sm: {
      current:
        rawState.sm?.current ??
        rawState.smCurrent ??
        rawState.san?.current ??
        defaultState.sm.current,
      max:
        rawState.sm?.max ??
        rawState.smMax ??
        rawState.san?.max ??
        defaultState.sm.max,
    },
    ep: normalizeEpValue(rawState.ep, 0),
    profile: normalizeCharacterProfile(rawState.profile),
    lv: normalizeLevel(
      rawState.lv,
      rawState.variables || defaultState.variables,
      normalizeCharacterProfile(rawState.profile),
    ),
    variables: rawState.variables || defaultState.variables,
    skills: rawState.skills || defaultState.skills,
    inventory: rawState.inventory || defaultState.inventory,
    history: rawState.history || defaultState.history,
    tributo: rawState.tributo || defaultState.tributo,
    statusEffects: Array.isArray(rawState.statusEffects)
      ? rawState.statusEffects
      : EMPTY_STATUS_EFFECTS,
    customFormulas: normalizeCustomFormulas(rawState.customFormulas),
    ultimoSuspiro: stableUltimoSuspiro,
    pdis: normalizePdis(rawState.pdis, []),
    rituals: normalizeRituals(rawState.rituals),
    survival: normalizeSurvivalBarsState(rawState.survival),
    survivalInventory: normalizeSurvivalInventoryState(
      rawState.survivalInventory,
      rawState.inventory,
    ),
    maskState: normalizeCharacterMaskState(rawState.maskState),
  };

  const setState = (updater: any) => {
    if (effectiveActiveFichaId === "main") {
      setMainState((prev: any) => {
        const next = typeof updater === "function" ? updater(prev) : updater;
        const guardedEp = protectPlayerEpOnSave(
          next,
          authoritativeEpRef.current,
          isMestreAuth,
        );
        const guardedLv = protectPlayerLevelOnSave(
          guardedEp,
          authoritativeLvRef.current,
          isMestreAuth,
        );
        const guardedUs = protectUltimoSuspiroOnSave(
          guardedLv,
          authoritativeUltimoSuspiroRef.current,
          isMestreAuth,
        );
        return protectPlayerPdisOnSave(
          guardedUs,
          authoritativePdisRef.current,
          isMestreAuth,
        );
      });
    } else {
      setExtraFichas((prev) =>
        prev.map((f) => {
          if (f.id === effectiveActiveFichaId) {
            const normalizedExtraProfile = normalizeCharacterProfile(f.profile);
            const fullF = {
              ...defaultState,
              ...f,
              hp: {
                current:
                  f.hp?.current ?? f.hpCurrent ?? defaultState.hp.current,
                max: f.hp?.max ?? f.hpMax ?? defaultState.hp.max,
              },
              pe: {
                current:
                  f.pe?.current ?? f.peCurrent ?? defaultState.pe.current,
                max: f.pe?.max ?? f.peMax ?? defaultState.pe.max,
              },
              sm: {
                current:
                  f.sm?.current ??
                  f.smCurrent ??
                  f.san?.current ??
                  defaultState.sm.current,
                max:
                  f.sm?.max ??
                  f.smMax ??
                  f.san?.max ??
                  defaultState.sm.max,
              },
              ep: normalizeEpValue(f.ep, 0),
              profile: normalizedExtraProfile,
              lv: normalizeLevel(f.lv, f.variables, normalizedExtraProfile),
              statusEffects: Array.isArray(f.statusEffects) ? f.statusEffects : [],
              customFormulas: normalizeCustomFormulas(f.customFormulas),
              ultimoSuspiro: normalizeUltimoSuspiroState(
                f.ultimoSuspiro,
                f.hp?.current ?? f.hpCurrent ?? defaultState.hp.current,
              ),
              pdis: normalizePdis(f.pdis, []),
              rituals: normalizeRituals(f.rituals),
              survival: normalizeSurvivalBarsState(f.survival),
              survivalInventory: normalizeSurvivalInventoryState(
                f.survivalInventory,
                f.inventory,
              ),
              maskState: normalizeCharacterMaskState(f.maskState),
            };
            const rawNext =
              typeof updater === "function" ? updater(fullF) : updater;
            const guardedEp = protectPlayerEpOnSave(rawNext, fullF.ep, isMestreAuth);
            const guardedLv = protectPlayerLevelOnSave(
              guardedEp,
              fullF.lv,
              isMestreAuth,
            );
            const guardedUs = protectUltimoSuspiroOnSave(
              guardedLv,
              fullF.ultimoSuspiro,
              isMestreAuth,
            );
            const next = protectPlayerPdisOnSave(
              guardedUs,
              fullF.pdis,
              isMestreAuth,
            );
            if (next.name !== f.name && isOcultistaSheetName(next.name)) {
              next.manualOcultistaSync = false;
            }
            if (next.synchronized) {
              next.last_local_edit = Date.now();
            }
            return next;
          }
          return f;
        }),
      );
    }
  };

  const [activeSkill, setActiveSkill] = useState<number | null>(null);
  const [editingSkill, setEditingSkill] = useState<number | null>(null);
  const [activeRitual, setActiveRitual] = useState<number | null>(null);
  const [editingRitual, setEditingRitual] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState("ficha");
  const [activeTributo, setActiveTributo] = useState(false);
  const [diceInput, setDiceInput] = useState("");
  const [lastRollResult, setLastRollResult] = useState<{
    formula: string;
    result: number;
    details: string;
    critical?: "crit" | "fumble" | "normal";
  } | null>(null);
  const [quickDiceQty, setQuickDiceQty] = useState<number>(1);
  const [diceInNormalSheet, setDiceInNormalSheet] = useState<boolean>(() => {
    try {
      return localStorage.getItem("op_dice_in_sheet_normal") === "true";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(
        "op_dice_in_sheet_normal",
        diceInNormalSheet ? "true" : "false",
      );
    } catch {}
  }, [diceInNormalSheet]);
  const historyRef = useRef<HTMLDivElement>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [useSkillModalId, setUseSkillModalId] = useState<number | null>(null);
  const [skillModalTested, setSkillModalTested] = useState(false);
  const [useRitualModalId, setUseRitualModalId] = useState<number | null>(null);
  const [ritualModalOutcome, setRitualModalOutcome] =
    useState<RitualTestOutcome | null>(null);
  const [userUid, setUserUid] = useState<string | null>(null);
  const userUidRef = useRef<string | null>(null);
  useEffect(() => {
    userUidRef.current = userUid;
  }, [userUid]);
  const [players, setPlayers] = useState<any[]>([]);
  const [initiatives, setInitiatives] = useState<Record<string, number>>({});
  const initiativeFilterRef = useRef<InitiativeFilterState>(
    createInitialInitiativeFilterState(),
  );
  const [mestreTab, setMestreTab] = useState<MasterTabId>("fichas");
  const [rollToast, setRollToast] = useState<RollToastData | null>(null);
  const dismissRollToast = useCallback(() => setRollToast(null), []);
  const {
    settings: playerSettings,
    updateSettings: updatePlayerSettings,
    resetSettings: resetPlayerSettings,
  } = usePlayerSettings();
  const wakeLock = useWakeLock();
  const [quickViewHandout, setQuickViewHandout] = useState<HandoutItem | null>(null);
  const [mestreViewMode, setMestreViewMode] = useState<"grid" | "list">("grid");
  const [globalGridState, setGlobalGridState] = useState<any>({ objects: [] });
  const [deletingFichaId, setDeletingFichaId] = useState<string | null>(null);
  const bgUpdatedAtRef = useRef<number>(0);
  const [customStyle, setCustomStyle] = useState<{
    backgroundUrl: string | null;
    backgroundMediaType?: "image" | "gif" | "video" | null;
    backgroundFade?: number;
  }>(() => {
    try {
      const saved = localStorage.getItem(SCENE_BACKGROUND_LOCAL_KEY);
      if (saved) {
        const parsed = normalizeSceneBackgroundPayload(JSON.parse(saved));
        if (parsed) {
          bgUpdatedAtRef.current = parsed.updatedAt;
          if (parsed.mode === "custom" && parsed.url) {
            return {
              backgroundUrl: parsed.url,
              backgroundMediaType:
                parsed.mediaType || detectBackgroundMediaType(parsed.url),
            };
          }
        }
      }
    } catch {
      // ignore corrupted localStorage entry
    }
    return { backgroundUrl: null, backgroundMediaType: null };
  });

  const applySceneBackgroundLocally = useCallback(
    (payload: SceneBackgroundPayload, force = false) => {
      if (!force && payload.updatedAt > 0 && payload.updatedAt < bgUpdatedAtRef.current) {
        return;
      }
      bgUpdatedAtRef.current = Math.max(bgUpdatedAtRef.current, payload.updatedAt || Date.now());
      try {
        localStorage.setItem(SCENE_BACKGROUND_LOCAL_KEY, JSON.stringify(payload));
      } catch {
        // ignore quota errors
      }
      if (payload.mode === "default" || !payload.url) {
        setCustomStyle((prev) => ({
          ...prev,
          backgroundUrl: null,
          backgroundMediaType: null,
        }));
      } else {
        setCustomStyle((prev) => ({
          ...prev,
          backgroundUrl: payload.url,
          backgroundMediaType:
            payload.mediaType || detectBackgroundMediaType(payload.url!),
        }));
      }
    },
    [],
  );

  const handleApplySceneBackground = useCallback(
    async (rawPayload: Partial<SceneBackgroundPayload>) => {
      const normalized = normalizeSceneBackgroundPayload({
        ...rawPayload,
        updatedAt: Date.now(),
      });
      if (!normalized) return;

      applySceneBackgroundLocally(normalized, true);

      try {
        globalChannelRef.current?.send({
          type: "broadcast",
          event: "scene_background",
          payload: normalized,
        });
      } catch {
        // realtime broadcast best-effort
      }

      try {
        await supabase.from("players").upsert({
          id: SCENE_BACKGROUND_RECORD_ID,
          data: { sceneBackground: normalized },
        });
      } catch (err) {
        console.warn("[SceneBackground] Falha ao persistir fundo da cena:", err);
      }
    },
    [applySceneBackgroundLocally],
  );

  // Sincronizador de Trilha Sonora Nativo via Supabase e Web Audio API
  const currentRoomId = useMemo(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return params.get("room") || "default-table";
    }
    return "default-table";
  }, []);

  const musicSync = useMemo(() => new MusicSync(supabase), []);
  const [playbackState, setPlaybackState] = useState<PlaybackState | null>(null);
  const [ostTracks, setOstTracks] = useState<Track[]>(() => musicSync.getTracks());
  const [soundBoardEffects, setSoundBoardEffects] = useState<SoundBoardEffect[]>(
    () => musicSync.soundBoard.getSnapshot().effects,
  );
  const [ostAudioAccepted, setOstAudioAccepted] = useState(false);

  useEffect(() => {
    setOstTracks(musicSync.getTracks());
    const unsubTracks = musicSync.onTracksChange((nextTracks) => {
      setOstTracks(nextTracks);
    });
    setSoundBoardEffects(musicSync.soundBoard.getSnapshot().effects);
    const unsubSfx = musicSync.soundBoard.onSnapshotChange((snap) => {
      setSoundBoardEffects(snap.effects);
    });
    return () => {
      unsubTracks();
      unsubSfx();
    };
  }, [musicSync]);

  const handleUnlockOstAudio = () => {
    if (ostAudioAccepted) return;
    musicSync.unlockAudio();
    unlockDiceAudioContext();
    setOstAudioAccepted(true);
  };

  const [cutsceneState, setCutsceneState] = useState<any>(null);
  const [fadeBlockState, setFadeBlockState] = useState<any>(null);
  const cutsceneStateRef = useRef<any>(null);
  useEffect(() => {
    cutsceneStateRef.current = cutsceneState;
  }, [cutsceneState]);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showBaseRequestModal, setShowBaseRequestModal] = useState(false);
  const [showUpdateLog, setShowUpdateLog] = useState(false);
  const [playerToKick, setPlayerToKick] = useState<any>(null);
  const [showClearChatModal, setShowClearChatModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [supabaseConfigError, setSupabaseConfigError] = useState<string | null>(null);

  // Modo exclusivo do Carnamal: Real L sempre ativo (Demologia desativado nesta edição)
  const [gameModeConfig, setGameModeConfig] = useState<GameModeConfig>(() => ({
    globalMode: "rl",
    playerModes: {},
  }));
  const [showModeModal, setShowModeModal] = useState(false);

  // Modo alvo para o usuário local (se tiver override individual, usa ele; senão usa o global)
  const targetActiveMode: GameMode = resolveActiveGameMode(gameModeConfig, userUid);
  const [displayedMode, setDisplayedMode] = useState<GameMode>(targetActiveMode);
  const [modeFadePhase, setModeFadePhase] = useState<DataPushFadePhase>("idle");
  const isInitialModeMountRef = useRef(true);
  const prevTargetModeRef = useRef<GameMode>(targetActiveMode);
  const prevModeUidRef = useRef<string | null>(userUid);
  const modeFadeTimersRef = useRef<number[]>([]);

  const clearModeFadeTimers = useCallback(() => {
    modeFadeTimersRef.current.forEach((id) => window.clearTimeout(id));
    modeFadeTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearModeFadeTimers();
  }, [clearModeFadeTimers]);

  useEffect(() => {
    const isAuthHydration =
      prevModeUidRef.current === null && userUid !== null;
    prevModeUidRef.current = userUid;

    if (isInitialModeMountRef.current) {
      isInitialModeMountRef.current = false;
      prevTargetModeRef.current = targetActiveMode;
      setDisplayedMode(targetActiveMode);
      return;
    }

    const action = resolveModeTransitionAction({
      previousMode: prevTargetModeRef.current,
      nextMode: targetActiveMode,
      skipTransition: Boolean(gameModeConfig.skipTransition),
      isAuthHydration,
    });

    prevTargetModeRef.current = targetActiveMode;

    if (action === "none") return;

    clearModeFadeTimers();

    if (action === "instant") {
      setModeFadePhase("idle");
      setDisplayedMode(targetActiveMode);
      return;
    }

    // Mesma animação de Fade preto do envio de dados: escurece -> troca modo -> clareia
    setModeFadePhase("in");
    const swapTimer = window.setTimeout(() => {
      setDisplayedMode(targetActiveMode);

      const outTimer = window.setTimeout(() => {
        setModeFadePhase("out");

        const idleTimer = window.setTimeout(() => {
          setModeFadePhase("idle");
        }, MODE_FADE_OUT_CLEANUP_MS);
        modeFadeTimersRef.current.push(idleTimer);
      }, MODE_FADE_HOLD_AFTER_SWAP_MS);

      modeFadeTimersRef.current.push(outTimer);
    }, MODE_FADE_SWAP_DELAY_MS);

    modeFadeTimersRef.current.push(swapTimer);
  }, [targetActiveMode, gameModeConfig.skipTransition, userUid, clearModeFadeTimers]);

  const activeMode: GameMode = displayedMode;
  const isRlMode = activeMode === "rl";
  const isViewingExtraSheet = effectiveActiveFichaId !== "main";
  const isSheetRlMode = isViewingExtraSheet
    ? Boolean(state?.hideDmSections)
    : isRlMode;
  const isVirtualPlayerSheet = Boolean(
    isViewingExtraSheet && state?.isVirtualPlayer,
  );
  const useSheetSmResource = isSheetRlMode || isVirtualPlayerSheet;
  const sheetResourceLabel: "PE" | "SM" = useSheetSmResource ? "SM" : "PE";

  // Aplica classe .theme-rl no documento para alternar paleta para branco/prata e silenciar elementos paranormais
  useEffect(() => {
    if (isRlMode) {
      document.documentElement.classList.add("theme-rl");
      document.body.classList.add("theme-rl");
    } else {
      document.documentElement.classList.remove("theme-rl");
      document.body.classList.remove("theme-rl");
    }
  }, [isRlMode]);

  // Conecta e sincroniza a trilha sonora da mesa para todos os participantes (jogadores e Mestre)
  useEffect(() => {
    musicSync.joinRoom(currentRoomId, isMestreAuth);
    const unsubscribe = musicSync.onStateChange((state) => {
      setPlaybackState(state);
    });

    return () => {
      unsubscribe();
    };
  }, [musicSync, currentRoomId, isMestreAuth]);

  const handleSupabaseError = (err: any, context?: string) => {
    if (!err) return;
    const msg = typeof err === 'string' ? err : err.message || '';
    if (
      msg.toLowerCase().includes("failed to fetch") ||
      msg.toLowerCase().includes("fetch") ||
      msg.toLowerCase().includes("typeerror") ||
      msg.toLowerCase().includes("network")
    ) {
      console.warn(`Supabase Connection warning [${context || 'General'}]:`, msg);
      return;
    }
    console.error(`Supabase Error [${context || 'General'}]:`, msg);
    if (
      msg.includes("API key") ||
      msg.includes("JWT") ||
      msg.includes("anon key") ||
      msg.includes("Invalid key") ||
      msg.includes("ApiKey") ||
      msg.includes("invalid-api-key")
    ) {
      setSupabaseConfigError(`Chave API inválida ou ausente (${msg}). Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLIC_ANON_KEY nos segredos.`);
    } else if (
      msg.toLowerCase().includes("permission denied") ||
      msg.toLowerCase().includes("does not exist") ||
      msg.toLowerCase().includes("table players") ||
      msg.toLowerCase().includes("row level security") ||
      msg.toLowerCase().includes("policy")
    ) {
      setSupabaseConfigError(`Erro de Banco de Dados (${msg}). A tabela 'players' não foi criada no novo projeto ou as permissões de leitura/escrita (Políticas e RLS) não estão configuradas como descritas abaixo.`);
    }
  };

  const [isOnline, setIsOnline] = useState(() => {
    return localStorage.getItem("rpgIsOnline") !== "false";
  });
  const [ocultistaManualSync, setOcultistaManualSync] = useState<boolean>(false);
  const [manualSyncFeedback, setManualSyncFeedback] = useState<{
    type: "success" | "error" | "syncing";
    text: string;
  } | null>(null);

  useEffect(() => {
    localStorage.setItem("rpgIsOnline", isOnline.toString());
  }, [isOnline]);

  const handoutsSync = useHandoutsSync({
    userUid,
    isMestreAuth,
    isOnline,
    players,
  });

  const minigamesSync = useMinigamesSync({
    userUid,
    playerName: state?.name || "Agente",
    isMestreAuth,
    isOnline,
  });

  const handleApplyMasterDataPush = useCallback((payload: any) => {
    const summary = summarizeMasterPush(payload);
    setMainState((prev: any) => {
      const updated = applyMasterDataToSheetState(prev, payload);
      if (payload?.pdi) {
        authoritativePdisRef.current = normalizePdis(updated.pdis, []);
      }
      const historyList = Array.isArray(updated.history) ? updated.history : [];
      const nextWithLog = {
        ...updated,
        history: summary
          ? [
              `<span style="color: #dc2626;">[Mestre] Dados recebidos: ${summary}</span>`,
              ...historyList,
            ].slice(0, 60)
          : historyList,
      };
      try {
        localStorage.setItem("rpgSheetState", JSON.stringify(nextWithLog));
      } catch {}
      return nextWithLog;
    });
  }, []);

  const handleMasterPlayersPatchedLocally = useCallback(
    (updatedRows: Record<string, any>) => {
      setPlayers((current) =>
        current.map((p) =>
          updatedRows[p.id] ? { id: p.id, ...updatedRows[p.id] } : p
        )
      );
    },
    []
  );

  const masterDataPushSync = useMasterDataPushSync({
    userUid,
    isMestreAuth,
    isOnline,
    onApplyPush: handleApplyMasterDataPush,
    onPlayersUpdatedLocally: handleMasterPlayersPatchedLocally,
  });

  const masterLibrarySync = useMasterLibrarySync({
    userUid,
    isMestreAuth,
    isOnline,
  });

  const masksSync = useMasksSync({
    userUid,
    isMestreAuth,
    isOnline,
    libraryItems: masterLibrarySync.items,
  });

  const activeSheetOwnerId =
    effectiveActiveFichaId === "main" ? userUid : effectiveActiveFichaId;

  const availableSheetMasks = useMemo(
    () =>
      getAvailableMasksForSheet(masksSync.masks, activeSheetOwnerId, {
        isMasterViewing: isMestreAuth,
      }),
    [masksSync.masks, activeSheetOwnerId, isMestreAuth],
  );

  const activeMask = useMemo(() => {
    const id = state.maskState?.activeMaskId;
    if (!id) return null;
    return masksSync.masks.find((m) => m.id === id) || null;
  }, [state.maskState?.activeMaskId, masksSync.masks]);

  const activeMaskRituals = useMemo(
    () =>
      resolveActiveMaskRituals(
        activeMask,
        masksSync.libraryRefs,
        masterLibrarySync.items,
      ),
    [activeMask, masksSync.libraryRefs, masterLibrarySync.items],
  );

  const activeMaskSkills = useMemo(
    () =>
      resolveActiveMaskSkills(
        activeMask,
        masksSync.libraryRefs,
        masterLibrarySync.items,
      ),
    [activeMask, masksSync.libraryRefs, masterLibrarySync.items],
  );

  useEffect(() => {
    if (!masksSync.hasLoadedRemote) return;
    setMainState((prev: any) =>
      reconcileSheetMaskWithCatalog(prev, masksSync.masks, true),
    );
    setExtraFichas((prev) => {
      let changed = false;
      const next = prev.map((f) => {
        const reconciled = reconcileSheetMaskWithCatalog(f, masksSync.masks, true);
        if (reconciled !== f) changed = true;
        return reconciled;
      });
      return changed ? next : prev;
    });
  }, [masksSync.masks, masksSync.hasLoadedRemote]);

  const effectivePdisForRolls = useMemo(() => {
    const maskPdi = buildActiveMaskAsPdiItem(activeMask);
    return maskPdi ? [...state.pdis, maskPdi] : state.pdis;
  }, [state.pdis, activeMask]);

  const [maskFadePhase, setMaskFadePhase] = useState<DataPushFadePhase>("idle");
  const maskFadeTimersRef = useRef<number[]>([]);

  const clearMaskFadeTimers = useCallback(() => {
    maskFadeTimersRef.current.forEach((t) => window.clearTimeout(t));
    maskFadeTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearMaskFadeTimers();
    };
  }, [clearMaskFadeTimers]);

  const handlePublicClockCompleted = useCallback((title: string) => {
    setRollToast({
      id: Date.now(),
      formula: "RELÓGIO COMPLETO",
      result: "MAX",
      details: title,
      critical: "fumble",
    });
  }, []);

  const sceneDirectorSync = useSceneDirectorSync({
    isMestreAuth,
    isOnline,
    onPublicClockCompleted: handlePublicClockCompleted,
  });

  const tabletopThemeSync = useTabletopThemeSync({
    roomId: currentRoomId,
    isMestreAuth,
    isOnline,
  });

  const sessionUtilitiesSync = useSessionUtilitiesSync({
    roomId: currentRoomId,
    userUid,
    isMestreAuth,
    isOnline,
  });

  const dayCycleSync = useDayCycleSync({
    roomId: currentRoomId,
    userUid,
    isMestreAuth,
    isOnline,
  });

  const baseAccessSync = useBaseAccessSync({
    roomId: currentRoomId,
    userUid,
    isMestreAuth,
    isOnline,
  });

  const currentClockTotalMinutes = getDayCycleTotalMinutes(dayCycleSync.state);

  const baseStateSync = useBaseStateSync({
    roomId: currentRoomId,
    userUid,
    isMestreAuth,
    isOnline,
    currentClockTotalMinutes,
  });

  const effectiveBaseState = useMemo(
    () =>
      applyDayCycleToBaseState(baseStateSync.state, currentClockTotalMinutes)
        .next,
    [baseStateSync.state, currentClockTotalMinutes],
  );

  // Persiste consumo de Madeira da Lareira (1/hora) e produção do Filtro de Barro (a cada 3h) no Supabase
  useEffect(() => {
    if (!dayCycleSync.isHydrated || !isMestreAuth) return;
    void baseStateSync.syncBaseWithClock(currentClockTotalMinutes);
  }, [
    dayCycleSync.isHydrated,
    isMestreAuth,
    currentClockTotalMinutes,
    baseStateSync.syncBaseWithClock,
  ]);

  // Regulação térmica via Lareira: testa explicitamente a tag "está na base" + Lareira acesa com Madeira > 0
  const isPlayerTempRegulated = useMemo(
    () =>
      isPlayerTemperatureRegulatedByBase(
        effectiveBaseState,
        hasBaseTag(mainState?.tags),
      ),
    [effectiveBaseState, mainState?.tags],
  );

  // Quando o Mestre libera a Base para este jogador, aplica automaticamente a tag "está na base"
  // na ficha do jogador e abre a aba Base caso o pop-up de pedido esteja aberto.
  // Se o Mestre resetar a Base (resetEpoch > 0), remove a tag "está na base" e retorna da aba Base.
  useEffect(() => {
    if (baseAccessSync.isCurrentPlayerInBase) {
      setMainState((prev: any) => {
        if (prev?.isInBase && hasBaseTag(prev?.tags)) return prev;
        return {
          ...prev,
          isInBase: true,
          tags: ensureBaseTag(prev?.tags),
        };
      });

      if (showBaseRequestModal) {
        setShowBaseRequestModal(false);
        setCurrentPage("base");
      }
      return;
    }

    const explicitlyLeft =
      Boolean(baseAccessSync.currentPlayerMember) &&
      !baseAccessSync.currentPlayerMember?.inBase;

    if ((baseAccessSync.state.resetEpoch ?? 0) > 0 || explicitlyLeft) {
      setMainState((prev: any) => {
        if (!prev?.isInBase && !hasBaseTag(prev?.tags)) return prev;
        return {
          ...prev,
          isInBase: false,
          tags: removeBaseTag(prev?.tags),
        };
      });

      if (!isMestreAuth && currentPage === "base") {
        setCurrentPage("ficha");
      }
    }
  }, [
    baseAccessSync.isCurrentPlayerInBase,
    baseAccessSync.currentPlayerMember,
    baseAccessSync.state.resetEpoch,
    showBaseRequestModal,
    isMestreAuth,
    currentPage,
  ]);

  const inventoryBaseResources = useMemo(
    () => countInventoryBaseResources(state?.survivalInventory),
    [state?.survivalInventory],
  );

  const handleDepositToBase = useCallback(
    async ({ wood, scrap }: { wood: number; scrap: number }) => {
      const currentInventory = normalizeSurvivalInventoryState(
        state?.survivalInventory,
      );
      const precheck = consumeInventoryBaseResources(currentInventory, {
        wood,
        scrap,
      });
      if ("error" in precheck) {
        return { ok: false, error: precheck.error };
      }

      const actorName = state?.name || mainState?.name || "Agente";
      const res = await baseStateSync.depositResources({
        wood,
        scrap,
        actorName,
      });
      if (!res.ok) {
        return res;
      }

      // Deduz da maleta apenas após confirmação real no Supabase
      setState((prev: any) => {
        const latestInv = normalizeSurvivalInventoryState(
          prev?.survivalInventory,
        );
        const consumed = consumeInventoryBaseResources(latestInv, {
          wood,
          scrap,
        });
        if (!consumed.ok) return prev;
        return {
          ...prev,
          survivalInventory: consumed.next,
        };
      });

      return { ok: true };
    },
    [state?.survivalInventory, state?.name, mainState?.name, baseStateSync, setState],
  );

  const handleMasterAdjustBaseResources = useCallback(
    async ({
      woodDelta,
      scrapDelta,
    }: {
      woodDelta: number;
      scrapDelta: number;
    }) => {
      return baseStateSync.adjustResourcesMaster({
        woodDelta,
        scrapDelta,
        actorName: "Mestre",
      });
    },
    [baseStateSync],
  );

  const handleUnlockBaseNode = useCallback(
    async (nodeId: string) => {
      const actorName = isMestreAuth
        ? state?.name || "Mestre"
        : state?.name || mainState?.name || "Agente";
      return baseStateSync.unlockNode(nodeId, actorName);
    },
    [isMestreAuth, state?.name, mainState?.name, baseStateSync],
  );

  const handleToggleFireplace = useCallback(
    async (lit: boolean) => {
      const actorName = isMestreAuth
        ? state?.name || "Mestre"
        : state?.name || mainState?.name || "Agente";
      return baseStateSync.setFireplaceLit(lit, actorName);
    },
    [isMestreAuth, state?.name, mainState?.name, baseStateSync],
  );

  const handleCollectWaterFromBase = useCallback(async () => {
    const waterTemplate = getWaterBottleCatalogTemplate();
    const currentInventory = normalizeSurvivalInventoryState(
      state?.survivalInventory,
    );
    const precheck = addItemToSurvivalInventory(currentInventory, {
      ...waterTemplate,
      quantity: 1,
    });
    if (!precheck.ok) {
      return {
        ok: false,
        error:
          "Sem espaço livre na maleta (1×1) para guardar a garrafa de água.",
      };
    }

    const actorName = isMestreAuth
      ? state?.name || "Mestre"
      : state?.name || mainState?.name || "Agente";
    const res = await baseStateSync.collectWaterBottle(actorName);
    if (!res.ok) {
      return res;
    }

    setState((prev: any) => {
      const latestInv = normalizeSurvivalInventoryState(
        prev?.survivalInventory,
      );
      const added = addItemToSurvivalInventory(latestInv, {
        ...waterTemplate,
        quantity: 1,
      });
      if (!added.ok) return prev;
      return {
        ...prev,
        survivalInventory: added.next,
      };
    });

    return { ok: true };
  }, [
    state?.survivalInventory,
    state?.name,
    mainState?.name,
    isMestreAuth,
    baseStateSync,
    setState,
  ]);

  const handleStoreFoodInFridge = useCallback(
    async (item: SurvivalInventoryItem, quantity: number) => {
      const currentInventory = normalizeSurvivalInventoryState(
        state?.survivalInventory,
      );
      const existing = currentInventory.items.find((it) => it.id === item.id);
      const safeQty = Math.max(1, Math.floor(Number(quantity) || 1));
      if (!existing || existing.quantity < safeQty) {
        return {
          ok: false,
          error: "Quantidade insuficiente deste alimento na maleta.",
        };
      }

      const actorName = isMestreAuth
        ? state?.name || "Mestre"
        : state?.name || mainState?.name || "Agente";
      const res = await baseStateSync.storeFoodInFridge({
        item: existing,
        quantity: safeQty,
        actorName,
      });
      if (!res.ok) {
        return res;
      }

      setState((prev: any) => {
        const latestInv = normalizeSurvivalInventoryState(
          prev?.survivalInventory,
        );
        const latestItem = latestInv.items.find((it) => it.id === existing.id);
        if (!latestItem) return prev;
        const nextInv = updateItemQuantityInSurvivalInventory(
          latestInv,
          latestItem.id,
          latestItem.quantity - safeQty,
        );
        return {
          ...prev,
          survivalInventory: nextInv,
        };
      });

      return { ok: true };
    },
    [
      state?.survivalInventory,
      state?.name,
      mainState?.name,
      isMestreAuth,
      baseStateSync,
      setState,
    ],
  );

  const handleWithdrawFoodFromFridge = useCallback(
    async (fridgeItemId: string) => {
      const targetItem = effectiveBaseState.fridgeItems.find(
        (entry) => entry.id === fridgeItemId,
      );
      if (!targetItem) {
        return {
          ok: false,
          error: "Alimento não encontrado na geladeira da Base.",
        };
      }

      const currentInventory = normalizeSurvivalInventoryState(
        state?.survivalInventory,
      );
      const precheck = addItemToSurvivalInventory(currentInventory, {
        catalogId: targetItem.catalogId,
        name: targetItem.name,
        description: targetItem.description,
        category: targetItem.category,
        iconId: targetItem.iconId,
        baseWidth: targetItem.baseWidth,
        baseHeight: targetItem.baseHeight,
        quantity: targetItem.quantity,
        effect: targetItem.effect,
        consumableOnUse: targetItem.consumableOnUse,
      });
      if (!precheck.ok) {
        return {
          ok: false,
          error: `Sem espaço livre na maleta (${targetItem.baseWidth}×${targetItem.baseHeight}) para retirar "${targetItem.name}".`,
        };
      }

      const actorName = isMestreAuth
        ? state?.name || "Mestre"
        : state?.name || mainState?.name || "Agente";
      const res = await baseStateSync.withdrawFoodFromFridge({
        fridgeItemId,
        actorName,
      });
      if (!res.ok || !res.item) {
        return {
          ok: false,
          error: res.error || "Não foi possível retirar o alimento da geladeira.",
        };
      }

      const withdrawn = res.item;
      setState((prev: any) => {
        const latestInv = normalizeSurvivalInventoryState(
          prev?.survivalInventory,
        );
        const added = addItemToSurvivalInventory(latestInv, {
          catalogId: withdrawn.catalogId,
          name: withdrawn.name,
          description: withdrawn.description,
          category: withdrawn.category,
          iconId: withdrawn.iconId,
          baseWidth: withdrawn.baseWidth,
          baseHeight: withdrawn.baseHeight,
          quantity: withdrawn.quantity,
          effect: withdrawn.effect,
          consumableOnUse: withdrawn.consumableOnUse,
        });
        if (!added.ok) return prev;
        return {
          ...prev,
          survivalInventory: added.next,
        };
      });

      return { ok: true };
    },
    [
      effectiveBaseState.fridgeItems,
      state?.survivalInventory,
      state?.name,
      mainState?.name,
      isMestreAuth,
      baseStateSync,
      setState,
    ],
  );

  const handleResetBase = useCallback(async () => {
    const stateRes = await baseStateSync.resetBase();
    if (!stateRes.ok) return stateRes;
    const accessRes = await baseAccessSync.resetAllAccess();
    if (!accessRes.ok) return accessRes;
    return { ok: true };
  }, [baseStateSync, baseAccessSync]);

  const handleLeaveBase = useCallback(async () => {
    const currentlyInBase =
      baseAccessSync.isCurrentPlayerInBase || Boolean(mainState?.isInBase);

    if (baseAccessSync.isCurrentPlayerInBase) {
      const res = await baseAccessSync.leaveBase(
        state?.name || mainState?.name || "Agente",
      );
      if (!res.ok) {
        return res;
      }
    }

    if (currentlyInBase) {
      setMainState((prev: any) => {
        if (!prev?.isInBase && !hasBaseTag(prev?.tags)) return prev;
        return {
          ...prev,
          isInBase: false,
          tags: removeBaseTag(prev?.tags),
        };
      });
    }

    setCurrentPage(isMestreAuth && !currentlyInBase ? "mestre" : "ficha");
    return { ok: true };
  }, [
    baseAccessSync,
    mainState?.isInBase,
    mainState?.name,
    state?.name,
    isMestreAuth,
  ]);

  // Decaimento automático de Fome (-1 a cada 4h) e Sede (-1 a cada 2h) sincronizado ao Sistema de Dias
  useEffect(() => {
    if (!dayCycleSync.isHydrated) return;
    const totalMinutes = getDayCycleTotalMinutes(dayCycleSync.state);

    setMainState((prev: any) => {
      const currentSurvival = normalizeSurvivalBarsState(prev?.survival);
      const res = applyDayCycleElapsedToSurvivalBars(currentSurvival, totalMinutes);
      if (!res.changed) return prev;

      const summary = formatSurvivalDecaySummary(res.hungerLost, res.thirstLost);
      const nextHistory = summary
        ? [
            `<span style="color: #fb923c;"><b>Sobrevivência</b>: ${summary}</span>`,
            ...(Array.isArray(prev?.history) ? prev.history : []),
          ].slice(0, 20)
        : prev?.history;

      return {
        ...prev,
        survival: res.next,
        history: nextHistory,
      };
    });

    setExtraFichas((prevList: any[]) => {
      if (!Array.isArray(prevList) || prevList.length === 0) return prevList;
      let anyChanged = false;
      const nextList = prevList.map((ficha) => {
        const currentSurvival = normalizeSurvivalBarsState(ficha?.survival);
        const res = applyDayCycleElapsedToSurvivalBars(currentSurvival, totalMinutes);
        if (!res.changed) return ficha;
        anyChanged = true;
        const summary = formatSurvivalDecaySummary(res.hungerLost, res.thirstLost);
        const nextHistory = summary
          ? [
              `<span style="color: #fb923c;"><b>Sobrevivência</b>: ${summary}</span>`,
              ...(Array.isArray(ficha?.history) ? ficha.history : []),
            ].slice(0, 20)
          : ficha?.history;
        return {
          ...ficha,
          survival: res.next,
          history: nextHistory,
        };
      });
      return anyChanged ? nextList : prevList;
    });
  }, [
    dayCycleSync.isHydrated,
    dayCycleSync.state.roomId,
    dayCycleSync.state.day,
    dayCycleSync.state.minuteOfDay,
  ]);

  const [isDailySurvivalModalOpen, setIsDailySurvivalModalOpen] = useState(false);
  const [dailySurvivalRollResult, setDailySurvivalRollResult] =
    useState<DailySurvivalRollDisplayResult | null>(null);
  const lastAutoOpenedSurvivalKeyRef = useRef<string | null>(null);
  const activePendingSurvivalCheck = state.survival?.pendingCheck ?? null;

  useEffect(() => {
    const onSheetPage =
      currentPage === "ficha" || currentPage === "ficha_extra";
    if (!onSheetPage) return;
    if (!activePendingSurvivalCheck) return;
    const key = `${effectiveActiveFichaId}:${activePendingSurvivalCheck.day}:${activePendingSurvivalCheck.createdAt}`;
    if (lastAutoOpenedSurvivalKeyRef.current !== key) {
      lastAutoOpenedSurvivalKeyRef.current = key;
      setDailySurvivalRollResult(null);
      setIsDailySurvivalModalOpen(true);
    }
  }, [currentPage, effectiveActiveFichaId, activePendingSurvivalCheck]);

  const survivalChestSync = useSurvivalChestSync({
    roomId: currentRoomId,
    userUid,
    isMestreAuth,
    isOnline,
  });
  const [isChestHudOpen, setIsChestHudOpen] = useState(false);
  const lastAutoOpenedChestIdRef = useRef<string | null>(null);
  const activeChest = survivalChestSync.pendingChests[0] ?? null;
  useEffect(() => {
    if (activeChest && lastAutoOpenedChestIdRef.current !== activeChest.id) {
      lastAutoOpenedChestIdRef.current = activeChest.id;
      setIsChestHudOpen(true);
    } else if (!activeChest) {
      setIsChestHudOpen(false);
    }
  }, [activeChest]);

  const handleOpenPendingChest = useCallback(() => {
    setIsChestHudOpen(true);
  }, []);

  const handleMinimizeChestHud = useCallback(() => {
    setIsChestHudOpen(false);
  }, []);

  const handleChangeSurvivalInventory = useCallback(
    (nextInventory: SurvivalInventoryState) => {
      setState((prev: any) => ({
        ...prev,
        survivalInventory: nextInventory,
      }));
    },
    [setState],
  );

  const handleChestItemCollectedToast = useCallback(
    (msg: string) => {
      const entry = `<span style="color: #fbbf24;"><b>Baú</b>: ${sanitizeRollHistoryHtml(msg)}</span>`;
      setState((prev: any) => ({
        ...prev,
        history: [entry, ...prev.history].slice(0, 20),
      }));
    },
    [setState],
  );

  const handleLogoutMaster = useCallback(() => {
    void sessionUtilitiesSync.releaseOwnedPauseOnLogout();
    setIsMestreAuth(false);
    setActiveFichaId("main");
    setCurrentPage("ficha");
  }, [sessionUtilitiesSync]);

  const effectiveTabletopBranding = useMemo(
    () => resolveEffectiveBranding(tabletopThemeSync.customization),
    [tabletopThemeSync.customization],
  );

  const [runningTimelineSceneId, setRunningTimelineSceneId] = useState<string | null>(null);
  const timelineTimersRef = useRef<number[]>([]);
  const sceneFadeTimersRef = useRef<number[]>([]);
  const sceneFadeRafsRef = useRef<number[]>([]);

  const clearLocalScreenFade = useCallback(() => {
    for (const raf of sceneFadeRafsRef.current) {
      cancelAnimationFrame(raf);
    }
    sceneFadeRafsRef.current = [];
    for (const tid of sceneFadeTimersRef.current) {
      window.clearTimeout(tid);
    }
    sceneFadeTimersRef.current = [];
    setFadeBlockState(null);
  }, []);

  const runLocalScreenFadeOverlay = useCallback(
    (cue: SceneFadeCuePayload) => {
      clearLocalScreenFade();
      const timingFunction = resolveFadeEasingCss(
        cue.easingStyle,
        cue.easingDirection,
      );
      const targetOpacity = cue.mode === "blackout" ? 1 : cue.opacity;

      const scheduleHoldAndFadeOut = (rafOffsetMs: number) => {
        const fadeOutAtMs =
          Math.round((cue.fadeInSec + cue.holdSeconds) * 1000) + rafOffsetMs;
        const fadeOutTimer = window.setTimeout(() => {
          setFadeBlockState({
            layer: "Tela",
            opacity: 0,
            transitionDurationSec: cue.fadeOutSec,
            timingFunction,
          });
          const clearTimer = window.setTimeout(() => {
            setFadeBlockState(null);
          }, Math.round(cue.fadeOutSec * 1000) + 90);
          sceneFadeTimersRef.current.push(clearTimer);
        }, fadeOutAtMs);
        sceneFadeTimersRef.current.push(fadeOutTimer);
      };

      if (cue.fadeInSec > 0) {
        setFadeBlockState({
          layer: "Tela",
          opacity: 0,
          transitionDurationSec: 0,
          timingFunction,
        });
        const raf1 = requestAnimationFrame(() => {
          const raf2 = requestAnimationFrame(() => {
            setFadeBlockState({
              layer: "Tela",
              opacity: targetOpacity,
              transitionDurationSec: cue.fadeInSec,
              timingFunction,
            });
          });
          sceneFadeRafsRef.current.push(raf2);
        });
        sceneFadeRafsRef.current.push(raf1);
        scheduleHoldAndFadeOut(34);
      } else {
        setFadeBlockState({
          layer: "Tela",
          opacity: targetOpacity,
          transitionDurationSec: 0,
          timingFunction,
        });
        scheduleHoldAndFadeOut(0);
      }
    },
    [clearLocalScreenFade],
  );

  const cancelActiveTimeline = useCallback(() => {
    for (const tid of timelineTimersRef.current) {
      window.clearTimeout(tid);
    }
    timelineTimersRef.current = [];
    setRunningTimelineSceneId(null);
    clearLocalScreenFade();
  }, [clearLocalScreenFade]);

  useEffect(() => {
    return () => {
      for (const tid of timelineTimersRef.current) {
        window.clearTimeout(tid);
      }
      timelineTimersRef.current = [];
      for (const raf of sceneFadeRafsRef.current) {
        cancelAnimationFrame(raf);
      }
      sceneFadeRafsRef.current = [];
      for (const tid of sceneFadeTimersRef.current) {
        window.clearTimeout(tid);
      }
      sceneFadeTimersRef.current = [];
    };
  }, []);

  const activeQuickViewHandout = useMemo(() => {
    if (!quickViewHandout) return null;
    return (
      handoutsSync.handouts.find((h) => h.id === quickViewHandout.id) ||
      quickViewHandout
    );
  }, [quickViewHandout, handoutsSync.handouts]);

  const [hasOpenedQuickHandout, setHasOpenedQuickHandout] = useState(false);
  const [hasOpenedModeModal, setHasOpenedModeModal] = useState(false);
  const [hasOpenedMinigame, setHasOpenedMinigame] = useState(false);

  useEffect(() => {
    if (activeQuickViewHandout) setHasOpenedQuickHandout(true);
  }, [activeQuickViewHandout]);

  useEffect(() => {
    if (showModeModal) setHasOpenedModeModal(true);
  }, [showModeModal]);

  useEffect(() => {
    if (minigamesSync.activeAssignment) setHasOpenedMinigame(true);
  }, [minigamesSync.activeAssignment]);

  const quickViewFolderName = useMemo(() => {
    if (!activeQuickViewHandout?.folderId) return null;
    return (
      handoutsSync.folders.find((f) => f.id === activeQuickViewHandout.folderId)
        ?.name || null
    );
  }, [activeQuickViewHandout?.folderId, handoutsSync.folders]);

  const ocultistaCount = useMemo(() => {
    return (
      players.filter((p) => isOcultistaSheetName(p.name)).length +
      extraFichas.filter((f) => f.synchronized && isOcultistaSheetName(f.name))
        .length
    );
  }, [players, extraFichas]);

  const handleOpenModeModal = useCallback(() => setShowModeModal(true), []);
  const handleCloseModeModal = useCallback(() => setShowModeModal(false), []);
  const handleCloseQuickViewHandout = useCallback(() => setQuickViewHandout(null), []);
  const handleBackToFicha = useCallback(() => setCurrentPage("ficha"), []);
  const handleOpenSidebar = useCallback(() => setMenuOpen(true), []);
  const chatCurrentUser = useMemo(
    () => ({
      id: userUid || "local_player",
      name: state?.name || (isMestreAuth ? "Mestre" : "Agente"),
      isMaster: isMestreAuth,
    }),
    [userUid, state?.name, isMestreAuth],
  );

  const handleInvokeCreatureSheets = useCallback(
    async (
      sheets: Record<string, any>[],
    ): Promise<{ ok: true; count: number } | { ok: false; error: string }> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre pode invocar criaturas na sessão ativa.",
        };
      }
      if (!userUid) {
        return {
          ok: false,
          error: "Você precisa estar conectado ao Supabase para invocar criaturas na sessão.",
        };
      }
      if (!Array.isArray(sheets) || sheets.length === 0) {
        return { ok: false, error: "Nenhuma criatura selecionada para invocação." };
      }

      const nowIso = new Date().toISOString();
      const rows = sheets.map((sheet) => {
        const { last_local_edit, ...pureData } = sheet;
        return {
          id: `EXTRA_FICHA_${sheet.id}`,
          data: {
            ...pureData,
            synchronized: true,
          },
          updated_at: nowIso,
        };
      });

      const { error } = await supabase.from("players").upsert(rows);
      if (error) {
        console.warn("Erro ao invocar criatura na sessão:", error.message);
        handleSupabaseError(error, "Invocar Criatura na Sessão");
        return {
          ok: false,
          error: error.message || "Falha ao sincronizar criatura invocada na sessão.",
        };
      }

      setExtraFichas((prev) => [
        ...sheets.map((s) => ({ ...s, synchronized: true })),
        ...prev,
      ]);

      return { ok: true, count: sheets.length };
    },
    [isMestreAuth, userUid],
  );

  const extraSyncTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Synchronize extra sheets to Supabase (debounced to prevent per-keystroke network & double-render lag)
  useEffect(() => {
    if (!userUid || !isOnline) return;

    const dirtyFichas = extraFichas.filter((f) => shouldAutoSyncExtraSheet(f));
    if (dirtyFichas.length === 0) return;

    if (extraSyncTimerRef.current) clearTimeout(extraSyncTimerRef.current);
    extraSyncTimerRef.current = setTimeout(() => {
      dirtyFichas.forEach((ficha) => {
        const { last_local_edit, ...pureData } = ficha;
        setExtraFichas((prev) =>
          prev.map((f) => (f.id === ficha.id ? { ...f, last_local_edit: undefined } : f))
        );
        supabase
          .from("players")
          .upsert({
            id: `EXTRA_FICHA_${ficha.id}`,
            data: pureData,
            updated_at: new Date().toISOString(),
          })
          .then(({ error }) => {
            if (error) {
              console.warn("Erro ao atualizar ficha extra sincronizada:", error.message);
            }
          });
      });
    }, 350);

    return () => {
      if (extraSyncTimerRef.current) clearTimeout(extraSyncTimerRef.current);
    };
  }, [extraFichas, userUid, isOnline]);

  // Real-time active extra sheet listener (for both master and players)
  useEffect(() => {
    if (!userUid || !isOnline || activeFichaId === "main") return;

    const channel = supabase
      .channel(`active_extra_ficha_${activeFichaId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "players",
          filter: `id=eq.EXTRA_FICHA_${activeFichaId}`,
        },
        (payload) => {
          const newRec = payload.new as any;
          if (newRec && newRec.data) {
            setExtraFichas((prev) =>
              prev.map((f) => {
                if (f.id === activeFichaId) {
                  if (f.last_local_edit) return f;
                  const incoming = {
                    ...newRec.data,
                    id: activeFichaId,
                    synchronized: true
                  };
                  if (JSON.stringify(f) === JSON.stringify(incoming)) return f;
                  return incoming;
                }
                return f;
              })
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeFichaId, userUid, isOnline]);

  const pendingUpdatesRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const localSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const mainStateLatestRef = useRef<any>(mainState);
  const globalChannelRef = useRef<any>(null);

  // Garante persistência imediata caso o navegador seja fechado antes do debounce de 250ms
  useEffect(() => {
    const flushLocalStorage = () => {
      try {
        const guardedMain = protectPlayerPdisOnSave(
          protectUltimoSuspiroOnSave(
            protectPlayerLevelOnSave(
              protectPlayerEpOnSave(
                mainStateLatestRef.current,
                authoritativeEpRef.current,
                isMestreAuth,
              ),
              authoritativeLvRef.current,
              isMestreAuth,
            ),
            authoritativeUltimoSuspiroRef.current,
            isMestreAuth,
          ),
          authoritativePdisRef.current,
          isMestreAuth,
        );
        localStorage.setItem("rpgSheetState", JSON.stringify(guardedMain));
        localStorage.setItem("local_extra_fichas", JSON.stringify(extraFichasLatestRef.current));
      } catch (e) {}
    };
    window.addEventListener("beforeunload", flushLocalStorage);
    return () => window.removeEventListener("beforeunload", flushLocalStorage);
  }, [isMestreAuth]);

  useEffect(() => {
    const guardedMain = protectPlayerPdisOnSave(
      protectUltimoSuspiroOnSave(
        protectPlayerLevelOnSave(
          protectPlayerEpOnSave(
            mainState,
            authoritativeEpRef.current,
            isMestreAuth,
          ),
          authoritativeLvRef.current,
          isMestreAuth,
        ),
        authoritativeUltimoSuspiroRef.current,
        isMestreAuth,
      ),
      authoritativePdisRef.current,
      isMestreAuth,
    );
    mainStateLatestRef.current = guardedMain;
    if (localSaveTimerRef.current) clearTimeout(localSaveTimerRef.current);
    localSaveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem("rpgSheetState", JSON.stringify(guardedMain));
      } catch (e) {}
    }, 250);

    if (
      shouldAutoSyncMainSheet({
        name: guardedMain.name,
        userUid,
        isOnline,
        currentPage,
        manualOcultistaSync: ocultistaManualSync,
      })
    ) {
      pendingUpdatesRef.current = true;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

      debounceTimerRef.current = setTimeout(() => {
        const payloadToSync = protectPlayerPdisOnSave(
          protectUltimoSuspiroOnSave(
            protectPlayerLevelOnSave(
              protectPlayerEpOnSave(
                mainStateLatestRef.current,
                authoritativeEpRef.current,
                isMestreAuth,
              ),
              authoritativeLvRef.current,
              isMestreAuth,
            ),
            authoritativeUltimoSuspiroRef.current,
            isMestreAuth,
          ),
          authoritativePdisRef.current,
          isMestreAuth,
        );
        supabase
          .from("players")
          .upsert({
            id: userUid,
            data: payloadToSync,
            updated_at: new Date().toISOString(),
          })
          .then(
            ({ error }) => {
              if (error)
                console.warn(
                  "Erro ao sincronizar com Supabase:",
                  error.message,
                );
              pendingUpdatesRef.current = false;
            },
            (err: any) => {
              console.warn(
                "Falha de conexão ao sincronizar com Supabase (offline/fetch error):",
                err ? err.message : "",
              );
              pendingUpdatesRef.current = false;
            },
          );
      }, 1000);
    } else {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      pendingUpdatesRef.current = false;
    }
  }, [mainState, userUid, isOnline, currentPage, ocultistaManualSync, isMestreAuth]);

  const handleManualSyncOcultista = async (activateAutoAfter = false) => {
    if (!userUid) {
      setManualSyncFeedback({
        type: "error",
        text: "Identificador de sessão indisponível. Verifique sua conexão.",
      });
      return;
    }
    setManualSyncFeedback({
      type: "syncing",
      text: "Sincronizando ficha Ocultista...",
    });
    if (!isOnline) setIsOnline(true);
    if (activateAutoAfter) setOcultistaManualSync(true);

    try {
      const guardedData = protectPlayerEpOnSave(
        mainStateLatestRef.current,
        authoritativeEpRef.current,
        isMestreAuth,
      );
      const { error } = await supabase.from("players").upsert({
        id: userUid,
        data: guardedData,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        setManualSyncFeedback({
          type: "error",
          text: `Erro ao sincronizar: ${error.message}`,
        });
        handleSupabaseError(error, "Sincronização Manual Ocultista");
        return;
      }
      setManualSyncFeedback({
        type: "success",
        text: activateAutoAfter
          ? "Sincronização manual ativada e ficha Ocultista sincronizada."
          : "Ficha Ocultista sincronizada manualmente com sucesso.",
      });
    } catch (err: any) {
      setManualSyncFeedback({
        type: "error",
        text: `Falha de rede ao sincronizar: ${err?.message || "Erro desconhecido"}`,
      });
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      if (!supabaseUrl || !supabaseAnonKey) {
        setSupabaseConfigError("Configuração do Supabase ausente. Suas variáveis de ambiente VITE_SUPABASE_URL e/ou VITE_SUPABASE_PUBLIC_ANON_KEY não estão definidas nos segredos.");
      }

      let localUid = localStorage.getItem("localUid");
      if (!localUid) {
        localUid = crypto.randomUUID();
        localStorage.setItem("localUid", localUid);
      }

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        if (session?.user && session.user.email) {
          setUserUid(session.user.id);
        } else {
          setUserUid(localUid);
        }
      } catch (err: any) {
        console.warn(
          "Supabase auth error (pode ser offline ou erro de rede):",
          err.message,
        );
        handleSupabaseError(err, "Inicialização de Sessão");
        setUserUid(localUid);
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user && session.user.email) {
        setUserUid(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userUid) return;

    const fetchOwnState = () => {
      supabase
        .from("players")
        .select("data")
        .eq("id", userUid)
        .maybeSingle()
        .then(
          ({ data, error }) => {
            if (error) {
              console.warn("Error fetching own state:", error.message);
              return;
            }
            if (data?.data) {
              const newEp = normalizeEpValue(data.data.ep, authoritativeEpRef.current);
              authoritativeEpRef.current = newEp;
              const hasRemoteProfile = isCharacterProfileId(data.data.profile);
              const incomingProfile = hasRemoteProfile
                ? normalizeCharacterProfile(data.data.profile)
                : undefined;
              const incomingAuthLv = normalizeLevel(
                data.data.lv ?? authoritativeLvRef.current,
                data.data.variables,
                incomingProfile,
              );
              authoritativeLvRef.current = incomingAuthLv;

              const incomingUs = normalizeUltimoSuspiroState(
                data.data.ultimoSuspiro,
                data.data.hp?.current,
              );
              authoritativeUltimoSuspiroRef.current = incomingUs;

              const hasRemotePdis = Array.isArray(data.data.pdis);
              const incomingPdis = hasRemotePdis
                ? normalizePdis(data.data.pdis, [])
                : authoritativePdisRef.current;
              if (hasRemotePdis) {
                authoritativePdisRef.current = incomingPdis;
              }

              if (!pendingUpdatesRef.current) {
                setMainState((prev: any) => {
                  const newHp = data.data.hp;
                  const newPe = data.data.pe;
                  const newSm = data.data.sm;
                  const newStatusEffects = Array.isArray(data.data.statusEffects)
                    ? data.data.statusEffects
                    : prev.statusEffects || EMPTY_STATUS_EFFECTS;
                  const statusChanged = !areStatusEffectsEqual(
                    prev.statusEffects,
                    newStatusEffects,
                  );
                  const epChanged = normalizeEpValue(prev.ep, 0) !== newEp;
                  const nextProfile = incomingProfile ?? normalizeCharacterProfile(prev.profile);
                  const profileChanged =
                    Boolean(incomingProfile) &&
                    normalizeCharacterProfile(prev.profile) !== nextProfile;
                  const newLv = normalizeLevel(incomingAuthLv, prev.variables, nextProfile);
                  const lvChanged = normalizeLevel(prev.lv, prev.variables, nextProfile) !== newLv;
                  const usChanged =
                    JSON.stringify(prev.ultimoSuspiro || null) !==
                    JSON.stringify(incomingUs);
                  const nextPdis = hasRemotePdis
                    ? incomingPdis
                    : normalizePdis(prev.pdis, []);
                  const pdisChanged =
                    hasRemotePdis &&
                    JSON.stringify(normalizePdis(prev.pdis, [])) !==
                      JSON.stringify(nextPdis);
                  if (
                    prev.hp.current !== newHp.current ||
                    prev.pe.current !== newPe.current ||
                    (newSm && prev.sm?.current !== newSm.current) ||
                    prev.hp.max !== newHp.max ||
                    prev.pe.max !== newPe.max ||
                    (newSm && prev.sm?.max !== newSm.max) ||
                    statusChanged ||
                    epChanged ||
                    lvChanged ||
                    profileChanged ||
                    usChanged ||
                    pdisChanged
                  ) {
                    return {
                      ...prev,
                      hp: newHp,
                      pe: newPe,
                      sm: newSm || prev.sm,
                      ep: newEp,
                      lv: newLv,
                      profile: nextProfile,
                      statusEffects: newStatusEffects,
                      ultimoSuspiro: incomingUs,
                      pdis: nextPdis,
                    };
                  }
                  return prev;
                });
              } else {
                setMainState((prev: any) => {
                  const activeProf = normalizeCharacterProfile(prev.profile);
                  const nextLv = normalizeLevel(incomingAuthLv, prev.variables, activeProf);
                  const epDiff = normalizeEpValue(prev.ep, 0) !== newEp;
                  const lvDiff = normalizeLevel(prev.lv, prev.variables, activeProf) !== nextLv;
                  const usDiff =
                    JSON.stringify(prev.ultimoSuspiro || null) !==
                    JSON.stringify(incomingUs);
                  const nextPdis = hasRemotePdis
                    ? incomingPdis
                    : normalizePdis(prev.pdis, []);
                  const pdisDiff =
                    hasRemotePdis &&
                    JSON.stringify(normalizePdis(prev.pdis, [])) !==
                      JSON.stringify(nextPdis);
                  if (!epDiff && !lvDiff && !usDiff && !pdisDiff) return prev;
                  return {
                    ...prev,
                    ep: newEp,
                    lv: nextLv,
                    ultimoSuspiro: incomingUs,
                    pdis: nextPdis,
                    hp:
                      incomingUs.status === "dead"
                        ? { ...prev.hp, current: 0 }
                        : prev.hp,
                  };
                });
              }
            }
          },
          (err) => console.warn("Fetch own state failed:", err.message),
        );
    };

    const poller = createVisibilityPoller(fetchOwnState, {
      intervalMs: 45000,
      minWakeGapMs: 2000,
      runImmediately: true,
    });

    const channel = supabase
      .channel(`player_changes_${userUid}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "players",
          filter: `id=eq.${userUid}`,
        },
        (payload) => {
          if (payload.new && payload.new.data) {
            const newEp = normalizeEpValue(payload.new.data.ep, authoritativeEpRef.current);
            authoritativeEpRef.current = newEp;
            const hasRemoteProfile = isCharacterProfileId(payload.new.data.profile);
            const incomingProfile = hasRemoteProfile
              ? normalizeCharacterProfile(payload.new.data.profile)
              : undefined;
            const incomingAuthLv = normalizeLevel(
              payload.new.data.lv ?? authoritativeLvRef.current,
              payload.new.data.variables,
              incomingProfile,
            );
            authoritativeLvRef.current = incomingAuthLv;
            const incomingUs = normalizeUltimoSuspiroState(
              payload.new.data.ultimoSuspiro,
              payload.new.data.hp?.current,
            );
            authoritativeUltimoSuspiroRef.current = incomingUs;

            const hasRemotePdis = Array.isArray(payload.new.data.pdis);
            const incomingPdis = hasRemotePdis
              ? normalizePdis(payload.new.data.pdis, [])
              : authoritativePdisRef.current;
            if (hasRemotePdis) {
              authoritativePdisRef.current = incomingPdis;
            }

            if (!pendingUpdatesRef.current) {
              setMainState((prev: any) => {
                const newHp = payload.new.data.hp;
                const newPe = payload.new.data.pe;
                const newSm = payload.new.data.sm;
                const newStatusEffects = Array.isArray(payload.new.data.statusEffects)
                  ? payload.new.data.statusEffects
                  : prev.statusEffects || EMPTY_STATUS_EFFECTS;
                const statusChanged = !areStatusEffectsEqual(
                  prev.statusEffects,
                  newStatusEffects,
                );
                const epChanged = normalizeEpValue(prev.ep, 0) !== newEp;
                const nextProfile = incomingProfile ?? normalizeCharacterProfile(prev.profile);
                const profileChanged =
                  Boolean(incomingProfile) &&
                  normalizeCharacterProfile(prev.profile) !== nextProfile;
                const newLv = normalizeLevel(incomingAuthLv, prev.variables, nextProfile);
                const lvChanged = normalizeLevel(prev.lv, prev.variables, nextProfile) !== newLv;
                const usChanged =
                  JSON.stringify(prev.ultimoSuspiro || null) !==
                  JSON.stringify(incomingUs);
                const nextPdis = hasRemotePdis
                  ? incomingPdis
                  : normalizePdis(prev.pdis, []);
                const pdisChanged =
                  hasRemotePdis &&
                  JSON.stringify(normalizePdis(prev.pdis, [])) !==
                    JSON.stringify(nextPdis);
                if (
                  prev.hp.current !== newHp.current ||
                  prev.pe.current !== newPe.current ||
                  (newSm && prev.sm?.current !== newSm.current) ||
                  prev.hp.max !== newHp.max ||
                  prev.pe.max !== newPe.max ||
                  (newSm && prev.sm?.max !== newSm.max) ||
                  statusChanged ||
                  epChanged ||
                  lvChanged ||
                  profileChanged ||
                  usChanged ||
                  pdisChanged
                ) {
                  return {
                    ...prev,
                    hp: newHp,
                    pe: newPe,
                    sm: newSm || prev.sm,
                    ep: newEp,
                    lv: newLv,
                    profile: nextProfile,
                    statusEffects: newStatusEffects,
                    ultimoSuspiro: incomingUs,
                    pdis: nextPdis,
                  };
                }
                return prev;
              });
            } else {
              setMainState((prev: any) => {
                const activeProf = normalizeCharacterProfile(prev.profile);
                const nextLv = normalizeLevel(incomingAuthLv, prev.variables, activeProf);
                const epDiff = normalizeEpValue(prev.ep, 0) !== newEp;
                const lvDiff = normalizeLevel(prev.lv, prev.variables, activeProf) !== nextLv;
                const usDiff =
                  JSON.stringify(prev.ultimoSuspiro || null) !==
                  JSON.stringify(incomingUs);
                const nextPdis = hasRemotePdis
                  ? incomingPdis
                  : normalizePdis(prev.pdis, []);
                const pdisDiff =
                  hasRemotePdis &&
                  JSON.stringify(normalizePdis(prev.pdis, [])) !==
                    JSON.stringify(nextPdis);
                if (!epDiff && !lvDiff && !usDiff && !pdisDiff) return prev;
                return {
                  ...prev,
                  ep: newEp,
                  lv: nextLv,
                  ultimoSuspiro: incomingUs,
                  pdis: nextPdis,
                  hp:
                    incomingUs.status === "dead"
                      ? { ...prev.hp, current: 0 }
                      : prev.hp,
                };
              });
            }
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "players",
          filter: `id=eq.${userUid}`,
        },
        () => {
          if (currentPage !== "mestre") {
            setIsOnline(false);
            setMainState((prev: any) => ({
              ...prev,
              history: [
                '<span style="color: #ffaa00;">Você foi desconectado pelo Mestre. Vá em "Conexão" para reconectar.</span>',
                ...prev.history,
              ],
            }));
          }
        },
      )
      .subscribe();

    return () => {
      poller.stop();
      supabase.removeChannel(channel);
    };
  }, [userUid, currentPage]);

  useEffect(() => {
    const fetchMasterState = () => {
      supabase
        .from("players")
        .select("id, data")
        .in("id", ["MASTER_STATE", "TABLETOP_GRID", SCENE_BACKGROUND_RECORD_ID])
        .then(
          ({ data, error }) => {
            if (error) {
              console.warn("Error fetching master global state:", error.message);
              return;
            }
            if (!Array.isArray(data)) return;
            for (const row of data) {
              if (row.id === "MASTER_STATE" && row.data?.modeConfig) {
                const enforcedRlConfig: GameModeConfig = {
                  globalMode: "rl",
                  playerModes: {},
                };
                setGameModeConfig((prev: any) => {
                  if (JSON.stringify(prev) !== JSON.stringify(enforcedRlConfig)) {
                    try {
                      localStorage.setItem(
                        "demologia_game_mode_config",
                        JSON.stringify(enforcedRlConfig),
                      );
                    } catch {}
                    return enforcedRlConfig;
                  }
                  return prev;
                });
              } else if (row.id === "TABLETOP_GRID" && row.data) {
                setGlobalGridState((prev: any) => {
                  if (JSON.stringify(prev) !== JSON.stringify(row.data)) {
                    return row.data;
                  }
                  return prev;
                });
              } else if (
                row.id === SCENE_BACKGROUND_RECORD_ID &&
                row.data?.sceneBackground
              ) {
                const incomingBg = normalizeSceneBackgroundPayload(
                  row.data.sceneBackground,
                );
                if (incomingBg) {
                  applySceneBackgroundLocally(incomingBg);
                }
              }
            }
          },
          (err) =>
            console.warn("Fetch master global state request failed:", err.message),
        );
    };

    const poller = createVisibilityPoller(fetchMasterState, {
      intervalMs: 45000,
      minWakeGapMs: 2000,
      runImmediately: true,
    });

    const channel = supabase
      .channel("global_state_updates", {
        config: { broadcast: { ack: false, self: true } },
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: "id=eq.MASTER_STATE",
        },
        (payload) => {
          const newRecord = payload.new as any;
          if (newRecord?.data?.modeConfig) {
            const enforcedRlConfig: GameModeConfig = {
              globalMode: "rl",
              playerModes: {},
            };
            setGameModeConfig((prev: any) => {
              if (JSON.stringify(prev) !== JSON.stringify(enforcedRlConfig)) {
                try {
                  localStorage.setItem("demologia_game_mode_config", JSON.stringify(enforcedRlConfig));
                } catch {}
                return enforcedRlConfig;
              }
              return prev;
            });
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: "id=eq.TABLETOP_GRID",
        },
        (payload) => {
          const newRecord = payload.new as any;
          if (newRecord?.data) {
            setGlobalGridState((prev: any) => {
              if (JSON.stringify(prev) !== JSON.stringify(newRecord.data))
                return newRecord.data;
              return prev;
            });
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `id=eq.${SCENE_BACKGROUND_RECORD_ID}`,
        },
        (payload) => {
          const newRecord = payload.new as any;
          if (newRecord?.data?.sceneBackground) {
            const incomingBg = normalizeSceneBackgroundPayload(
              newRecord.data.sceneBackground,
            );
            if (incomingBg) {
              applySceneBackgroundLocally(incomingBg);
            }
          }
        },
      )
      .on("broadcast", { event: "mode_update" }, ({ payload }) => {
        if (isValidModeConfigPayload(payload)) {
          const enforcedRlConfig: GameModeConfig = {
            globalMode: "rl",
            playerModes: {},
          };
          setGameModeConfig((prev: any) => {
            if (JSON.stringify(prev) !== JSON.stringify(enforcedRlConfig)) {
              try {
                localStorage.setItem("demologia_game_mode_config", JSON.stringify(enforcedRlConfig));
              } catch {}
              return enforcedRlConfig;
            }
            return prev;
          });
        }
      })
      .on("broadcast", { event: "grid_broadcast" }, ({ payload }) => {
        if (payload && typeof payload === "object" && !Array.isArray(payload)) {
          setGlobalGridState((prev: any) => {
            if (JSON.stringify(prev) !== JSON.stringify(payload))
              return payload;
            return prev;
          });
        }
      })
      .on("broadcast", { event: "status_effects_update" }, ({ payload }) => {
        if (!isValidTargetBroadcastPayload(payload)) return;
        const incomingEffects: StatusEffect[] = Array.isArray(payload.statusEffects)
          ? payload.statusEffects
          : EMPTY_STATUS_EFFECTS;
        if (payload.playerId === userUidRef.current) {
          setMainState((prev: any) =>
            areStatusEffectsEqual(prev.statusEffects, incomingEffects)
              ? prev
              : {
                  ...prev,
                  statusEffects: incomingEffects,
                },
          );
        } else if (String(payload.playerId).startsWith("EXTRA_FICHA_")) {
          const sheetId = String(payload.playerId).replace("EXTRA_FICHA_", "");
          setExtraFichas((prev) => {
            let changed = false;
            const next = prev.map((f) => {
              if (
                f.id === sheetId &&
                !areStatusEffectsEqual(f.statusEffects, incomingEffects)
              ) {
                changed = true;
                return { ...f, statusEffects: incomingEffects };
              }
              return f;
            });
            return changed ? next : prev;
          });
        }
      })
      .on("broadcast", { event: "pdis_update" }, ({ payload }) => {
        if (!isValidTargetBroadcastPayload(payload)) return;
        const incomingPdis = normalizePdis(payload.pdis, []);
        if (payload.playerId === userUidRef.current) {
          authoritativePdisRef.current = incomingPdis;
          setMainState((prev: any) => ({
            ...prev,
            pdis: incomingPdis,
          }));
        } else if (String(payload.playerId).startsWith("EXTRA_FICHA_")) {
          const sheetId = String(payload.playerId).replace("EXTRA_FICHA_", "");
          setExtraFichas((prev) =>
            prev.map((f) =>
              f.id === sheetId ? { ...f, pdis: incomingPdis } : f
            )
          );
        }
        setPlayers((current) =>
          current.map((pl) =>
            pl.id === payload.playerId ? { ...pl, pdis: incomingPdis } : pl
          )
        );
      })
      .on("broadcast", { event: "ep_update" }, ({ payload }) => {
        if (!isValidTargetBroadcastPayload(payload)) return;
        const incomingEp = normalizeEpValue(payload.ep, 0);
        if (payload.playerId === userUidRef.current) {
          authoritativeEpRef.current = incomingEp;
          setMainState((prev: any) =>
            normalizeEpValue(prev.ep, 0) !== incomingEp
              ? { ...prev, ep: incomingEp }
              : prev
          );
        } else if (String(payload.playerId).startsWith("EXTRA_FICHA_")) {
          const sheetId = String(payload.playerId).replace("EXTRA_FICHA_", "");
          setExtraFichas((prev) =>
            prev.map((f) =>
              f.id === sheetId ? { ...f, ep: incomingEp } : f
            )
          );
        }
      })
      .on("broadcast", { event: "lv_update" }, ({ payload }) => {
        if (!isValidTargetBroadcastPayload(payload)) return;
        if (payload.playerId === userUidRef.current) {
          setMainState((prev: any) => {
            const prof = normalizeCharacterProfile(prev?.profile);
            const incomingLv = normalizeLevel(payload.lv, prev?.variables, prof);
            authoritativeLvRef.current = incomingLv;
            return normalizeLevel(prev?.lv, prev?.variables, prof) !== incomingLv
              ? { ...prev, lv: incomingLv }
              : prev;
          });
        } else if (String(payload.playerId).startsWith("EXTRA_FICHA_")) {
          const sheetId = String(payload.playerId).replace("EXTRA_FICHA_", "");
          setExtraFichas((prev) =>
            prev.map((f) =>
              f.id === sheetId
                ? {
                    ...f,
                    lv: normalizeLevel(
                      payload.lv,
                      f.variables,
                      normalizeCharacterProfile(f.profile),
                    ),
                  }
                : f
            )
          );
        }
      })
      .on("broadcast", { event: "profile_update" }, ({ payload }) => {
        if (!isValidTargetBroadcastPayload(payload)) return;
        const incomingProfile = normalizeCharacterProfile(payload.profile);
        if (payload.playerId === userUidRef.current) {
          setMainState((prev: any) =>
            normalizeCharacterProfile(prev?.profile) !== incomingProfile
              ? { ...prev, profile: incomingProfile }
              : prev,
          );
        } else if (String(payload.playerId).startsWith("EXTRA_FICHA_")) {
          const sheetId = String(payload.playerId).replace("EXTRA_FICHA_", "");
          setExtraFichas((prev) =>
            prev.map((f) =>
              f.id === sheetId ? { ...f, profile: incomingProfile } : f,
            ),
          );
        }
        setPlayers((current) =>
          current.map((pl) =>
            pl.id === payload.playerId ? { ...pl, profile: incomingProfile } : pl,
          ),
        );
      })
      .on("broadcast", { event: "ultimo_suspiro_event" }, ({ payload }) => {
        if (!payload || typeof payload !== "object") return;
        const eventId = typeof payload.eventId === "string" ? payload.eventId : "";
        if (eventId && seenUltimoSuspiroEventsRef.current.has(eventId)) return;
        if (eventId) {
          seenUltimoSuspiroEventsRef.current.add(eventId);
          if (seenUltimoSuspiroEventsRef.current.size > 60) {
            const first = seenUltimoSuspiroEventsRef.current.values().next().value;
            if (first) seenUltimoSuspiroEventsRef.current.delete(first);
          }
        }

        const targetId = typeof payload.playerId === "string" ? payload.playerId : "";
        const incomingUs = payload.ultimoSuspiro
          ? normalizeUltimoSuspiroState(payload.ultimoSuspiro, payload.hpCurrent)
          : undefined;
        const incomingHp =
          typeof payload.hpCurrent === "number" && Number.isFinite(payload.hpCurrent)
            ? Math.max(0, Math.trunc(payload.hpCurrent))
            : undefined;

        if (incomingUs && targetId) {
          if (targetId === userUidRef.current) {
            authoritativeUltimoSuspiroRef.current = incomingUs;
            setMainState((prev: any) => ({
              ...prev,
              ultimoSuspiro: incomingUs,
              hp:
                incomingHp !== undefined
                  ? { ...prev.hp, current: incomingHp }
                  : prev.hp,
            }));
          } else if (targetId.startsWith("EXTRA_FICHA_")) {
            const sheetId = targetId.replace("EXTRA_FICHA_", "");
            setExtraFichas((prev) =>
              prev.map((f) =>
                f.id === sheetId
                  ? {
                      ...f,
                      ultimoSuspiro: incomingUs,
                      hp:
                        incomingHp !== undefined
                          ? { ...f.hp, current: incomingHp }
                          : f.hp,
                    }
                  : f,
              ),
            );
          } else {
            setPlayers((current) =>
              current.map((pl) =>
                pl.id === targetId
                  ? {
                      ...pl,
                      ultimoSuspiro: incomingUs,
                      hp:
                        incomingHp !== undefined
                          ? { ...pl.hp, current: incomingHp }
                          : pl.hp,
                    }
                  : pl,
              ),
            );
          }
        }

        const events: UltimoSuspiroEventType[] = Array.isArray(payload.events)
          ? payload.events
          : [];
        if (events.length > 0) {
          const headlineEvent = events[events.length - 1];
          const notif = formatUltimoSuspiroNotification(
            headlineEvent,
            typeof payload.characterName === "string" ? payload.characterName : "Personagem",
            {
              failures: incomingUs?.failures,
              healedHp: typeof payload.healedHp === "number" ? payload.healedHp : undefined,
              roll: payload.roll,
            },
          );
          setRollToast({
            id: Date.now(),
            kind: "ultimo_suspiro",
            formula: notif.title,
            result: notif.badgeText,
            details: notif.message,
            eventSeverity: notif.severity,
          });
        }
      })
      .on("broadcast", { event: "turn_notify" }, ({ payload }) => {
        if (!payload || typeof payload !== "object") return;
        const targetId =
          typeof payload.targetPlayerId === "string" ? payload.targetPlayerId : "";
        if (!targetId || targetId !== userUidRef.current) return;
        const roundNum = typeof payload.round === "number" ? payload.round : 1;
        const charName =
          typeof payload.characterName === "string" && payload.characterName.trim()
            ? payload.characterName.trim()
            : "Seu Personagem";
        setRollToast({
          id: Date.now(),
          formula: `RODADA ${roundNum}`,
          result: "SUA VEZ",
          details: `${charName}: é o seu turno na iniciativa.`,
          critical: "crit",
        });
      })
      .on("broadcast", { event: "scene_fade" }, ({ payload }) => {
        const cue = normalizeSceneFadeCuePayload(payload);
        if (!cue) return;
        runLocalScreenFadeOverlay(cue);
      })
      .on("broadcast", { event: "scene_background" }, ({ payload }) => {
        const incomingBg = normalizeSceneBackgroundPayload(payload);
        if (!incomingBg) return;
        applySceneBackgroundLocally(incomingBg);
      })
      .subscribe();

    globalChannelRef.current = channel;

    return () => {
      poller.stop();
      supabase.removeChannel(channel);
    };
  }, []);

  // Global synchronization and real-time subscription for EXTRA CHARACTER SHEETS (for all connected users)
  useEffect(() => {
    if (!userUid || !isOnline) return;

    const fetchExtraFichasGlobal = () => {
      supabase
        .from("players")
        .select("id, data")
        .like("id", "EXTRA_FICHA_%")
        .then(({ data, error }) => {
          if (error) {
            handleSupabaseError(error, "Buscar Fichas Extras (Global)");
          }
          if (!error && data) {
            setExtraFichas((prev) => {
              let changed = false;
              let updated = prev;
              data.forEach((row) => {
                const sheetId = row.id.replace("EXTRA_FICHA_", "");
                const sheetProfile = normalizeCharacterProfile(row.data?.profile);
                const sheetData = {
                  ...row.data,
                  profile: sheetProfile,
                  lv: normalizeLevel(
                    row.data?.lv,
                    row.data?.variables,
                    isCharacterProfileId(row.data?.profile) ? sheetProfile : undefined,
                  ),
                  id: sheetId,
                  synchronized: true,
                };
                const idx = updated.findIndex((f) => f.id === sheetId);
                if (idx >= 0) {
                  if (updated[idx].last_local_edit) return;
                  if (JSON.stringify(updated[idx]) !== JSON.stringify(sheetData)) {
                    if (!changed) {
                      updated = [...updated];
                      changed = true;
                    }
                    updated[idx] = sheetData;
                  }
                } else {
                  if (!changed) {
                    updated = [...updated];
                    changed = true;
                  }
                  updated.push(sheetData);
                }
              });
              return changed ? updated : prev;
            });
          }
        });
    };

    const poller = createVisibilityPoller(fetchExtraFichasGlobal, {
      intervalMs: 45000,
      minWakeGapMs: 2000,
      runImmediately: true,
    });

    const channel = supabase
      .channel("global_extra_fichas_channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        (payload) => {
          const newRec = payload.new as any;
          const oldRec = payload.old as any;
          const eventId = newRec?.id || oldRec?.id;
          if (eventId?.startsWith("EXTRA_FICHA_")) {
            const sheetId = eventId.replace("EXTRA_FICHA_", "");
            if (payload.eventType === "DELETE") {
              setExtraFichas((prev) => prev.filter((f) => f.id !== sheetId));
            } else if (newRec && newRec.data) {
              setExtraFichas((prev) => {
                const existingIndex = prev.findIndex((f) => f.id === sheetId);
                const sheetProfile = normalizeCharacterProfile(newRec.data?.profile);
                const sheetData = {
                  ...newRec.data,
                  profile: sheetProfile,
                  lv: normalizeLevel(
                    newRec.data?.lv,
                    newRec.data?.variables,
                    isCharacterProfileId(newRec.data?.profile) ? sheetProfile : undefined,
                  ),
                  id: sheetId,
                  synchronized: true,
                };
                if (existingIndex >= 0) {
                  const prevF = prev[existingIndex];
                  if (prevF.last_local_edit) return prev;
                  if (JSON.stringify(prevF) === JSON.stringify(sheetData)) return prev;
                  const updated = [...prev];
                  updated[existingIndex] = sheetData;
                  return updated;
                } else {
                  return [sheetData, ...prev];
                }
              });
            }
          }
        }
      )
      .subscribe();

    return () => {
      poller.stop();
      supabase.removeChannel(channel);
    };
  }, [userUid, isOnline]);

  useEffect(() => {
    if ((currentPage === "mestre" || isMestreAuth) && userUid) {
      const fetchPlayersList = () => {
        supabase
          .from("players")
          .select("id, data")
          .not("id", "like", "OST_FILE_%")
          .not("id", "like", "EXTRA_FICHA_%")
          .not("id", "like", "HANDOUTS_INDIV_%")
          .not("id", "like", "MINIGAME_%")
          .not("id", "like", "MASTER_PUSH_%")
          .not("id", "like", "CHAT_%")
          .not("id", "eq", "MASTER_STATE")
          .not("id", "eq", "MASTER_EVENTS")
          .not("id", "eq", "HANDOUTS_MASTER")
          .not("id", "eq", "HANDOUTS_SHARED")
          .not("id", "eq", "TABLETOP_GRID")
          .not("id", "eq", "CADERNO_CAMPO_SHARED")
          .not("id", "eq", "MASTER_LIBRARY")
          .not("id", "eq", SCENE_BACKGROUND_RECORD_ID)
          .not("id", "like", "SOUNDBOARD_%")
          .not("id", "like", "MASTER_NOTE_%")
          .not("id", "like", "CREATURE_%")
          .not("id", "like", "TABLETOP_THEME_%")
          .then(
            ({ data, error }) => {
              if (error) {
                const msg = error.message || '';
                if (
                  msg.toLowerCase().includes("failed to fetch") ||
                  msg.toLowerCase().includes("fetch") ||
                  msg.toLowerCase().includes("typeerror") ||
                  msg.toLowerCase().includes("network")
                ) {
                  console.warn("Error fetching players (connection):", msg);
                } else {
                  console.error("Error fetching players:", msg);
                }
                handleSupabaseError(error, "Buscar Lista de Jogadores");
              } else if (data) {
                setPlayers((current) => {
                  const mapped = data
                    .filter((d) => !isSystemRecordId(d.id))
                    .map((d) => {
                      const prof = normalizeCharacterProfile(d.data?.profile);
                      return {
                        id: d.id,
                        ...(d.data || {}),
                        profile: prof,
                        lv: normalizeLevel(
                          d.data?.lv,
                          d.data?.variables,
                          isCharacterProfileId(d.data?.profile) ? prof : undefined,
                        ),
                      };
                    });
                  if (
                    buildPlayersRevisionSignature(current) !==
                    buildPlayersRevisionSignature(mapped)
                  ) {
                    return mapped;
                  }
                  return current;
                });
              }
            },
            (err) => console.warn("Fetch players list failed:", err.message),
          );
      };

      const poller = createVisibilityPoller(fetchPlayersList, {
        intervalMs: 45000,
        minWakeGapMs: 2000,
        runImmediately: true,
      });

      const channel = supabase
        .channel("players_list_channel")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "players" },
          (payload) => {
            const newRec = payload.new as any;
            const oldRec = payload.old as any;
            const eventId = newRec?.id || oldRec?.id;

            if (!eventId || isSystemRecordId(eventId)) {
              return;
            }

            setPlayers((current) => {
              let existing = [...current];
              if (payload.eventType === "DELETE") {
                return existing.filter((p) => p.id !== oldRec?.id);
              }
              if (!newRec?.id) return existing;
              const prof = normalizeCharacterProfile(newRec.data?.profile);
              const formatted = {
                id: newRec.id,
                ...(newRec.data || {}),
                profile: prof,
                lv: normalizeLevel(
                  newRec.data?.lv,
                  newRec.data?.variables,
                  isCharacterProfileId(newRec.data?.profile) ? prof : undefined,
                ),
              };
              const index = existing.findIndex((p) => p.id === newRec.id);
              if (index >= 0) existing[index] = formatted;
              else existing.push(formatted);
              return existing;
            });
          },
        )
        .subscribe();

      return () => {
        poller.stop();
        supabase.removeChannel(channel);
      };
    }
  }, [currentPage, isMestreAuth, userUid]);

  const vibrate = (ms: number | number[] = 50) => {
    if (!playerSettings.hapticsEnabled) return;
    if (navigator.vibrate) navigator.vibrate(ms as any);
  };

  const parseAndRoll = (
    formula: string,
    customVars?: Record<string, number | string>,
  ) => {
    const varsToUse = customVars || state.variables;
    return evaluateDiceFormula(
      formula,
      varsToUse,
      Math.random,
      effectivePdisForRolls,
    );
  };

  const triggerShake = () => {
    if (!playerSettings.screenShakeEnabled) return;
    setIsShaking(false);
    setTimeout(() => setIsShaking(true), 10);
  };

  const addToHistory = (text: string) => {
    setState((prev: any) => ({
      ...prev,
      history: [text, ...prev.history].slice(0, 20),
    }));
  };

  const emitUltimoSuspiroEvents = (params: {
    targetPlayerId?: string;
    characterName: string;
    ultimoSuspiro: UltimoSuspiroState;
    nextHp: number;
    events: UltimoSuspiroEventType[];
    roll?: UltimoSuspiroRollSummary;
    healedHp?: number;
    logToActiveHistory?: boolean;
  }) => {
    if (!params.events || params.events.length === 0) return;

    const eventId = `us_evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    seenUltimoSuspiroEventsRef.current.add(eventId);
    if (seenUltimoSuspiroEventsRef.current.size > 60) {
      const first = seenUltimoSuspiroEventsRef.current.values().next().value;
      if (first) seenUltimoSuspiroEventsRef.current.delete(first);
    }

    const headlineEvent = params.events[params.events.length - 1];
    const headlineNotif = formatUltimoSuspiroNotification(
      headlineEvent,
      params.characterName,
      {
        failures: params.ultimoSuspiro.failures,
        healedHp: params.healedHp,
        roll: params.roll,
      },
    );

    setRollToast({
      id: Date.now(),
      kind: "ultimo_suspiro",
      formula: headlineNotif.title,
      result: headlineNotif.badgeText,
      details: headlineNotif.message,
      eventSeverity: headlineNotif.severity,
    });

    if (params.logToActiveHistory) {
      const logLines = params.events.map((evt) => {
        const notif = formatUltimoSuspiroNotification(evt, params.characterName, {
          failures: params.ultimoSuspiro.failures,
          healedHp: params.healedHp,
          roll: params.roll,
        });
        const color =
          notif.severity === "critical" || notif.severity === "resurrection"
            ? "#34d399"
            : notif.severity === "dead"
              ? "#a1a1aa"
              : "#f87171";
        return `<span style="color: ${color};"><b>${notif.title}</b>: ${sanitizeRollHistoryHtml(notif.message)}</span>`;
      });
      for (const line of logLines) {
        addToHistory(line);
      }
    }

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "ultimo_suspiro_event",
        payload: {
          eventId,
          playerId: params.targetPlayerId || "",
          characterName: params.characterName,
          ultimoSuspiro: params.ultimoSuspiro,
          hpCurrent: params.nextHp,
          events: params.events,
          roll: params.roll,
          healedHp: params.healedHp,
        },
      });
    } catch (err) {
      console.warn("Erro ao enviar broadcast ultimo_suspiro_event:", err);
    }
  };

  const handleUltimoSuspiroAttemptStart = () => {
    const currentTargetId =
      effectiveActiveFichaId === "main"
        ? userUid || ""
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;
    emitUltimoSuspiroEvents({
      targetPlayerId: currentTargetId,
      characterName: state.name || "Personagem",
      ultimoSuspiro: state.ultimoSuspiro,
      nextHp: state.hp.current,
      events: ["attempting"],
      logToActiveHistory: true,
    });
  };

  const handleUltimoSuspiroResolve = (payload: {
    testResult: UltimoSuspiroRollSummary;
    turnToken: string;
  }) => {
    const outcome = applySurvivalTestResult({
      prevUltimoSuspiro: state.ultimoSuspiro,
      currentHp: state.hp.current,
      maxHp: state.hp.max,
      testResult: payload.testResult,
      turnToken: payload.turnToken,
    });

    if (outcome.ignored) {
      return {
        appliedHp: state.hp.current,
        nextFailures: state.ultimoSuspiro.failures,
        isDead: state.ultimoSuspiro.status === "dead",
        coinFlipAvailable: outcome.coinFlipAvailable,
        ignored: true,
      };
    }

    if (effectiveActiveFichaId === "main") {
      authoritativeUltimoSuspiroRef.current = outcome.ultimoSuspiro;
    }

    setState((prev: any) => ({
      ...prev,
      hp: {
        ...prev.hp,
        current: outcome.nextHp,
      },
      ultimoSuspiro: outcome.ultimoSuspiro,
    }));

    playDiceRollSound({
      ostAudioAccepted,
      critical: payload.testResult.isCritical ? "crit" : "fumble",
      enabled: playerSettings.diceSoundEnabled,
    });
    vibrate(payload.testResult.isCritical ? [40, 40, 80] : [120, 60, 120]);

    const currentTargetId =
      effectiveActiveFichaId === "main"
        ? userUid || ""
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;

    emitUltimoSuspiroEvents({
      targetPlayerId: currentTargetId,
      characterName: state.name || "Personagem",
      ultimoSuspiro: outcome.ultimoSuspiro,
      nextHp: outcome.nextHp,
      events: outcome.events,
      roll: payload.testResult,
      healedHp: payload.testResult.isCritical ? outcome.nextHp : 0,
      logToActiveHistory: true,
    });

    return {
      appliedHp: outcome.nextHp,
      nextFailures: outcome.ultimoSuspiro.failures,
      isDead: outcome.ultimoSuspiro.status === "dead",
      coinFlipAvailable: outcome.coinFlipAvailable,
      ignored: false,
    };
  };

  const handleUltimoSuspiroCoinFlip = (payload: {
    choice: CoinSide;
    landed: CoinSide;
  }) => {
    const outcome = resolveLastChanceCoinFlip({
      prevUltimoSuspiro: state.ultimoSuspiro,
      choice: payload.choice,
      coinRoller: () => payload.landed,
    });

    if (outcome.ignored) {
      return {
        won: false,
        nextFailures: state.ultimoSuspiro.failures,
        isDead: state.ultimoSuspiro.status === "dead",
        ignored: true,
      };
    }

    if (effectiveActiveFichaId === "main") {
      authoritativeUltimoSuspiroRef.current = outcome.ultimoSuspiro;
    }

    setState((prev: any) => ({
      ...prev,
      ultimoSuspiro: outcome.ultimoSuspiro,
    }));

    playDiceRollSound({
      ostAudioAccepted,
      critical: outcome.won ? "crit" : "fumble",
      enabled: playerSettings.diceSoundEnabled,
    });
    vibrate(outcome.won ? [45, 35, 90] : [160, 70, 160]);

    const currentTargetId =
      effectiveActiveFichaId === "main"
        ? userUid || ""
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;

    emitUltimoSuspiroEvents({
      targetPlayerId: currentTargetId,
      characterName: state.name || "Personagem",
      ultimoSuspiro: outcome.ultimoSuspiro,
      nextHp: 0,
      events: outcome.events,
      logToActiveHistory: true,
    });

    return {
      coinFlip: outcome.coinFlip,
      won: outcome.won,
      nextFailures: outcome.ultimoSuspiro.failures,
      isDead: outcome.ultimoSuspiro.status === "dead",
      ignored: false,
    };
  };

  const executeRoll = (formulaToRoll: string, label?: string) => {
    if (state.ultimoSuspiro.status === "dead" && !isMestreAuth) {
      setRollToast({
        id: Date.now(),
        kind: "ultimo_suspiro",
        formula: "MORTE DEFINITIVA",
        result: "3/3",
        details: "Personagem morto não pode realizar ações. Apenas o Mestre pode reviver.",
        eventSeverity: "dead",
      });
      return;
    }
    vibrate(50);
    const roll = parseAndRoll(formulaToRoll);
    if (roll) {
      playDiceRollSound({
        ostAudioAccepted,
        critical: roll.critical,
        enabled: playerSettings.diceSoundEnabled,
      });
      const displayFormula = label ? `${label} (${roll.formula})` : roll.formula;
      setLastRollResult({ ...roll, formula: displayFormula });
      if (playerSettings.showRollNotifications) {
        setRollToast({
          id: Date.now(),
          formula: displayFormula,
          result: roll.result,
          details: roll.details,
          critical: roll.critical,
        });
      }
      addToHistory(
        `Rolou: <b>${displayFormula}</b> <br><span style="font-size:11px">${roll.details}</span> <br><span class="log-result">Resultado: ${roll.result}</span>`,
      );
      triggerShake();
    } else {
      addToHistory(
        '<span style="color: #ffaa00;">Fórmula manual inválida.</span>',
      );
    }
  };

  // Executa fórmulas personalizadas apresentando o resultado EXCLUSIVAMENTE via notificação (sem histórico)
  const executeCustomFormulaRoll = (
    formulaToRoll: string,
    label?: string,
  ): boolean => {
    if (state.ultimoSuspiro.status === "dead" && !isMestreAuth) {
      setRollToast({
        id: Date.now(),
        kind: "ultimo_suspiro",
        formula: "MORTE DEFINITIVA",
        result: "3/3",
        details: "Personagem morto não pode realizar ações. Apenas o Mestre pode reviver.",
        eventSeverity: "dead",
      });
      return false;
    }
    const roll = parseAndRoll(formulaToRoll);
    if (!roll) return false;
    vibrate(50);
    playDiceRollSound({
      ostAudioAccepted,
      critical: roll.critical,
      enabled: playerSettings.diceSoundEnabled,
    });
    const displayFormula = label ? `${label} (${roll.formula})` : roll.formula;
    if (playerSettings.showRollNotifications) {
      setRollToast({
        id: Date.now(),
        formula: displayFormula,
        result: roll.result,
        details: roll.details,
        critical: roll.critical,
      });
    }
    return true;
  };

  const processManualRoll = () => {
    executeRoll(diceInput);
  };

  const updateStat = (
    stat: "hp" | "pe" | "sm",
    field: "current" | "max",
    val: number,
  ) => {
    if ((stat === "hp" || stat === "sm") && field === "current") vibrate(100);
    if (stat === "hp" && field === "current") {
      const reconciled = reconcileHpChangeForUltimoSuspiro({
        prevUltimoSuspiro: state.ultimoSuspiro,
        prevHp: state.hp.current,
        nextHp: val || 0,
        maxHp: state.hp.max,
        isMaster: isMestreAuth,
      });

      if (reconciled.blockedDeadEdit) {
        setRollToast({
          id: Date.now(),
          kind: "ultimo_suspiro",
          formula: "MORTE DEFINITIVA",
          result: "3/3",
          details: "Cura normal não reverte morte definitiva. Apenas o Mestre pode reviver.",
          eventSeverity: "dead",
        });
        return;
      }

      if (effectiveActiveFichaId === "main") {
        authoritativeUltimoSuspiroRef.current = reconciled.ultimoSuspiro;
      }

      setState((prev: any) => ({
        ...prev,
        hp: { ...prev.hp, current: reconciled.hpCurrent },
        ultimoSuspiro: reconciled.ultimoSuspiro,
      }));

      if (reconciled.events.length > 0) {
        vibrate([120, 60, 120]);
        const currentTargetId =
          effectiveActiveFichaId === "main"
            ? userUid || ""
            : `EXTRA_FICHA_${effectiveActiveFichaId}`;
        emitUltimoSuspiroEvents({
          targetPlayerId: currentTargetId,
          characterName: state.name || "Personagem",
          ultimoSuspiro: reconciled.ultimoSuspiro,
          nextHp: reconciled.hpCurrent,
          events: reconciled.events,
          logToActiveHistory: true,
        });
      }
      return;
    }

    setState((prev: any) => ({
      ...prev,
      [stat]: { ...prev[stat], [field]: val || 0 },
    }));
  };

  const applyAutoMaxToState = (prevState: any, newVars: Record<string, number | string>) => {
    if (prevState.autoMaxStats === false) {
      return { ...prevState, variables: newVars };
    }
    const { hpMax: rawHpMax, peMax, smMax: rawSmMax } = calculateMaxStats(newVars);
    const survivalCond = normalizeSurvivalBarsState(prevState?.survival).conditions;
    const maskDelta = normalizeCharacterMaskState(prevState?.maskState);
    const hpMax = Math.max(
      1,
      rawHpMax - (survivalCond?.appliedHpMaxPenalty ?? 0) + maskDelta.appliedHpDelta,
    );
    const smMax = Math.max(
      1,
      rawSmMax - (survivalCond?.appliedSmMaxPenalty ?? 0) + maskDelta.appliedSmDelta,
    );
    return {
      ...prevState,
      variables: newVars,
      hp: {
        ...prevState.hp,
        max: hpMax,
        current: Math.min(prevState.hp?.current ?? hpMax, hpMax),
      },
      pe: {
        ...prevState.pe,
        max: peMax,
        current: Math.min(prevState.pe?.current ?? peMax, peMax),
      },
      sm: {
        ...prevState.sm,
        max: smMax,
        current: Math.min(prevState.sm?.current ?? smMax, smMax),
      },
    };
  };

  const removeVariable = (key: string) => {
    if (!canRemoveStatusVariable(key)) return;
    setState((prev: any) => {
      const newVars = { ...prev.variables };
      delete newVars[key];
      return applyAutoMaxToState(prev, newVars);
    });
  };

  const updateVariable = (key: string, val: number | string) => {
    setState((prev: any) => {
      if (isDiceStatusKey(key)) {
        const cleanDie = normalizeCarnamalDie(val, "1d4");
        const newVars = { ...prev.variables, [key]: cleanDie };
        return applyAutoMaxToState(prev, newVars);
      }
      const activeProf = normalizeCharacterProfile(prev?.profile);
      const currentLv = normalizeLevel(prev?.lv, prev?.variables, activeProf);
      const currentVal = Number(prev?.variables?.[key]) || 0;
      const numericRequested = Number(val) || 0;
      const resolvedVal = resolveAttributeUpdateWithProfile({
        currentVal,
        requestedVal: numericRequested,
        lv: currentLv,
        statKey: key,
        profile: activeProf,
        min: 0,
      });
      const newVars = { ...prev.variables, [key]: resolvedVal };
      return applyAutoMaxToState(prev, newVars);
    });
  };

  const handleSelectProfile = (nextProfile: CharacterProfileId) => {
    const cleanProfile = normalizeCharacterProfile(nextProfile);
    setState((prev: any) => ({
      ...prev,
      profile: cleanProfile,
    }));
    const targetId =
      effectiveActiveFichaId === "main"
        ? userUid
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;
    if (targetId && isOnline) {
      try {
        globalChannelRef.current?.send({
          type: "broadcast",
          event: "profile_update",
          payload: {
            playerId: targetId,
            profile: cleanProfile,
          },
        });
      } catch (err) {
        console.warn("Erro ao enviar broadcast profile_update:", err);
      }
    }
  };

  const updateLevel = (nextLv: number) => {
    if (!isMestreAuth) return;
    setState((prev: any) => {
      const activeProf = normalizeCharacterProfile(prev?.profile);
      const validation = parseAndValidateLevelChange(
        nextLv,
        prev?.variables,
        activeProf,
      );
      if (!validation.ok || validation.value === undefined) {
        return prev;
      }
      if (effectiveActiveFichaId === "main") {
        authoritativeLvRef.current = validation.value;
      }
      return {
        ...prev,
        lv: validation.value,
      };
    });
  };

  const renameVariable = (oldKey: string, newKeyRaw: string) => {
    if (!canRenameStatusVariable(oldKey)) return;
    const newKey = newKeyRaw.trim().toUpperCase();
    if (newKey !== oldKey && newKey !== "") {
      setState((prev: any) => {
        const newVars = { ...prev.variables };
        newVars[newKey] = newVars[oldKey];
        delete newVars[oldKey];
        return applyAutoMaxToState(prev, newVars);
      });
    }
  };

  const forceRecalculateMaxStats = () => {
    setState((prev: any) => {
      const { hpMax: rawHpMax, peMax, smMax: rawSmMax } = calculateMaxStats(prev.variables);
      const survivalCond = normalizeSurvivalBarsState(prev?.survival).conditions;
      const maskDelta = normalizeCharacterMaskState(prev?.maskState);
      const hpMax = Math.max(
        1,
        rawHpMax - (survivalCond?.appliedHpMaxPenalty ?? 0) + maskDelta.appliedHpDelta,
      );
      const smMax = Math.max(
        1,
        rawSmMax - (survivalCond?.appliedSmMaxPenalty ?? 0) + maskDelta.appliedSmDelta,
      );
      return {
        ...prev,
        autoMaxStats: true,
        hp: {
          ...prev.hp,
          max: hpMax,
          current: Math.min(prev.hp?.current ?? hpMax, hpMax),
        },
        pe: {
          ...prev.pe,
          max: peMax,
          current: Math.min(prev.pe?.current ?? peMax, peMax),
        },
        sm: {
          ...prev.sm,
          max: smMax,
          current: Math.min(prev.sm?.current ?? smMax, smMax),
        },
      };
    });
  };

  const toggleAutoMaxStats = () => {
    setState((prev: any) => {
      const nextMode = prev.autoMaxStats === false;
      if (nextMode) {
        const { hpMax: rawHpMax, peMax, smMax: rawSmMax } = calculateMaxStats(prev.variables);
        const survivalCond = normalizeSurvivalBarsState(prev?.survival).conditions;
        const maskDelta = normalizeCharacterMaskState(prev?.maskState);
        const hpMax = Math.max(
          1,
          rawHpMax - (survivalCond?.appliedHpMaxPenalty ?? 0) + maskDelta.appliedHpDelta,
        );
        const smMax = Math.max(
          1,
          rawSmMax - (survivalCond?.appliedSmMaxPenalty ?? 0) + maskDelta.appliedSmDelta,
        );
        return {
          ...prev,
          autoMaxStats: true,
          hp: {
            ...prev.hp,
            max: hpMax,
            current: Math.min(prev.hp?.current ?? hpMax, hpMax),
          },
          pe: {
            ...prev.pe,
            max: peMax,
            current: Math.min(prev.pe?.current ?? peMax, peMax),
          },
          sm: {
            ...prev.sm,
            max: smMax,
            current: Math.min(prev.sm?.current ?? smMax, smMax),
          },
        };
      }
      return {
        ...prev,
        autoMaxStats: false,
      };
    });
  };

  const addVariable = () => {
    setState((prev: any) => {
      let counter = 1;
      let newName = `VAR${counter}`;
      while (prev.variables[newName] !== undefined) {
        counter++;
        newName = `VAR${counter}`;
      }
      return {
        ...prev,
        variables: { ...prev.variables, [newName]: 0 },
      };
    });
  };

  const toggleSkill = (id: number) => {
    vibrate(30);
    setActiveSkill(activeSkill === id ? null : id);
  };

  const addSkill = () => {
    if (state.skills.length < 8) {
      const newId = Date.now();
      setState((prev: any) => ({
        ...prev,
        skills: [
          ...prev.skills,
          { id: newId, name: "", cost: 0, desc: "", test: "", damage: "" },
        ],
      }));
      setActiveSkill(newId);
    }
  };

  const updateSkill = (id: number, field: string, val: any) => {
    setState((prev: any) => ({
      ...prev,
      skills: prev.skills.map((s: any) =>
        s.id === id
          ? { ...s, [field]: field === "cost" ? parseInt(val) || 0 : val }
          : s,
      ),
    }));
  };

  const removeSkill = (id: number) => {
    setState((prev: any) => ({
      ...prev,
      skills: prev.skills.filter((s: any) => s.id !== id),
    }));
  };

  const useSkill = (
    skill: any,
    type: "test" | "damage",
    options?: { forceSmResource?: boolean },
  ): boolean => {
    if (!canCharacterAct(state.ultimoSuspiro) && !isMestreAuth) {
      const isDead = state.ultimoSuspiro.status === "dead";
      setRollToast({
        id: Date.now(),
        kind: "ultimo_suspiro",
        formula: isDead ? "MORTE DEFINITIVA" : "ÚLTIMO SUSPIRO",
        result: `${state.ultimoSuspiro.failures}/3`,
        details: isDead
          ? "Personagem morto não pode usar habilidades. Apenas o Mestre pode reviver."
          : "Personagem incapacitado em Último Suspiro. Clique na caveira para o teste de sobrevivência.",
        eventSeverity: isDead ? "dead" : "danger",
      });
      return false;
    }
    vibrate([50, 50]);
    const cleanSkillName =
      stripCreatureRichTextForPreview(skill.name || "") || "Habilidade";

    if (type === "test" && skill.cost > 0) {
      const shouldUseSm = Boolean(
        options?.forceSmResource || skill?._forceSmResource || useSheetSmResource,
      );
      const resourceKey = shouldUseSm ? "sm" : "pe";
      const resourceLabel = shouldUseSm ? "SM" : "PE";
      const currentResource = shouldUseSm
        ? state.sm.current
        : state.pe.current;
      if (currentResource >= skill.cost) {
        setState((prev: any) => {
          if (resourceKey === "sm") {
            const baseSm = prev.sm || prev.san || defaultState.sm;
            const nextSm = {
              ...baseSm,
              current: Math.max(0, (baseSm.current ?? 0) - skill.cost),
            };
            return {
              ...prev,
              sm: nextSm,
              ...(prev.san ? { san: nextSm } : {}),
            };
          }
          return {
            ...prev,
            pe: { ...prev.pe, current: Math.max(0, prev.pe.current - skill.cost) },
          };
        });
        addToHistory(
          `<i>Gastou ${skill.cost} ${resourceLabel} com ${cleanSkillName}</i>`,
        );
      } else {
        setRollToast({
          id: Date.now(),
          formula: `${cleanSkillName} · ${resourceLabel} INSUFICIENTE`,
          result: `${currentResource}/${skill.cost} ${resourceLabel}`,
          details: `Necessário ${skill.cost} ${resourceLabel} para usar esta habilidade.`,
        });
        addToHistory(
          `<span style="color: #ffaa00;">${resourceLabel} Insuficiente!</span>`,
        );
        return false;
      }
    }

    const formula = type === "test" ? skill.test : skill.damage;
    if (!formula) {
      addToHistory(
        `<b>${cleanSkillName}</b>: Usou a habilidade (Sem fórmula definida).`,
      );
      return true;
    }

    const roll = parseAndRoll(formula);
    if (roll) {
      const tipoStr = type === "test" ? "Teste" : "Dano";
      const rollLabel = `${cleanSkillName} (${tipoStr})`;
      setLastRollResult({
        formula: rollLabel,
        result: roll.result,
        details: roll.details,
        critical: roll.critical,
      });
      if (playerSettings.showRollNotifications) {
        setRollToast({
          id: Date.now(),
          formula: rollLabel,
          result: roll.result,
          details: roll.details,
          critical: roll.critical,
        });
      }
      addToHistory(
        `<b>${cleanSkillName}</b> (${tipoStr}) <br>Fórmula: ${roll.formula} <br><span style="font-size:11px">${roll.details}</span> <br><span class="log-result">Resultado: ${roll.result}</span>`,
      );
      triggerShake();

      let newVars = { ...state.variables };

      const varName = type === "test" ? skill.testVar : skill.damageVar;
      if (varName && varName.trim() !== "") {
        const vName = varName.trim().toUpperCase();
        newVars[vName] = roll.result;
        updateVariable(vName, roll.result);
        addToHistory(
          `<i>Variável <b>${vName}</b> foi atualizada para ${roll.result}</i>`,
        );
      }

      const postVar = type === "test" ? skill.testPostVar : skill.damagePostVar;
      const postFormula =
        type === "test" ? skill.testPostFormula : skill.damagePostFormula;

      if (
        postVar &&
        postVar.trim() !== "" &&
        postFormula &&
        postFormula.trim() !== ""
      ) {
        const postRoll = parseAndRoll(postFormula, newVars);
        if (postRoll) {
          const pVarName = postVar.trim().toUpperCase();
          // Since updateVariable relies on state and could be batched, we need to ensure the variables
          // don't overwrite each other if updated multiple times. The updateVariable uses
          // setState(prev => ...), so it's safe!
          updateVariable(pVarName, postRoll.result);
          addToHistory(
            `<i>Variável <b>${pVarName}</b> (Após ${tipoStr}) definida para ${postRoll.result}</i>`,
          );
        } else {
          addToHistory(
            '<span style="color: #ffaa00;">Fórmula após resultado inválida.</span>',
          );
        }
      }
      return true;
    } else {
      addToHistory(
        '<span style="color: #ffaa00;">Fórmula da skill inválida.</span>',
      );
      return false;
    }
  };

  const handleUseSkillAction = (
    skill: any,
    options?: { forceSmResource?: boolean },
  ) => {
    const rolled = useSkill(skill, "test", options);
    if (!rolled) return;
    const hasDamage = Boolean(skill.damage && String(skill.damage).trim() !== "");
    if (!hasDamage) {
      setUseSkillModalId(null);
      setSkillModalTested(false);
      setActiveSkill(null);
      return;
    }
    setSkillModalTested(true);
    setUseSkillModalId(
      typeof skill.numericId === "number" ? skill.numericId : skill.id,
    );
  };

  const handleToggleSheetMask = useCallback(
    (maskId: string) => {
      const clickedMask = masksSync.masks.find((m) => m.id === maskId) || null;
      if (!clickedMask) return;
      const isDeactivating = state.maskState?.activeMaskId === maskId;
      const targetMask = isDeactivating ? null : clickedMask;

      vibrate([35, 35]);
      clearMaskFadeTimers();
      setMaskFadePhase("in");

      const swapDelay = playerSettings.reducedMotion
        ? 50
        : MODE_FADE_SWAP_DELAY_MS;
      const holdDelay = playerSettings.reducedMotion
        ? 40
        : MODE_FADE_HOLD_AFTER_SWAP_MS;
      const outDuration = playerSettings.reducedMotion
        ? 120
        : MODE_FADE_OUT_CLEANUP_MS;

      const t1 = window.setTimeout(() => {
        setState((prev: any) => {
          const next = applyMaskTransitionToSheetState(prev, targetMask);
          const logMsg = targetMask
            ? `<span style="color:#dc2626;">[Máscara] Identidade assumida: <b>${targetMask.name}</b></span>`
            : `<span style="color:#9b9caa;">[Máscara] Máscara desativada: <b>${clickedMask.name}</b></span>`;
          const prevHist = Array.isArray(next.history) ? next.history : [];
          return {
            ...next,
            history: [logMsg, ...prevHist].slice(0, 60),
          };
        });
        setUseSkillModalId((prevId) => (prevId !== null && prevId < 0 ? null : prevId));
        setUseRitualModalId((prevId) => (prevId !== null && prevId < 0 ? null : prevId));

        const t2 = window.setTimeout(() => {
          setMaskFadePhase("out");
          const t3 = window.setTimeout(() => {
            setMaskFadePhase("idle");
          }, outDuration);
          maskFadeTimersRef.current.push(t3);
        }, holdDelay);
        maskFadeTimersRef.current.push(t2);
      }, swapDelay);

      maskFadeTimersRef.current.push(t1);
    },
    [
      masksSync.masks,
      state.maskState?.activeMaskId,
      clearMaskFadeTimers,
      playerSettings.reducedMotion,
    ],
  );

  const toggleRitual = (id: number) => {
    vibrate(30);
    setActiveRitual((prev) => (prev === id ? null : id));
  };

  const addRitual = () => {
    const cap = getRitualCapacityState(
      state.rituals,
      state.variables,
      state.profile,
    );
    if (!cap.canAdd) return;
    const newId = Date.now();
    setState((prev: any) => {
      const currentRituals = normalizeRituals(prev.rituals);
      const prevCap = getRitualCapacityState(
        currentRituals,
        prev.variables,
        prev.profile,
      );
      if (!prevCap.canAdd) return prev;
      return {
        ...prev,
        rituals: [...currentRituals, createDefaultRitual(newId)],
      };
    });
    setActiveRitual(newId);
    setEditingRitual(newId);
  };

  const updateRitual = (id: number, field: keyof RitualItem, val: any) => {
    setState((prev: any) => ({
      ...prev,
      rituals: normalizeRituals(prev.rituals).map((r) => {
        if (r.id !== id) return r;
        if (field === "level") {
          return { ...r, level: normalizeRitualLevel(val) };
        }
        if (field === "difficulty") {
          return { ...r, difficulty: normalizeRitualDifficulty(val, 0) };
        }
        if (field === "cost") {
          return { ...r, cost: normalizeRitualCost(val) };
        }
        if (field === "affiliations") {
          return { ...r, affiliations: normalizeRitualAffiliations(val) };
        }
        if (field === "needsTest") {
          return { ...r, needsTest: Boolean(val) };
        }
        return { ...r, [field]: val };
      }),
    }));
  };

  const removeRitual = (id: number) => {
    setState((prev: any) => ({
      ...prev,
      rituals: normalizeRituals(prev.rituals).filter((r) => r.id !== id),
    }));
    setActiveRitual((prev) => (prev === id ? null : prev));
    setEditingRitual((prev) => (prev === id ? null : prev));
    setUseRitualModalId((prev) => (prev === id ? null : prev));
  };

  const castRitualTest = (
    ritual: RitualItem,
    options?: { forceSmResource?: boolean },
  ): RitualTestOutcome | null => {
    if (!canCharacterAct(state.ultimoSuspiro) && !isMestreAuth) {
      const isDead = state.ultimoSuspiro.status === "dead";
      setRollToast({
        id: Date.now(),
        kind: "ultimo_suspiro",
        formula: isDead ? "MORTE DEFINITIVA" : "ÚLTIMO SUSPIRO",
        result: `${state.ultimoSuspiro.failures}/3`,
        details: isDead
          ? "Personagem morto não pode conjurar rituais. Apenas o Mestre pode reviver."
          : "Personagem incapacitado em Último Suspiro. Clique na caveira para o teste de sobrevivência.",
        eventSeverity: isDead ? "dead" : "danger",
      });
      return null;
    }
    vibrate([50, 50]);
    const cleanRitualName =
      stripCreatureRichTextForPreview(ritual.name || "") || "Ritual";

    if (ritual.cost > 0) {
      const shouldUseSm = Boolean(options?.forceSmResource || useSheetSmResource);
      const resourceKey = shouldUseSm ? "sm" : "pe";
      const resourceLabel = shouldUseSm ? "SM" : "PE";
      const currentResource = shouldUseSm
        ? state.sm.current
        : state.pe.current;
      if (currentResource >= ritual.cost) {
        setState((prev: any) => {
          const baseSm = prev.sm || prev.san || defaultState.sm;
          const basePe = prev.pe || defaultState.pe;
          if (resourceKey === "sm") {
            const nextSm = {
              ...baseSm,
              current: Math.max(0, (baseSm.current ?? 0) - ritual.cost),
            };
            return {
              ...prev,
              sm: nextSm,
              ...(prev.san ? { san: nextSm } : {}),
            };
          }
          return {
            ...prev,
            pe: {
              ...basePe,
              current: Math.max(0, (basePe.current ?? 0) - ritual.cost),
            },
          };
        });
        addToHistory(
          `<i>Gastou ${ritual.cost} ${resourceLabel} com o ritual ${cleanRitualName}</i>`,
        );
      } else {
        setRollToast({
          id: Date.now(),
          formula: `${cleanRitualName} · ${resourceLabel} INSUFICIENTE`,
          result: `${currentResource}/${ritual.cost} ${resourceLabel}`,
          details: `Necessário ${ritual.cost} ${resourceLabel} para conjurar este ritual.`,
        });
        addToHistory(
          `<span style="color: #ffaa00;">${resourceLabel} Insuficiente!</span>`,
        );
        return null;
      }
    }

    const hasOcuVar = Object.keys(state.variables || {}).some(
      (k) => k.trim().toUpperCase() === "OCU",
    );
    const ritualRollVars = hasOcuVar
      ? state.variables
      : { ...(state.variables || {}), OCU: 0 };
    const roll = parseAndRoll(RITUAL_TEST_FORMULA, ritualRollVars);
    if (!roll) {
      addToHistory(
        '<span style="color: #ffaa00;">Erro ao rolar teste do ritual (2d6+OCU).</span>',
      );
      return null;
    }

    const outcome = evaluateRitualTestOutcome(roll.result, ritual.difficulty);
    setRitualModalOutcome(outcome);

    const affLabels = ritual.affiliations
      .map((a) => getRitualAffiliationDefinition(a)?.label)
      .filter(Boolean)
      .join(", ");
    const ritualLabel = `${cleanRitualName} (NV ${ritual.level})`;
    const statusText = outcome.success
      ? `SUCESSO (${outcome.result} > Dif. ${outcome.difficulty})`
      : `FALHA (${outcome.result} ≤ Dif. ${outcome.difficulty})`;
    const statusColor = outcome.success ? "#34d399" : "#ef4444";

    setLastRollResult({
      formula: `${ritualLabel} · ${RITUAL_TEST_FORMULA}`,
      result: roll.result,
      details: `${statusText} · ${roll.details}`,
      critical: roll.critical,
    });
    if (playerSettings.showRollNotifications) {
      setRollToast({
        id: Date.now(),
        formula: `${ritualLabel} · ${outcome.success ? "SUCESSO" : "FALHA"}`,
        result: roll.result,
        details: `${outcome.result} ${outcome.success ? ">" : "≤"} Dif. ${outcome.difficulty} · ${roll.details}`,
        critical: roll.critical,
      });
    }
    addToHistory(
      `<b>${ritualLabel}</b>${affLabels ? ` [${affLabels}]` : ""} <br>Teste: ${RITUAL_TEST_FORMULA} (Dif. ${outcome.difficulty}) <br><span style="font-size:11px">${roll.details}</span> <br><span class="log-result" style="color:${statusColor};">Resultado: ${roll.result} — ${outcome.success ? "SUCESSO" : "FALHA"}</span>`,
    );
    triggerShake();
    return outcome;
  };

  const handleUseRitualAction = (ritualId: number) => {
    const maskRitual = activeMaskRituals.find((r) => r.id === ritualId);
    const ritual = maskRitual || state.rituals.find((r) => r.id === ritualId);
    if (!ritual) return;
    const outcome = castRitualTest(ritual, {
      forceSmResource: Boolean(maskRitual),
    });
    if (!outcome) return;
    const hasDamage = ritual.damage.trim() !== "";
    if (!hasDamage) {
      setUseRitualModalId(null);
      setRitualModalOutcome(null);
      setActiveRitual(null);
      return;
    }
    setUseRitualModalId(ritual.id);
  };

  const castRitualDamage = (
    ritual: RitualItem,
    enforceTestOutcome = false,
  ) => {
    if (!canCharacterAct(state.ultimoSuspiro) && !isMestreAuth) {
      const isDead = state.ultimoSuspiro.status === "dead";
      setRollToast({
        id: Date.now(),
        kind: "ultimo_suspiro",
        formula: isDead ? "MORTE DEFINITIVA" : "ÚLTIMO SUSPIRO",
        result: `${state.ultimoSuspiro.failures}/3`,
        details: isDead
          ? "Personagem morto não pode conjurar rituais. Apenas o Mestre pode reviver."
          : "Personagem incapacitado em Último Suspiro. Clique na caveira para o teste de sobrevivência.",
        eventSeverity: isDead ? "dead" : "danger",
      });
      return;
    }

    if (
      enforceTestOutcome &&
      ritual.needsTest &&
      (!ritualModalOutcome || !ritualModalOutcome.success)
    ) {
      addToHistory(
        `<span style="color: #ffaa00;">Obtenha sucesso no teste (${RITUAL_TEST_FORMULA} &gt; Dif. ${ritual.difficulty}) antes de rolar o dano!</span>`,
      );
      return;
    }

    const cleanRitualName =
      stripCreatureRichTextForPreview(ritual.name || "") || "Ritual";
    const formula = ritual.damage.trim();
    if (!formula) {
      addToHistory(
        `<b>${cleanRitualName}</b>: Sem fórmula de dano definida.`,
      );
      return;
    }

    vibrate([50, 50]);
    const hasOcuVar = Object.keys(state.variables || {}).some(
      (k) => k.trim().toUpperCase() === "OCU",
    );
    const ritualDamageVars = hasOcuVar
      ? state.variables
      : { ...(state.variables || {}), OCU: 0 };
    const roll = parseAndRoll(formula, ritualDamageVars);
    if (!roll) {
      addToHistory(
        '<span style="color: #ffaa00;">Fórmula de dano do ritual inválida.</span>',
      );
      return;
    }

    const rollLabel = `${cleanRitualName} (Dano)`;
    setLastRollResult({
      formula: rollLabel,
      result: roll.result,
      details: roll.details,
      critical: roll.critical,
    });
    if (playerSettings.showRollNotifications) {
      setRollToast({
        id: Date.now(),
        formula: rollLabel,
        result: roll.result,
        details: roll.details,
        critical: roll.critical,
      });
    }
    addToHistory(
      `<b>${cleanRitualName}</b> (Dano) <br>Fórmula: ${roll.formula} <br><span style="font-size:11px">${roll.details}</span> <br><span class="log-result">Resultado: ${roll.result}</span>`,
    );
    triggerShake();
  };

  const toggleTributo = () => {
    vibrate(60);
    setActiveTributo(!activeTributo);
  };

  const updateTributo = (field: string, val: string) => {
    setState((prev: any) => ({
      ...prev,
      tributo: { ...prev.tributo, [field]: val },
    }));
  };

  const updateInventory = (index: number, val: string) => {
    setState((prev: any) => {
      const newInv = [...prev.inventory];
      newInv[index] = val;
      return { ...prev, inventory: newInv };
    });
  };

  const addInventorySlot = () => {
    setState((prev: any) => ({
      ...prev,
      inventory: [...prev.inventory, ""],
    }));
  };

  const removeInventorySlot = (index: number) => {
    setState((prev: any) => ({
      ...prev,
      inventory: prev.inventory.filter((_: any, i: number) => i !== index),
    }));
  };

  const clearAllInventory = () => {
    setState((prev: any) => ({
      ...prev,
      inventory: prev.inventory.map(() => ""),
    }));
  };

  const applySurvivalBarsUpdateWithRecovery = (
    prev: any,
    nextSurvival: SurvivalBarsState,
    extraLogLine?: string,
  ) => {
    const recovered = reconcileSurvivalRecovery({
      survival: nextSurvival,
      hp: prev.hp ?? defaultState.hp,
      sm: prev.sm ?? defaultState.sm,
      statusEffects: prev.statusEffects,
    });
    const historyEntries: string[] = [];
    if (recovered.recoveredKinds.length > 0) {
      const labels = recovered.recoveredKinds
        .map((k) => (k === "hunger" ? "Fome" : "Sede"))
        .join(" e ");
      historyEntries.push(
        `<span style="color: #34d399;"><b>Sobrevivência</b>: ${labels} normalizada (penalidades removidas)</span>`,
      );
    }
    if (extraLogLine) {
      historyEntries.push(extraLogLine);
    }
    return {
      ...prev,
      survival: recovered.survival,
      hp: recovered.hp,
      sm: recovered.sm,
      statusEffects: recovered.statusEffects,
      history:
        historyEntries.length > 0
          ? [
              ...historyEntries,
              ...(Array.isArray(prev.history) ? prev.history : []),
            ].slice(0, 20)
          : prev.history,
    };
  };

  const handleUpdateSurvivalBars = (nextSurvival: SurvivalBarsState) => {
    setState((prev: any) =>
      applySurvivalBarsUpdateWithRecovery(prev, nextSurvival),
    );
  };

  const handleRollDailySurvivalCheck = (chosenKind?: SurvivalBarKind) => {
    const currentSurvival = normalizeSurvivalBarsState(state.survival);
    const pending = currentSurvival.pendingCheck;
    if (!pending) return;

    const effectiveKind: SurvivalBarKind =
      pending.tied && chosenKind ? chosenKind : pending.kind;
    const formula = getSurvivalTestFormula(effectiveKind);
    const attrKey = SURVIVAL_RULES_REFERENCE[effectiveKind].attribute;
    const hasAttr = Object.keys(state.variables || {}).some(
      (k) => k.trim().toUpperCase() === attrKey,
    );
    const rollVars = hasAttr
      ? state.variables
      : { ...(state.variables || {}), [attrKey]: 0 };
    const roll = parseAndRoll(formula, rollVars);
    if (!roll) return;

    const resolved = resolveDailySurvivalCheckRoll({
      survival: currentSurvival,
      hp: state.hp,
      sm: state.sm,
      statusEffects: state.statusEffects,
      rollTotal: roll.result,
      chosenKind: effectiveKind,
    });
    if (!resolved) return;

    const prevHpCurrent = state.hp?.current ?? 0;
    const reconciledUs =
      resolved.nextHp.current !== prevHpCurrent
        ? reconcileHpChangeForUltimoSuspiro({
            prevUltimoSuspiro: state.ultimoSuspiro,
            prevHp: prevHpCurrent,
            nextHp: resolved.nextHp.current,
            maxHp: resolved.nextHp.max,
          })
        : null;

    const kindName = SURVIVAL_RULES_REFERENCE[resolved.kind].name;
    const statusColor = resolved.success ? "#34d399" : "#ef4444";
    const statusLabel = resolved.success
      ? `SUCESSO (${resolved.rollTotal} ≥ Dif. ${resolved.difficulty})`
      : `FALHA (${resolved.rollTotal} < Dif. ${resolved.difficulty})`;
    const autoOtherLine = resolved.autoAppliedOther
      ? `<br><span style="font-size:11px;color:#fca5a5;">Efeito automático: ${resolved.autoAppliedOther.summary}</span>`
      : "";
    const historyLine = `<b>Teste Diário · ${kindName} (${resolved.rule.label})</b><br>Rolagem: ${formula.toUpperCase()} (Dif. ${resolved.difficulty})<br><span style="font-size:11px">${roll.details}</span><br><span class="log-result" style="color:${statusColor};">Resultado: ${resolved.rollTotal} — ${resolved.success ? "RESISTIU" : resolved.penaltySummary || "FALHA"}</span>${autoOtherLine}`;

    setState((prev: any) => ({
      ...prev,
      survival: resolved.nextSurvival,
      hp: reconciledUs
        ? { ...resolved.nextHp, current: reconciledUs.hpCurrent }
        : resolved.nextHp,
      sm: resolved.nextSm,
      statusEffects: resolved.nextStatusEffects,
      ...(reconciledUs ? { ultimoSuspiro: reconciledUs.ultimoSuspiro } : {}),
      history: [
        historyLine,
        ...(Array.isArray(prev.history) ? prev.history : []),
      ].slice(0, 20),
    }));

    setDailySurvivalRollResult({
      success: resolved.success,
      kind: resolved.kind,
      targetStage: resolved.targetStage,
      rollTotal: resolved.rollTotal,
      difficulty: resolved.difficulty,
      details: roll.details,
      formula: formula.toUpperCase(),
      penaltySummary: resolved.penaltySummary,
      autoAppliedOtherSummary: resolved.autoAppliedOther?.summary ?? null,
    });

    const autoOtherSuffix = resolved.autoAppliedOther
      ? ` · Automático: ${resolved.autoAppliedOther.summary}`
      : "";

    setLastRollResult({
      formula: `${resolved.rule.label} · ${formula.toUpperCase()}`,
      result: roll.result,
      details: `${statusLabel} · ${roll.details}${autoOtherSuffix}`,
      critical: roll.critical,
    });

    if (playerSettings.showRollNotifications) {
      setRollToast({
        id: Date.now(),
        formula: `Dia ${pending.day} · ${resolved.rule.label}`,
        result: roll.result,
        details: `${
          resolved.success
            ? `Resistiu (${resolved.rollTotal} ≥ Dif. ${resolved.difficulty})`
            : resolved.penaltySummary || statusLabel
        }${autoOtherSuffix}`,
        critical: roll.critical,
      });
    }

    triggerShake();
    vibrate(
      !resolved.success || resolved.autoAppliedOther ? [60, 40, 80] : 35,
    );
  };

  const handleConsumeSurvivalItem = (item: SurvivalInventoryItem): string | null => {
    const eff = item.effect;
    if (eff.type === "restore_hunger") {
      vibrate(40);
      const logLine = `<span style="color: #fb923c;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} Fome</span>`;
      setState((prev: any) =>
        applySurvivalBarsUpdateWithRecovery(
          prev,
          adjustSurvivalBarValue(
            normalizeSurvivalBarsState(prev.survival),
            "hunger",
            eff.amount,
          ),
          logLine,
        ),
      );
      return `Fome restaurada (+${eff.amount}).`;
    }

    if (eff.type === "restore_thirst") {
      vibrate(40);
      const logLine = `<span style="color: #38bdf8;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} Sede</span>`;
      setState((prev: any) =>
        applySurvivalBarsUpdateWithRecovery(
          prev,
          adjustSurvivalBarValue(
            normalizeSurvivalBarsState(prev.survival),
            "thirst",
            eff.amount,
          ),
          logLine,
        ),
      );
      return `Sede restaurada (+${eff.amount}).`;
    }

    if (eff.type === "restore_hunger_thirst") {
      vibrate(45);
      const logLine = `<span style="color: #f59e0b;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.hunger} Fome · +${eff.thirst} Sede</span>`;
      setState((prev: any) => {
        const s1 = adjustSurvivalBarValue(
          normalizeSurvivalBarsState(prev.survival),
          "hunger",
          eff.hunger,
        );
        const s2 = adjustSurvivalBarValue(s1, "thirst", eff.thirst);
        return applySurvivalBarsUpdateWithRecovery(prev, s2, logLine);
      });
      return `Fome (+${eff.hunger}) e Sede (+${eff.thirst}) restauradas.`;
    }

    if (eff.type === "heal_hp") {
      const currentHp = state.hp?.current ?? 0;
      const maxHp = state.hp?.max ?? currentHp;
      const reconciled = reconcileHpChangeForUltimoSuspiro({
        prevUltimoSuspiro: state.ultimoSuspiro,
        prevHp: currentHp,
        nextHp: Math.min(maxHp, currentHp + eff.amount),
        maxHp,
        isMaster: isMestreAuth,
      });
      if (reconciled.blockedDeadEdit) {
        setRollToast({
          id: Date.now(),
          kind: "ultimo_suspiro",
          formula: "MORTE DEFINITIVA",
          result: "3/3",
          details: "Itens de cura não revertem morte definitiva.",
          eventSeverity: "dead",
        });
        return null;
      }
      vibrate(50);
      if (effectiveActiveFichaId === "main") {
        authoritativeUltimoSuspiroRef.current = reconciled.ultimoSuspiro;
      }
      const logLine = `<span style="color: #34d399;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} PV</span>`;
      setState((prev: any) => ({
        ...prev,
        hp: { ...prev.hp, current: reconciled.hpCurrent },
        ultimoSuspiro: reconciled.ultimoSuspiro,
        history: [logLine, ...(Array.isArray(prev.history) ? prev.history : [])].slice(0, 20),
      }));
      return `PV restaurado em +${eff.amount}.`;
    }

    if (eff.type === "restore_sm") {
      vibrate(45);
      const logLine = `<span style="color: #c084fc;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} SM</span>`;
      setState((prev: any) => {
        const curSm = prev.sm?.current ?? 0;
        const maxSm = prev.sm?.max ?? curSm;
        return {
          ...prev,
          sm: { ...prev.sm, current: Math.min(maxSm, curSm + eff.amount) },
          history: [logLine, ...(Array.isArray(prev.history) ? prev.history : [])].slice(0, 20),
        };
      });
      return `Sanidade Mental restaurada (+${eff.amount} SM).`;
    }

    return `${item.name} utilizado.`;
  };

  const clearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setState((prev: any) => ({ ...prev, history: [] }));
  };

  const resetData = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    localStorage.removeItem("rpgSheetState");
    window.location.reload();
  };

  const exportData = () => {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(state));
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = "ficha_demologia.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const importData = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (re: any) => {
        try {
          const validated = sanitizeImportedSheetJson(String(re.target?.result ?? ""));
          if (validated.ok && validated.sheet) {
            const migrated = migrateSheetForLevelSystem(validated.sheet).sheet;
            const guardedEp = protectPlayerEpOnSave(
              migrated,
              authoritativeEpRef.current,
              isMestreAuth,
            );
            const guardedLv = protectPlayerLevelOnSave(
              guardedEp,
              authoritativeLvRef.current,
              isMestreAuth,
            );
            const guarded = protectUltimoSuspiroOnSave(
              guardedLv,
              authoritativeUltimoSuspiroRef.current,
              isMestreAuth,
            );
            if (isMestreAuth && effectiveActiveFichaId === "main") {
              authoritativeLvRef.current = guarded.lv;
              authoritativeUltimoSuspiroRef.current = normalizeUltimoSuspiroState(
                guarded.ultimoSuspiro,
                guarded.hp?.current,
              );
            }
            setState(guarded);
          } else {
            addToHistory(
              `<span style="color: #ffaa00;">${sanitizeRollHistoryHtml(validated.error || "Arquivo JSON inválido para esta ficha.")}</span>`,
            );
          }
        } catch {
          addToHistory(
            '<span style="color: #ffaa00;">Erro ao ler o arquivo.</span>',
          );
        }
      };
      reader.readAsText(file, "UTF-8");
    };
    input.click();
  };

  const persistPlayerUltimoSuspiroUpdate = async (params: {
    player: any;
    nextHpCurrent: number;
    nextUltimoSuspiro: UltimoSuspiroState;
    events: UltimoSuspiroEventType[];
    healedHp?: number;
    isExtraSheet?: boolean;
    rawExtraSheetId?: string;
  }) => {
    const {
      player,
      nextHpCurrent,
      nextUltimoSuspiro,
      events,
      healedHp,
      isExtraSheet,
      rawExtraSheetId,
    } = params;

    const targetId =
      isExtraSheet && rawExtraSheetId
        ? `EXTRA_FICHA_${rawExtraSheetId}`
        : player.id;

    if (isExtraSheet && rawExtraSheetId) {
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? {
                ...f,
                hp: { ...f.hp, current: nextHpCurrent },
                ultimoSuspiro: nextUltimoSuspiro,
                last_local_edit: f.synchronized ? Date.now() : f.last_local_edit,
              }
            : f,
        ),
      );
      if (player.synchronized || String(player.id || "").startsWith("EXTRA_FICHA_")) {
        const cleanData = {
          ...player,
          hp: { ...(player.hp || { max: 100 }), current: nextHpCurrent },
          ultimoSuspiro: nextUltimoSuspiro,
        };
        delete cleanData.id;
        delete cleanData.isExtraSheet;
        delete cleanData.rawExtraSheetId;
        await supabase.from("players").update({ data: cleanData }).eq("id", targetId);
      }
    } else {
      setPlayers((current) =>
        current.map((pl) =>
          pl.id === player.id
            ? {
                ...pl,
                hp: { ...pl.hp, current: nextHpCurrent },
                ultimoSuspiro: nextUltimoSuspiro,
              }
            : pl,
        ),
      );
      if (player.id === userUidRef.current) {
        authoritativeUltimoSuspiroRef.current = nextUltimoSuspiro;
        setMainState((prev: any) => ({
          ...prev,
          hp: { ...prev.hp, current: nextHpCurrent },
          ultimoSuspiro: nextUltimoSuspiro,
        }));
      }
      const cleanData = {
        ...player,
        hp: { ...(player.hp || { max: 100 }), current: nextHpCurrent },
        ultimoSuspiro: nextUltimoSuspiro,
      };
      delete cleanData.id;
      delete cleanData.isExtraSheet;
      delete cleanData.rawExtraSheetId;
      await supabase.from("players").update({ data: cleanData }).eq("id", player.id);
    }

    if (events.length > 0) {
      emitUltimoSuspiroEvents({
        targetPlayerId: targetId,
        characterName: player.name || "Personagem",
        ultimoSuspiro: nextUltimoSuspiro,
        nextHp: nextHpCurrent,
        events,
        healedHp,
        logToActiveHistory: false,
      });
    }
  };

  const editPlayerStatExact = async (
    p: any,
    stat: "hp" | "pe" | "sm",
    value: number,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    const newData = {
      ...p,
      [stat]: { ...(p[stat] || { current: 0, max: 100 }) },
    };

    if (stat === "hp") {
      const clampedValue = Math.max(0, Math.min(newData.hp.max, value));
      const reconciled = reconcileHpChangeForUltimoSuspiro({
        prevUltimoSuspiro: p.ultimoSuspiro,
        prevHp: p.hp?.current ?? 0,
        nextHp: clampedValue,
        maxHp: newData.hp.max,
        isMaster: isMestreAuth,
      });

      if (reconciled.blockedDeadEdit) {
        setRollToast({
          id: Date.now(),
          kind: "ultimo_suspiro",
          formula: "MORTE DEFINITIVA",
          result: "3/3",
          details: `Use o botão "Reviver" para trazer ${p.name || "o personagem"} de volta à vida.`,
          eventSeverity: "dead",
        });
        return;
      }

      await persistPlayerUltimoSuspiroUpdate({
        player: p,
        nextHpCurrent: reconciled.hpCurrent,
        nextUltimoSuspiro: reconciled.ultimoSuspiro,
        events: reconciled.events,
        isExtraSheet,
        rawExtraSheetId,
      });
      return;
    }

    newData[stat].current = Math.max(0, Math.min(newData[stat].max, value));
    const dataToSave = { ...newData };
    delete dataToSave.id;
    delete dataToSave.isExtraSheet;
    delete dataToSave.rawExtraSheetId;
    await supabase.from("players").update({ data: dataToSave }).eq("id", p.id);
  };

  const handleMasterAdvanceUltimoSuspiroTurn = async (
    p: any,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (!isMestreAuth) return;
    const prevUs = normalizeUltimoSuspiroState(p.ultimoSuspiro, p.hp?.current ?? 0);
    const res = advanceUltimoSuspiroTurn({
      prevUltimoSuspiro: prevUs,
      turnToken: `master_turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    });
    if (res.ignored) return;
    await persistPlayerUltimoSuspiroUpdate({
      player: p,
      nextHpCurrent: 0,
      nextUltimoSuspiro: res.ultimoSuspiro,
      events: res.events,
      isExtraSheet,
      rawExtraSheetId,
    });
  };

  const handleMasterFinalizeUltimoSuspiroDeath = async (
    p: any,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (!isMestreAuth) return;
    const prevUs = normalizeUltimoSuspiroState(p.ultimoSuspiro, p.hp?.current ?? 0);
    const res = resolveMasterFinalizeDeath({
      isMaster: isMestreAuth,
      prevUltimoSuspiro: prevUs,
    });
    if (!res.ok || !res.ultimoSuspiro) return;
    await persistPlayerUltimoSuspiroUpdate({
      player: p,
      nextHpCurrent: 0,
      nextUltimoSuspiro: res.ultimoSuspiro,
      events: res.events,
      isExtraSheet,
      rawExtraSheetId,
    });
  };

  const handleMasterRevivePlayer = async (
    p: any,
    targetHp: number,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (!isMestreAuth) return;
    const maxHp = p.hp?.max ?? 26;
    const res = resolveMasterRevive({
      isMaster: isMestreAuth,
      maxHp,
      targetHp,
    });
    if (!res.ok || !res.ultimoSuspiro || res.hpCurrent === undefined) return;
    await persistPlayerUltimoSuspiroUpdate({
      player: p,
      nextHpCurrent: res.hpCurrent,
      nextUltimoSuspiro: res.ultimoSuspiro,
      events: res.events,
      healedHp: res.hpCurrent,
      isExtraSheet,
      rawExtraSheetId,
    });
  };

  const updatePlayerStatusEffects = async (
    p: any,
    nextEffects: StatusEffect[],
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (isExtraSheet && rawExtraSheetId) {
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? { ...f, statusEffects: nextEffects, last_local_edit: Date.now() }
            : f
        )
      );
    } else {
      setPlayers((current) =>
        current.map((pl) =>
          pl.id === p.id ? { ...pl, statusEffects: nextEffects } : pl
        )
      );
      const newData = { ...p, statusEffects: nextEffects };
      delete newData.id;
      delete newData.isExtraSheet;
      delete newData.rawExtraSheetId;
      await supabase.from("players").update({ data: newData }).eq("id", p.id);
    }

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "status_effects_update",
        payload: {
          playerId:
            isExtraSheet && rawExtraSheetId
              ? `EXTRA_FICHA_${rawExtraSheetId}`
              : p.id,
          statusEffects: nextEffects,
        },
      });
    } catch (err) {
      console.warn("Erro ao enviar broadcast status_effects_update:", err);
    }
  };

  const broadcastPdisUpdate = (playerId: string, nextPdis: PdiItem[]) => {
    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "pdis_update",
        payload: {
          playerId,
          pdis: nextPdis,
        },
      });
    } catch (err) {
      console.warn("Erro ao enviar broadcast pdis_update:", err);
    }
  };

  const updatePlayerPdis = async (
    p: any,
    nextPdis: PdiItem[],
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (!isMestreAuth) return;
    const cleanPdis = normalizePdis(nextPdis, []);

    if (isExtraSheet && rawExtraSheetId) {
      const targetExtra = extraFichas.find((f) => f.id === rawExtraSheetId) || p;
      const isSynced = Boolean(
        targetExtra?.synchronized || String(p?.id || "").startsWith("EXTRA_FICHA_"),
      );
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? {
                ...f,
                pdis: cleanPdis,
                last_local_edit: isSynced ? Date.now() : f.last_local_edit,
              }
            : f,
        ),
      );
      if (isSynced) {
        const extraRecordId = `EXTRA_FICHA_${rawExtraSheetId}`;
        const newData = { ...targetExtra, pdis: cleanPdis };
        delete newData.id;
        delete newData.isExtraSheet;
        delete newData.rawExtraSheetId;
        try {
          await supabase
            .from("players")
            .update({ data: newData, updated_at: new Date().toISOString() })
            .eq("id", extraRecordId);
        } catch (err) {
          console.warn("Erro ao salvar PDIs da ficha extra no Supabase:", err);
        }
        broadcastPdisUpdate(extraRecordId, cleanPdis);
      }
      return;
    }

    setPlayers((current) =>
      current.map((pl) => (pl.id === p.id ? { ...pl, pdis: cleanPdis } : pl)),
    );
    if (p.id === userUidRef.current) {
      authoritativePdisRef.current = cleanPdis;
      setMainState((prev: any) => ({ ...prev, pdis: cleanPdis }));
    }

    const newData = { ...p, pdis: cleanPdis };
    delete newData.id;
    delete newData.isExtraSheet;
    delete newData.rawExtraSheetId;
    try {
      await supabase
        .from("players")
        .update({ data: newData, updated_at: new Date().toISOString() })
        .eq("id", p.id);
    } catch (err) {
      console.warn("Erro ao salvar PDIs do jogador no Supabase:", err);
    }
    broadcastPdisUpdate(p.id, cleanPdis);
  };

  const handleToggleActiveSheetPdi = (pdiId: string) => {
    const nextPdis = togglePdiActive(state.pdis, pdiId);
    if (effectiveActiveFichaId === "main" && isMestreAuth) {
      authoritativePdisRef.current = nextPdis;
    }
    setState((prev: any) => ({
      ...prev,
      pdis: nextPdis,
    }));
    const targetId =
      effectiveActiveFichaId === "main"
        ? userUid
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;
    if (targetId && isOnline) {
      broadcastPdisUpdate(targetId, nextPdis);
    }
  };

  const handleSaveActiveSheetPdi = (draft: PdiItem) => {
    if (!isMestreAuth) return;
    const nextPdis = upsertPdiItem(state.pdis, draft);
    if (effectiveActiveFichaId === "main") {
      authoritativePdisRef.current = nextPdis;
    }
    setState((prev: any) => ({
      ...prev,
      pdis: nextPdis,
    }));
    const targetId =
      effectiveActiveFichaId === "main"
        ? userUid
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;
    if (targetId && isOnline) {
      broadcastPdisUpdate(targetId, nextPdis);
    }
  };

  const handleDeleteActiveSheetPdi = (pdiId: string) => {
    if (!isMestreAuth) return;
    const nextPdis = removePdiItem(state.pdis, pdiId);
    if (effectiveActiveFichaId === "main") {
      authoritativePdisRef.current = nextPdis;
    }
    setState((prev: any) => ({
      ...prev,
      pdis: nextPdis,
    }));
    const targetId =
      effectiveActiveFichaId === "main"
        ? userUid
        : `EXTRA_FICHA_${effectiveActiveFichaId}`;
    if (targetId && isOnline) {
      broadcastPdisUpdate(targetId, nextPdis);
    }
  };

  const updatePlayerEp = async (
    p: any,
    rawNextEp: number,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const decision = resolveMasterEpUpdate({
      isMaster: isMestreAuth,
      rawNextEp,
    });
    if (!decision.allowed || decision.value === undefined) {
      return { ok: false, error: decision.error || "Permissão negada." };
    }

    const nextEp = decision.value;
    const targetRecordId =
      isExtraSheet && rawExtraSheetId
        ? `EXTRA_FICHA_${rawExtraSheetId}`
        : p.id;

    if (isExtraSheet && rawExtraSheetId) {
      const previousExtra = extraFichasLatestRef.current.find(
        (f) => f.id === rawExtraSheetId,
      );
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? {
                ...f,
                ep: nextEp,
                last_local_edit: f.synchronized ? Date.now() : undefined,
              }
            : f,
        ),
      );

      if (previousExtra?.synchronized) {
        const { last_local_edit, ...pureExtra } = previousExtra;
        const { error } = await supabase
          .from("players")
          .update({
            data: { ...pureExtra, ep: nextEp },
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetRecordId);

        if (error) {
          console.warn("Erro ao salvar EP da ficha extra:", error.message);
          setExtraFichas((prev) =>
            prev.map((f) =>
              f.id === rawExtraSheetId ? previousExtra : f,
            ),
          );
          return { ok: false, error: "Falha ao salvar EP no servidor." };
        }
      }
    } else {
      const prevEp = normalizeEpValue(p.ep, 0);
      setPlayers((current) =>
        current.map((pl) => (pl.id === p.id ? { ...pl, ep: nextEp } : pl)),
      );

      if (p.id === userUidRef.current) {
        authoritativeEpRef.current = nextEp;
        setMainState((prev: any) => ({ ...prev, ep: nextEp }));
      }

      const newData = { ...p, ep: nextEp };
      delete newData.id;
      delete newData.isExtraSheet;
      delete newData.rawExtraSheetId;

      const { error } = await supabase
        .from("players")
        .update({ data: newData, updated_at: new Date().toISOString() })
        .eq("id", p.id);

      if (error) {
        console.warn("Erro ao salvar EP do jogador:", error.message);
        setPlayers((current) =>
          current.map((pl) => (pl.id === p.id ? { ...pl, ep: prevEp } : pl)),
        );
        if (p.id === userUidRef.current) {
          authoritativeEpRef.current = prevEp;
          setMainState((prev: any) => ({ ...prev, ep: prevEp }));
        }
        return { ok: false, error: "Falha ao salvar EP no servidor." };
      }
    }

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "ep_update",
        payload: {
          playerId: targetRecordId,
          ep: nextEp,
        },
      });
    } catch (err) {
      console.warn("Erro ao enviar broadcast ep_update:", err);
    }

    return { ok: true };
  };

  const updatePlayerLv = async (
    p: any,
    rawNextLv: number,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ): Promise<{ ok: boolean; error?: string }> => {
    const targetProfile = normalizeCharacterProfile(p?.profile);
    const decision = resolveMasterLevelUpdate({
      isMaster: isMestreAuth,
      rawNextLv,
      variables: p?.variables,
      profile: targetProfile,
    });
    if (!decision.allowed || decision.value === undefined) {
      return { ok: false, error: decision.error || "Permissão negada." };
    }

    const nextLv = decision.value;
    const targetRecordId =
      isExtraSheet && rawExtraSheetId
        ? `EXTRA_FICHA_${rawExtraSheetId}`
        : p.id;

    if (isExtraSheet && rawExtraSheetId) {
      const previousExtra = extraFichasLatestRef.current.find(
        (f) => f.id === rawExtraSheetId,
      );
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? {
                ...f,
                lv: nextLv,
                last_local_edit: f.synchronized ? Date.now() : undefined,
              }
            : f,
        ),
      );

      if (previousExtra?.synchronized) {
        const { last_local_edit, ...pureExtra } = previousExtra;
        const { error } = await supabase
          .from("players")
          .update({
            data: { ...pureExtra, lv: nextLv },
            updated_at: new Date().toISOString(),
          })
          .eq("id", targetRecordId);

        if (error) {
          console.warn("Erro ao salvar LV da ficha extra:", error.message);
          setExtraFichas((prev) =>
            prev.map((f) =>
              f.id === rawExtraSheetId ? previousExtra : f,
            ),
          );
          return { ok: false, error: "Falha ao salvar LV no servidor." };
        }
      }
    } else {
      const prevLv = normalizeLevel(p.lv, p.variables, targetProfile);
      setPlayers((current) =>
        current.map((pl) => (pl.id === p.id ? { ...pl, lv: nextLv } : pl)),
      );

      if (p.id === userUidRef.current) {
        authoritativeLvRef.current = nextLv;
        setMainState((prev: any) => ({ ...prev, lv: nextLv }));
      }

      const newData = { ...p, lv: nextLv };
      delete newData.id;
      delete newData.isExtraSheet;
      delete newData.rawExtraSheetId;

      const { error } = await supabase
        .from("players")
        .update({ data: newData, updated_at: new Date().toISOString() })
        .eq("id", p.id);

      if (error) {
        console.warn("Erro ao salvar LV do jogador:", error.message);
        setPlayers((current) =>
          current.map((pl) => (pl.id === p.id ? { ...pl, lv: prevLv } : pl)),
        );
        if (p.id === userUidRef.current) {
          authoritativeLvRef.current = prevLv;
          setMainState((prev: any) => ({ ...prev, lv: prevLv }));
        }
        return { ok: false, error: "Falha ao salvar LV no servidor." };
      }
    }

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "lv_update",
        payload: {
          playerId: targetRecordId,
          lv: nextLv,
        },
      });
    } catch (err) {
      console.warn("Erro ao enviar broadcast lv_update:", err);
    }

    return { ok: true };
  };

  const handleDisconnectDefaultSheets = async (): Promise<{
    removedCount: number;
    error?: string;
  }> => {
    const { data: remoteRows, error: fetchError } = await supabase
      .from("players")
      .select("id, data");

    if (fetchError) {
      return {
        removedCount: 0,
        error: `Falha ao consultar fichas conectadas: ${fetchError.message}`,
      };
    }

    const candidateRows = [
      ...(remoteRows || []),
      ...players.map((p) => ({ id: p.id, name: p.name })),
    ];

    const idsToDelete = findOcultistaPlayerRecordIds(
      candidateRows,
      isSystemRecordId,
    );

    const extraOcultistas = extraFichas.filter((f) =>
      isOcultistaSheetName(f.name),
    );
    for (const ef of extraOcultistas) {
      if (ef.synchronized) {
        const extraId = `EXTRA_FICHA_${ef.id}`;
        if (!idsToDelete.includes(extraId)) {
          idsToDelete.push(extraId);
        }
      }
    }

    if (idsToDelete.length > 0) {
      const { error: deleteError } = await supabase
        .from("players")
        .delete()
        .in("id", idsToDelete);

      if (deleteError) {
        return {
          removedCount: 0,
          error: `Falha ao remover fichas "Ocultista": ${deleteError.message}`,
        };
      }

      const deleteSet = new Set(idsToDelete);
      setPlayers((current) => current.filter((p) => !deleteSet.has(p.id)));
    }

    if (extraOcultistas.length > 0) {
      setExtraFichas((prev) =>
        prev.map((f) =>
          isOcultistaSheetName(f.name) && f.synchronized
            ? { ...f, synchronized: false, manualOcultistaSync: false }
            : f,
        ),
      );
    }

    let disconnectedOwn = 0;
    if (
      isOcultistaSheetName(mainState?.name) &&
      (isOnline || ocultistaManualSync)
    ) {
      setOcultistaManualSync(false);
      setIsOnline(false);
      setManualSyncFeedback(null);
      if (userUid && !idsToDelete.includes(userUid)) {
        const { error: ownDeleteError } = await supabase
          .from("players")
          .delete()
          .eq("id", userUid);
        if (ownDeleteError) {
          return {
            removedCount: idsToDelete.length,
            error: `Falha ao desconectar ficha padrão local: ${ownDeleteError.message}`,
          };
        }
        disconnectedOwn = 1;
      }
    }

    return { removedCount: idsToDelete.length + disconnectedOwn };
  };

  const icons = ["X", "O", "∆", "□"];

  const hudActionContextRef = useRef({
    activeFichaId,
    effectiveActiveFichaId,
    extraFichas,
    mainState,
    state,
    setState,
    updateStat,
    updateLevel,
    handleMasterAdvanceUltimoSuspiroTurn,
    handleMasterFinalizeUltimoSuspiroDeath,
    handleMasterRevivePlayer,
  });
  hudActionContextRef.current = {
    activeFichaId,
    effectiveActiveFichaId,
    extraFichas,
    mainState,
    state,
    setState,
    updateStat,
    updateLevel,
    handleMasterAdvanceUltimoSuspiroTurn,
    handleMasterFinalizeUltimoSuspiroDeath,
    handleMasterRevivePlayer,
  };

  const handleHudNameChange = useCallback((newName: string) => {
    const ctx = hudActionContextRef.current;
    if (ctx.activeFichaId === "main" && isOcultistaSheetName(newName)) {
      setOcultistaManualSync(false);
    }
    setManualSyncFeedback(null);
    ctx.setState((prev: any) => ({ ...prev, name: newName }));
  }, []);

  const handleHudLevelChange = useCallback((nextLv: number) => {
    hudActionContextRef.current.updateLevel(nextLv);
  }, []);

  const handleUpdateHpCurrent = useCallback((val: number) => {
    hudActionContextRef.current.updateStat("hp", "current", val);
  }, []);

  const handleUpdateHpMax = useCallback((val: number) => {
    hudActionContextRef.current.updateStat("hp", "max", val);
  }, []);

  const handleUpdatePeCurrent = useCallback((val: number) => {
    hudActionContextRef.current.updateStat("pe", "current", val);
  }, []);

  const handleUpdatePeMax = useCallback((val: number) => {
    hudActionContextRef.current.updateStat("pe", "max", val);
  }, []);

  const handleUpdateSmCurrent = useCallback((val: number) => {
    hudActionContextRef.current.updateStat("sm", "current", val);
  }, []);

  const handleUpdateSmMax = useCallback((val: number) => {
    hudActionContextRef.current.updateStat("sm", "max", val);
  }, []);

  const handleOpenUltimoSuspiroModal = useCallback(() => {
    setIsUltimoSuspiroModalOpen(true);
  }, []);

  const handleAdvanceActiveUltimoSuspiro = useCallback(() => {
    const ctx = hudActionContextRef.current;
    const isExtra = ctx.effectiveActiveFichaId !== "main";
    const targetPlayer = isExtra
      ? ctx.extraFichas.find((f) => f.id === ctx.effectiveActiveFichaId) || ctx.state
      : { ...ctx.mainState, id: userUidRef.current };
    ctx.handleMasterAdvanceUltimoSuspiroTurn(
      targetPlayer,
      isExtra,
      isExtra ? ctx.effectiveActiveFichaId : undefined,
    );
  }, []);

  const handleFinalizeActiveUltimoSuspiro = useCallback(() => {
    const ctx = hudActionContextRef.current;
    const isExtra = ctx.effectiveActiveFichaId !== "main";
    const targetPlayer = isExtra
      ? ctx.extraFichas.find((f) => f.id === ctx.effectiveActiveFichaId) || ctx.state
      : { ...ctx.mainState, id: userUidRef.current };
    ctx.handleMasterFinalizeUltimoSuspiroDeath(
      targetPlayer,
      isExtra,
      isExtra ? ctx.effectiveActiveFichaId : undefined,
    );
  }, []);

  const handleReviveActiveUltimoSuspiro = useCallback((targetHp: number) => {
    const ctx = hudActionContextRef.current;
    const isExtra = ctx.effectiveActiveFichaId !== "main";
    const targetPlayer = isExtra
      ? ctx.extraFichas.find((f) => f.id === ctx.effectiveActiveFichaId) || ctx.state
      : { ...ctx.mainState, id: userUidRef.current };
    ctx.handleMasterRevivePlayer(
      targetPlayer,
      targetHp,
      isExtra,
      isExtra ? ctx.effectiveActiveFichaId : undefined,
    );
  }, []);

  const handleRollAllInitiatives = useCallback(
    (explicitSelectedIds?: string[]) => {
      const syncedExtras = extraFichas
        .filter((f) => f.synchronized)
        .map((f) => ({
          id: `EXTRA_FICHA_${f.id}`,
          variables: f.variables || {},
          pdis: normalizePdis(f.pdis, []),
        }));
      const combined = [...players, ...syncedExtras];
      const participantIds = combined.map((p) => p.id);
      const reconciled = reconcileInitiativeSelection(
        initiativeFilterRef.current,
        participantIds,
      );
      initiativeFilterRef.current = reconciled;
      const selectedIds = explicitSelectedIds ?? reconciled.selectedIds;
      if (selectedIds.length === 0) return;

      const newInits = rollFilteredInitiatives(combined, selectedIds);
      setInitiatives(newInits);
    },
    [players, extraFichas],
  );

  const handleClearChatHistory = () => {
    setShowClearChatModal(true);
  };

  const confirmClearChatHistory = async () => {
    setShowClearChatModal(false);
    try {
      const currentRoom =
        localStorage.getItem("demologia_current_room_id") || "mesa_principal";
      await clearMessages(currentRoom, isOnline);
    } catch (err) {
      console.error("Erro ao limpar histórico do chat:", err);
    }
  };

  const handleApplyGameMode = async (
    target: "all" | string,
    _newMode: GameMode,
    options?: { skipTransition?: boolean },
  ) => {
    const skipTransition = Boolean(options?.skipTransition);
    const updatedConfig: GameModeConfig = {
      globalMode: "rl",
      playerModes: {},
      skipTransition,
    };

    setGameModeConfig(updatedConfig);
    try {
      localStorage.setItem("demologia_game_mode_config", JSON.stringify(updatedConfig));
    } catch {}

    try {
      await supabase.from("players").upsert({
        id: "MASTER_STATE",
        data: {
          modeConfig: updatedConfig,
        },
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      console.warn("Erro ao sincronizar MASTER_STATE com o modo Real L:", err);
    }

    if (target !== "all") {
      try {
        const targetPlayer = players.find((p) => p.id === target);
        if (targetPlayer) {
          const currentData = targetPlayer.data || targetPlayer;
          await supabase.from("players").update({
            data: { ...currentData, mode: "rl" },
          }).eq("id", target);
        }
      } catch (err) {
        console.warn("Erro ao atualizar modo individual no Supabase:", err);
      }
    }

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "mode_update",
        payload: updatedConfig,
      });
    } catch (err) {
      console.warn("Erro no broadcast de mode_update:", err);
    }
  };

  const handleTogglePlayerMode = (playerId: string) => {
    handleApplyGameMode(playerId, "rl");
  };

  const triggerSceneFadeCue = useCallback(
    (cue: SceneFadeCuePayload) => {
      globalChannelRef.current
        ?.send({
          type: "broadcast",
          event: "scene_fade",
          payload: cue,
        })
        .catch(() => {});

      runLocalScreenFadeOverlay(cue);
    },
    [runLocalScreenFadeOverlay],
  );

  const handleDeactivateDirectorScene = async () => {
    cancelActiveTimeline();
    return sceneDirectorSync.deactivateScene();
  };

  const handleActivateDirectorScene = async (scene: NarrativeScene) => {
    cancelActiveTimeline();
    const result = await sceneDirectorSync.activateScene(scene.id);
    const schedule = buildExecutionSchedule(scene.timelineNodes || []);
    const hasOstNodeAtZero = schedule.some(
      (item) => item.node.type === "ost" && item.executeAtMs === 0,
    );
    const hasModeNodeAtZero = schedule.some(
      (item) => item.node.type === "mode" && item.executeAtMs === 0,
    );

    if (!hasOstNodeAtZero) {
      if (scene.linkedTrackUrl === "stop") {
        musicSync.stop().catch((err) => {
          console.warn("[SceneDirector] Falha ao parar OST:", err);
        });
      } else if (scene.linkedTrackUrl && scene.linkedTrackUrl !== "keep") {
        const targetTrack =
          musicSync.getTracks().find((t) => t.url === scene.linkedTrackUrl) ||
          ostTracks.find((t) => t.url === scene.linkedTrackUrl);
        if (targetTrack) {
          musicSync.playTrack(targetTrack).catch((err) => {
            console.warn("[SceneDirector] Falha ao iniciar OST da cena:", err);
          });
        }
      }
    }

    if (!hasModeNodeAtZero && scene.targetGameMode !== "keep") {
      handleApplyGameMode("all", scene.targetGameMode).catch((err) => {
        console.warn("[SceneDirector] Falha ao aplicar modo da cena:", err);
      });
    }

    if (schedule.length > 0) {
      setRunningTimelineSceneId(scene.id);
      let maxMs = 0;

      for (const item of schedule) {
        if (item.executeAtMs > maxMs) maxMs = item.executeAtMs;
        const tid = window.setTimeout(() => {
          const { node } = item;
          if (node.type === "ost") {
            if (node.params.ostAction === "stop") {
              const fadeOutSec = clampOstFadeOutSec(node.params.ostFadeOutSeconds);
              musicSync.stop({ fadeOutSeconds: fadeOutSec }).catch(() => {});
            } else if (node.params.trackUrl) {
              const targetTrack =
                musicSync.getTracks().find((t) => t.url === node.params.trackUrl) ||
                ostTracks.find((t) => t.url === node.params.trackUrl);
              if (targetTrack) {
                musicSync.playTrack(targetTrack).catch(() => {});
              }
            }
          } else if (node.type === "sfx" && node.params.effectId) {
            const effects = musicSync.soundBoard.getSnapshot().effects;
            const targetFx = effects.find((fx) => fx.id === node.params.effectId);
            if (targetFx) {
              musicSync.soundBoard.playEffect({
                ...targetFx,
                volume: node.params.volume ?? targetFx.volume,
              });
            }
          } else if (node.type === "mode" && node.params.targetMode) {
            handleApplyGameMode("all", node.params.targetMode, {
              skipTransition: true,
            }).catch(() => {});
          } else if (node.type === "clock" && node.params.clockId) {
            const act = node.params.clockAction || "advance";
            const amt = node.params.amount || 1;
            if (act === "advance") {
              void sceneDirectorSync.stepClock(node.params.clockId, amt);
            } else if (act === "regress") {
              void sceneDirectorSync.stepClock(node.params.clockId, -amt);
            } else if (act === "reset") {
              void sceneDirectorSync.clearClockProgress(node.params.clockId);
            } else if (act === "reveal" || act === "hide") {
              const found = sceneDirectorSync.masterState.clocks.find(
                (c) => c.id === node.params.clockId,
              );
              const wantVisible = act === "reveal";
              if (found && found.visibleToPlayers !== wantVisible) {
                void sceneDirectorSync.toggleClockVisibility(found.id);
              }
            }
          } else if (node.type === "handout" && node.params.handoutId) {
            if (node.params.handoutAction === "reveal_secret") {
              void handoutsSync.toggleHandoutSecret(node.params.handoutId);
            } else {
              void handoutsSync.updateHandoutVisibility(node.params.handoutId, "all");
            }
          } else if (node.type === "fade") {
            const opacity = node.params.opacity ?? 0.6;
            const holdSec = node.params.holdSeconds || node.durationSec || 2.5;
            triggerSceneFadeCue({
              mode: "dim",
              opacity,
              fadeInSec: 0.7,
              holdSeconds: holdSec,
              fadeOutSec: 0.7,
              easingStyle: "quad",
              easingDirection: "inout",
            });
          } else if (node.type === "blackout") {
            triggerSceneFadeCue({
              mode: "blackout",
              opacity: 1,
              fadeInSec: clampFadeTransitionSec(node.params.fadeInSec, 1),
              holdSeconds: clampBlackoutHoldSec(node.params.holdSeconds, 2),
              fadeOutSec: clampFadeTransitionSec(node.params.fadeOutSec, 1),
              easingStyle: normalizeBlackoutEasingStyle(node.params.easingStyle),
              easingDirection: normalizeBlackoutEasingDirection(
                node.params.easingDirection,
              ),
            });
          } else if (node.type === "background") {
            if (node.params.backgroundAction === "default") {
              void handleApplySceneBackground({
                mode: "default",
                url: null,
                mediaType: null,
                name: "",
              });
            } else if (node.params.backgroundUrl) {
              void handleApplySceneBackground({
                mode: "custom",
                url: node.params.backgroundUrl,
                mediaType:
                  node.params.backgroundMediaType ||
                  detectBackgroundMediaType(node.params.backgroundUrl),
                name: node.params.backgroundName || "",
              });
            }
          } else if (node.type === "appearance") {
            const action = node.params.appearanceAction === "reset" ? "reset" : "preset";
            void tabletopThemeSync
              .applyAppearancePreset(action, node.params.appearancePresetId)
              .then((res) => {
                if (res.ok && res.clearSceneBackground) {
                  void handleApplySceneBackground({
                    mode: "default",
                    url: null,
                    mediaType: null,
                    name: "",
                  });
                }
              });
          }
        }, item.executeAtMs);
        timelineTimersRef.current.push(tid);
      }

      const endTid = window.setTimeout(() => {
        setRunningTimelineSceneId((curr) => (curr === scene.id ? null : curr));
      }, maxMs + 400);
      timelineTimersRef.current.push(endTid);
    }

    return result;
  };

  const handleNotifyCombatTurn = useCallback(
    (participant: any, round: number) => {
      if (!participant || participant.isExtraSheet || !participant.id) return;
      globalChannelRef.current
        ?.send({
          type: "broadcast",
          event: "turn_notify",
          payload: {
            targetPlayerId: participant.id,
            characterName: participant.name || "Agente",
            round,
          },
        })
        .catch(() => {});
    },
    [],
  );

  // Active-scene popup removed for players; overlay renders strictly for public Tension Clocks
  const showPlayerSceneOverlay =
    (currentPage === "ficha" ||
      currentPage === "ficha_extra" ||
      currentPage === "oraculo" ||
      currentPage === "handouts") &&
    sceneDirectorSync.publicState.visibleClocks.length > 0;

  return (
    <MotionConfig
      reducedMotion={
        playerSettings.reducedMotion ||
        tabletopThemeSync.customization.interfaceStyle.animationIntensity === "reduced"
          ? "always"
          : "user"
      }
    >
    <div id="app" className="relative min-h-screen">
      {!ostAudioAccepted && (
        <button
          type="button"
          onClick={handleUnlockOstAudio}
          onTouchStart={handleUnlockOstAudio}
          onPointerDown={handleUnlockOstAudio}
          aria-label="Ativar sincronização sonora da mesa"
          className="fixed inset-0 z-[9998] w-full h-[100dvh] bg-transparent border-none outline-none opacity-0 cursor-default select-none touch-manipulation"
        />
      )}
      {(() => {
        const hasSceneBg = Boolean(customStyle.backgroundUrl);
        const themeBg = tabletopThemeSync.customization.background;
        const hasThemeMediaBg = !hasSceneBg && Boolean(themeBg?.url);
        const activeBgUrl = hasSceneBg
          ? customStyle.backgroundUrl!
          : hasThemeMediaBg
            ? themeBg.url
            : null;
        const hasCustomBg = Boolean(activeBgUrl);
        const resolvedBgMediaType = hasSceneBg
          ? customStyle.backgroundMediaType ||
            (isVideoBackground(customStyle.backgroundUrl)
              ? "video"
              : detectBackgroundMediaType(customStyle.backgroundUrl))
          : hasThemeMediaBg
            ? themeBg.mediaType === "default"
              ? detectBackgroundMediaType(themeBg.url)
              : themeBg.mediaType
            : "default";
        const isVideoBg =
          hasCustomBg &&
          (resolvedBgMediaType === "video" || isVideoBackground(activeBgUrl));
        const activeOverlayOpacity = hasSceneBg
          ? customStyle.backgroundFade !== undefined
            ? customStyle.backgroundFade
            : 0
          : hasThemeMediaBg
            ? themeBg.overlayOpacity
            : 0;
        const isThemeColorActive =
          tabletopThemeSync.customization.colors.background !== "#0b0b0d" ||
          tabletopThemeSync.customization.colors.primary !== "#8f171c";

        return (
          <div
            id="app-bg"
            data-bg-mode={hasCustomBg ? "custom" : "default"}
            data-bg-source={hasSceneBg ? "scene" : hasThemeMediaBg ? "customization" : "default"}
            data-bg-media-type={resolvedBgMediaType}
            data-day-period={dayCycleSync.period}
            className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
            style={{
              ...(hasCustomBg
                ? {
                    backgroundColor: tabletopThemeSync.customization.colors.background || "#060609",
                    transition: `transform ${cutsceneState?.active ? (cutsceneState.duration || 6) + "s ease-out" : "1s ease-out"}`,
                  }
                : activeMode === "rl"
                  ? {
                      backgroundImage: `url('/fundo.svg')`,
                      backgroundSize: "100% 100%",
                      backgroundPosition: "center",
                      backgroundRepeat: "no-repeat",
                      backgroundColor: dayCycleSync.isNight ? "#070914" : "#350306",
                      transition: cutsceneState?.active
                        ? `transform ${cutsceneState.duration || 6}s ease-out`
                        : undefined,
                    }
                  : isThemeColorActive
                    ? {
                        backgroundImage: `radial-gradient(ellipse 90% 55% at 50% -12%, var(--ct-primary-soft, rgba(181, 42, 48, 0.14)) 0%, transparent 70%)`,
                        backgroundColor: tabletopThemeSync.customization.colors.background,
                      }
                    : {
                        backgroundImage: `radial-gradient(ellipse 95% 55% at 50% -12%, rgba(181, 42, 48, 0.16) 0%, rgba(110, 14, 20, 0.08) 35%, rgba(11, 11, 14, 0) 70%), radial-gradient(ellipse 70% 45% at 85% 95%, rgba(143, 23, 28, 0.08) 0%, transparent 60%), linear-gradient(180deg, #0e0d12 0%, #0a0a0d 35%, #070709 100%)`,
                        backgroundColor: "#070709",
                      }),
              transform: cutsceneState?.active
                ? `scale(${cutsceneState.zoom || 1}) translateZ(0)`
                : "translateZ(0)",
              willChange: cutsceneState?.active ? "transform" : "auto",
            }}
          >
            {/* Camada noturna dedicada (/fundo_noite.svg) com transição suave ao escurecer */}
            {!hasCustomBg && (
              <div
                data-testid="night-svg-background"
                aria-hidden="true"
                className={`absolute inset-0 pointer-events-none transition-opacity duration-700 ${
                  dayCycleSync.isNight ? "opacity-100" : "opacity-0"
                }`}
                style={{
                  backgroundImage: `url('/fundo_noite.svg')`,
                  backgroundSize: "100% 100%",
                  backgroundPosition: "center",
                  backgroundRepeat: "no-repeat",
                  backgroundColor: "#070914",
                }}
              />
            )}
            {hasCustomBg &&
              activeBgUrl &&
              (isVideoBg ? (
                <video
                  key={activeBgUrl}
                  src={activeBgUrl}
                  autoPlay
                  loop
                  muted
                  playsInline
                  data-testid="app-bg-video"
                  onLoadedData={(e) => {
                    e.currentTarget.play().catch(() => {});
                  }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  key={activeBgUrl}
                  src={activeBgUrl}
                  alt=""
                  aria-hidden="true"
                  data-testid="app-bg-image"
                  className="w-full h-full object-cover"
                />
              ))}
            {hasCustomBg && activeOverlayOpacity > 0 && (
              <div
                className="absolute inset-0 transition-opacity duration-500"
                style={{
                  backgroundColor: `rgba(0,0,0,${activeOverlayOpacity / 100})`,
                }}
              />
            )}
          </div>
        );
      })()}
      <MaskActiveBackground
        active={
          (currentPage === "ficha" || currentPage === "ficha_extra") &&
          Boolean(activeMask)
        }
        maskId={activeMask?.id}
      />
      <AnimatePresence>
      {supabaseConfigError && (
        <MotionModalBackdrop className="fixed inset-0 z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <MotionSheetPanel className="bg-[#111]/95 border-2 border-blood-red/60 rounded-none max-w-2xl w-full p-6 md:p-8 shadow-[0_0_50px_rgba(255,0,0,0.3)] relative my-8">
            <button
              onClick={() => setSupabaseConfigError(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-full transition-all cursor-pointer"
              title="Fechar Aviso (Usar Modo Local)"
            >
              <X size={20} />
            </button>
            
            <div className="flex items-center gap-4 border-b border-blood-red/20 pb-4 mb-6">
              <div className="p-3 bg-blood-red/10 border border-blood-red/30 rounded-none text-blood-red animate-pulse">
                <Cloud size={32} />
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-black text-white uppercase tracking-wider">
                  Configuração ou Chave Supabase Inválida
                </h2>
                <p className="text-xs text-blood-red/85 font-mono mt-1">
                  {supabaseConfigError}
                </p>
              </div>
            </div>

            <div className="space-y-6 text-gray-300 text-sm leading-relaxed max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
              <p>
                O aplicativo detectou que a conexão com o banco de dados do Supabase falhou (por exemplo: erro <strong>Invalid API key</strong>, chaves expiradas ou permissões do PostgreSQL pendentes). Para que a sincronização funcione em tempo real com o mestre, os jogadores e as músicas em múltiplos dispositivos, realize o passo a passo a seguir:
              </p>

              <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-none">
                <h3 className="font-bold text-yellow-400 uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></span>
                  🚨 CRÍTICO: Criar Tabela e Configurar SQL no Supabase
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed mb-2">
                  Como você está usando um novo projeto do Supabase (ou mudou de servidor), é <strong>absolutamente necessário</strong> criar o banco de dados e as políticas de acesso. Caso contrário, você receberá erro de permissão ou tabela inexistente ("relation players does not exist"):
                </p>
                <ol className="mb-3 space-y-2 list-decimal list-inside text-xs text-gray-400">
                  <li>No painel do seu projeto Supabase, acesse a guia <strong>SQL Editor</strong> no menu lateral esquerdo.</li>
                  <li>Clique em <strong>New Query</strong> (Nova Consulta).</li>
                  <li>Copie e cole todo o código SQL abaixo no painel:</li>
                </ol>
                <div className="relative group mt-2 mb-3">
                  <pre className="text-[10px] text-gray-300 font-mono bg-black/60 p-3 rounded-none border border-[#222] overflow-x-auto max-h-[180px] whitespace-pre select-all">
{`-- 1. Criar a tabela principal (use supabase_setup_completo.sql para o setup completo)
CREATE TABLE IF NOT EXISTS public.players (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.players ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE public.players REPLICA IDENTITY FULL;

-- 2. Habilitar o RLS (Row Level Security)
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;

-- 3. Remover políticas antigas caso existam
DROP POLICY IF EXISTS "enable_read_all" ON public.players;
DROP POLICY IF EXISTS "enable_insert_all" ON public.players;
DROP POLICY IF EXISTS "enable_update_all" ON public.players;
DROP POLICY IF EXISTS "enable_delete_all" ON public.players;

-- 4. Criar políticas para as fichas e mestre compartilhados
CREATE POLICY "enable_read_all" ON public.players FOR SELECT USING (true);
CREATE POLICY "enable_insert_all" ON public.players FOR INSERT WITH CHECK (true);
CREATE POLICY "enable_update_all" ON public.players FOR UPDATE USING (true);
CREATE POLICY "enable_delete_all" ON public.players FOR DELETE USING (true);

-- 5. Garantir permissões de acesso e leitura/escrita pública
GRANT ALL ON TABLE public.players TO anon, authenticated, service_role;`}
                  </pre>
                </div>
                <ol start={4} className="space-y-2 list-decimal list-inside text-xs text-gray-400">
                  <li>Clique no botão azul <strong>Run</strong> (no canto inferior direito ou use Ctrl+Enter/Cmd+Enter) para executar o código.</li>
                  <li>Pronto! O erro de permissão sumirá instantaneamente no Vercel e aqui no visualizador.</li>
                </ol>
              </div>

              <div className="bg-black/40 border border-[#333] p-4 rounded-none">
                <h3 className="font-bold text-white uppercase tracking-wider text-xs mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 bg-blood-red rounded-full"></span>
                  Como Obter as Chaves no Supabase (Passo a Passo)
                </h3>
                <ol className="space-y-3 list-decimal list-inside text-xs text-gray-400">
                  <li>
                    Acesse o painel do seu projeto no Supabase em <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="text-blood-red hover:underline font-semibold">supabase.com</a>.
                  </li>
                  <li>
                    Selecione seu projeto. No menu lateral esquerdo, clique no ícone de engrenagem <strong>(Settings / Configurações)</strong> e depois em <strong>API</strong>.
                  </li>
                  <li>
                    Na parte superior, você encontrará a seção <strong>Project API keys</strong> e <strong>Project URL</strong>.
                  </li>
                  <li>
                    Copie o valor de <strong>Project URL</strong> (ex: <code className="text-gray-300 font-mono bg-[#222] px-1 py-0.5 rounded-none">https://xxxx.supabase.co</code>) e adicione no painel lateral do AI Studio nos segredos (Secrets) com o nome:
                    <div className="mt-1 font-mono text-white bg-black/60 p-2 rounded-none border border-[#222] break-all select-all">
                      VITE_SUPABASE_URL
                    </div>
                  </li>
                  <li>
                    Copie a chave <strong>anon / public key</strong> (ex: <code className="text-gray-300 font-mono bg-[#222] px-1.5 py-0.5 rounded-none">eyJhbGciOi...</code>) e adicione no painel de segredos do AI Studio com o nome:
                    <div className="mt-1 font-mono text-white bg-black/60 p-2 rounded-none border border-[#222] break-all select-all">
                      VITE_SUPABASE_PUBLIC_ANON_KEY
                    </div>
                  </li>
                </ol>
              </div>

              <div className="bg-blood-red/5 border border-blood-red/20 p-4 rounded-none">
                <h3 className="font-bold text-white uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></span>
                  Como Criar/Mudar para um Servidor mais Perto (São Paulo)
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Criar o projeto em um servidor em São Paulo diminui drasticamente a latência e deixa as rolagens e atualizações de vida e energia instantâneas no Brasil:
                </p>
                <ol className="mt-2 space-y-2 list-decimal list-inside text-xs text-gray-400">
                  <li>Crie um novo projeto no site do Supabase clicando em <strong>New Project</strong>.</li>
                  <li>Na tela de criação, configure o nome, senha do banco, e na opção de <strong>Region</strong> escolha <strong>São Paulo (sa-east-1)</strong>.</li>
                  <li>Aguarde cerca de 2 minutos para o servidor iniciar.</li>
                  <li>Vá em <strong>Settings &gt; API</strong>, copie a nova URL e chave anônima, e substitua as anteriores nos segredos do AI Studio / Vercel.</li>
                </ol>
              </div>

              <div className="bg-[#1A1A1A] p-4 rounded-none border border-[#333]">
                <h3 className="font-bold text-white uppercase tracking-wider text-xs mb-2">
                  Onde Configuro as Chaves no Vercel ou AI Studio?
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Para o Vercel: adicione as Environment Variables chamadas <strong>VITE_SUPABASE_URL</strong> e <strong>VITE_SUPABASE_PUBLIC_ANON_KEY</strong> nas configurações do projeto na dashboard da Vercel e faça um novo Deploy. No AI Studio, configure no menu lateral/superior em Secrets.
                </p>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#222] flex flex-col sm:flex-row gap-3 justify-end items-center">
              <span className="text-[10px] text-gray-500 font-mono text-center sm:text-left">
                Suas fichas e dados serão salvos somente no navegador enquanto usar sem Supabase.
              </span>
              <button
                onClick={() => setSupabaseConfigError(null)}
                className="w-full sm:w-auto bg-blood-red hover:bg-red-700 text-white font-bold uppercase tracking-widest text-[10px] px-6 py-2.5 rounded-none transition-colors cursor-pointer"
              >
                Entendi, Usar Offline
              </button>
            </div>
          </MotionSheetPanel>
        </MotionModalBackdrop>
      )}
      </AnimatePresence>
      
      {/* Fade / Blackout Block Overlay */}
      {fadeBlockState !== null && (
        <div
          data-testid="scene-fade-overlay"
          className={`fixed inset-0 bg-black pointer-events-none ${fadeBlockState.layer === 'Tela' ? 'z-[999]' : 'z-[5]'}`}
          style={{
            opacity: fadeBlockState.opacity ?? 0,
            transitionProperty: "opacity",
            transitionDuration: `${fadeBlockState.transitionDurationSec ?? 0.7}s`,
            transitionTimingFunction: fadeBlockState.timingFunction || "linear",
          }}
        />
      )}

      {/* Cinematic Overlay */}
      <div className={`fixed inset-0 pointer-events-none flex flex-col justify-center items-center z-[500] transition-opacity duration-1000 ${cutsceneState?.active ? 'opacity-100' : 'opacity-0'}`}>
         {/* Cinematic Bars */}
         {cutsceneState?.bars && (
            <>
               <div className="absolute top-0 left-0 right-0 bg-black/95 transition-all duration-[2000ms]" style={{ height: cutsceneState?.active ? '15vh' : '0vh' }}></div>
               <div className="absolute bottom-0 left-0 right-0 bg-black/95 transition-all duration-[2000ms]" style={{ height: cutsceneState?.active ? '15vh' : '0vh' }}></div>
            </>
         )}
         {/* Title Display */}
         {(cutsceneState?.title || cutsceneState?.subtitle) && (
            <div className={`text-center drop-shadow-[0_0_20px_rgba(0,0,0,1)] max-w-4xl px-6 flex flex-col gap-4 ${cutsceneState?.fontFamily || 'font-archivo'}`}>
              {cutsceneState.title && (
                 <TypewriterText 
                    className={`text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-[0.1em] md:tracking-[0.2em] leading-none ${cutsceneState?.textShadow !== false ? '[text-shadow:4px_4px_0px_#000]' : ''}`} 
                    style={{ color: cutsceneState.textColor || '#FFFFFF' }}
                    text={cutsceneState.title}
                 />
              )}
              {cutsceneState.subtitle && (
                 <TypewriterText
                    className={`text-sm md:text-base lg:text-xl uppercase font-bold tracking-[0.3em] ${!cutsceneState?.fontFamily ? 'font-mono' : ''} ${cutsceneState?.textShadow !== false ? '[text-shadow:2px_2px_0px_#000]' : ''}`} 
                    style={{ color: cutsceneState.subtitleColor || (cutsceneState.textColor ? `${cutsceneState.textColor}aa` : '#ef4444') }}
                    text={cutsceneState.subtitle}
                    speed={30}
                 />
              )}
            </div>
         )}
      </div>

      <div className={`w-full min-h-[100dvh] transition-opacity duration-700 ${cutsceneState?.active ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>

      <AnimatePresence>
      {showUpdateLog && (
        <MotionModalBackdrop
          className="fixed inset-0 z-[250] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowUpdateLog(false)}
        >
          <MotionSheetPanel
            className="bg-[#0e0e12]/95 border-t sm:border border-[#26262e] rounded-none p-5 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.85)] max-w-xl w-full relative overflow-hidden"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[3px] w-full bg-[var(--op-red)] absolute top-0 left-0" />
            <div className="sm:hidden flex justify-center pb-3">
              <div className="w-10 h-1 bg-[#32323e] rounded-none" />
            </div>
            <button
              onClick={() => setShowUpdateLog(false)}
              className="absolute top-3 right-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#686872] hover:text-white hover:bg-white/[0.06] rounded-none transition-colors cursor-pointer touch-manipulation"
              aria-label="Fechar changelog"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono uppercase font-bold tracking-widest text-[var(--op-red-bright)]">
                Histórico de Atualizações
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#dedede] uppercase tracking-wider font-mono mb-4 pr-10">
              Registro de Versão // Sistema
            </h2>

            <ul className="text-xs font-mono text-[#9a9aa4] list-none space-y-3 border-t border-[#1c1c24] pt-4">
              <li className="flex items-start gap-2">
                <span className="text-emerald-400 font-bold shrink-0">[+]</span>
                <span>
                  <strong className="text-white">Design System Quadrado & Moderno:</strong> Interface reestruturada com bordas sólidas, navegação YouTube drawer fluida e paleta oficial.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-400 font-bold shrink-0">[+]</span>
                <span>
                  <strong className="text-white">Painel Linear de OSTs:</strong> Lista organizada de trilhas sonoras com fader preciso, status em tempo real e controle de upload seguro.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-purple-400 font-bold shrink-0">[+]</span>
                <span>
                  <strong className="text-white">Fichas Extras & Nuvem:</strong> Gerenciamento tático de NPCs e ameaças paranormais integrado ao combate e iniciativas.
                </span>
              </li>
            </ul>

            <div className="mt-6 pt-4 border-t border-[#181820] flex justify-end">
              <button
                type="button"
                onClick={() => setShowUpdateLog(false)}
                className="w-full sm:w-auto min-h-[44px] bg-[#16161c] hover:bg-[#202028] border border-[#2b2b34] hover:border-[#40404e] text-white font-mono text-xs uppercase tracking-wider py-2.5 px-6 rounded-none transition-colors cursor-pointer touch-manipulation"
              >
                Fechar
              </button>
            </div>
          </MotionSheetPanel>
        </MotionModalBackdrop>
      )}
      </AnimatePresence>

      <PasswordAuthModal
        isOpen={showPasswordModal}
        onClose={() => {
          setShowPasswordModal(false);
          setPasswordInput("");
          setPasswordError(false);
        }}
        onSuccess={() => {
          setIsMestreAuth(true);
          setShowPasswordModal(false);
          setCurrentPage("mestre");
          setPasswordInput("");
        }}
      />

      <BaseAccessRequestModal
        isOpen={showBaseRequestModal}
        playerName={mainState?.name || "Agente"}
        currentRequest={baseAccessSync.currentPlayerRequest}
        isSubmitting={baseAccessSync.isSubmitting}
        onRequestAccess={() =>
          baseAccessSync.requestAccess(mainState?.name || "Agente")
        }
        onClose={() => setShowBaseRequestModal(false)}
      />

      <ModeTransitionEffect phase={modeFadePhase} />

      {(showModeModal || hasOpenedModeModal) && (
        <Suspense fallback={null}>
          <MasterGameModeModal
            isOpen={showModeModal}
            onClose={handleCloseModeModal}
            currentGlobalMode={gameModeConfig.globalMode || "demologia"}
            playerModes={gameModeConfig.playerModes || {}}
            players={players}
            onApplyMode={handleApplyGameMode}
          />
        </Suspense>
      )}

      <AnimatePresence>
      {playerToKick && (
        <MotionModalBackdrop
          className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPlayerToKick(null)}
        >
          <MotionSheetPanel
            className="bg-[#0e0e12]/95 border-t sm:border border-[#26262e] rounded-none p-5 sm:p-8 max-w-sm w-full relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[3px] w-full bg-red-600 absolute top-0 left-0" />
            <div className="sm:hidden flex justify-center pb-3">
              <div className="w-10 h-1 bg-[#32323e] rounded-none" />
            </div>
            <h2 className="text-base font-bold text-white uppercase tracking-wider font-mono mb-2">
              {playerToKick.isExtraSheet
                ? "Remover Criatura da Sessão"
                : "Confirmar Desconexão"}
            </h2>
            <p className="text-xs text-[#8c8c96] font-mono leading-relaxed mb-6 border-b border-[#1c1c24] pb-4">
              {playerToKick.isExtraSheet ? (
                <>
                  Deseja remover o exemplar{" "}
                  <strong className="text-white uppercase font-bold">
                    {playerToKick.name}
                  </strong>{" "}
                  das Iniciativas da sessão atual? A ficha original na Biblioteca de
                  Criaturas não será alterada nem excluída.
                </>
              ) : (
                <>
                  Deseja desconectar a ficha de{" "}
                  <strong className="text-white uppercase font-bold">
                    {playerToKick.name}
                  </strong>{" "}
                  da sessão atual? A ficha poderá se reconectar caso o jogador clique em Conectar.
                </>
              )}
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setPlayerToKick(null)}
                className="flex-1 min-h-[44px] bg-[#16161f] hover:bg-[#222230] active:scale-95 border border-[#2c2c38] text-gray-300 hover:text-white font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-3 rounded-none transition-all cursor-pointer text-center touch-manipulation"
              >
                Não
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = playerToKick;
                  setPlayerToKick(null);
                  if (target.isExtraSheet && target.rawExtraSheetId) {
                    setExtraFichas((prev) =>
                      prev.filter((f) => f.id !== target.rawExtraSheetId),
                    );
                    if (activeFichaId === target.rawExtraSheetId) {
                      setActiveFichaId("main");
                    }
                    await supabase
                      .from("players")
                      .delete()
                      .eq("id", `EXTRA_FICHA_${target.rawExtraSheetId}`);
                  } else {
                    await supabase.from("players").delete().eq("id", target.id);
                  }
                }}
                className="flex-1 min-h-[44px] bg-blood-red hover:bg-red-700 active:scale-95 border border-blood-red text-white font-mono text-xs uppercase tracking-wider font-bold py-2.5 px-3 rounded-none transition-all shadow-[0_0_15px_rgba(143,23,28,0.4)] cursor-pointer text-center touch-manipulation"
              >
                Sim
              </button>
            </div>
          </MotionSheetPanel>
        </MotionModalBackdrop>
      )}
      </AnimatePresence>

      <AnimatePresence>
      {showClearChatModal && (
        <MotionModalBackdrop
          className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowClearChatModal(false)}
        >
          <MotionSheetPanel
            className="bg-[#0e0e12]/95 border-t sm:border border-[#26262e] rounded-none p-5 sm:p-6 max-w-sm w-full relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[2px] w-full bg-blood-red absolute top-0 left-0" />
            <div className="sm:hidden flex justify-center pb-3">
              <div className="w-10 h-1 bg-[#32323e] rounded-none" />
            </div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono mb-2">
              Apagar Histórico do Chat?
            </h2>
            <p className="text-xs text-[#8c8c96] font-mono leading-relaxed mb-5 border-b border-[#1c1c24] pb-3.5">
              Deseja limpar todas as mensagens do Chat da Mesa para todos os jogadores?
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearChatModal(false)}
                className="flex-1 min-h-[44px] bg-[#16161f] hover:bg-[#222230] active:scale-95 border border-[#2c2c38] text-gray-300 hover:text-white font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-3 rounded-none transition-all cursor-pointer text-center touch-manipulation"
              >
                Não
              </button>
              <button
                type="button"
                onClick={confirmClearChatHistory}
                className="flex-1 min-h-[44px] bg-blood-red hover:bg-red-700 active:scale-95 border border-blood-red text-white font-mono text-xs uppercase tracking-wider font-bold py-2.5 px-3 rounded-none transition-all shadow-[0_0_15px_rgba(143,23,28,0.4)] cursor-pointer text-center touch-manipulation"
              >
                Sim
              </button>
            </div>
          </MotionSheetPanel>
        </MotionModalBackdrop>
      )}
      </AnimatePresence>

      <div
        aria-hidden={Boolean(
          minigamesSync.activeAssignment ||
            sessionUtilitiesSync.isPauseActiveForPlayers,
        )}
        inert={Boolean(
          minigamesSync.activeAssignment ||
            sessionUtilitiesSync.isPauseActiveForPlayers,
        )}
        className={`flex flex-col lg:flex-row min-h-[100dvh] w-full ${
          minigamesSync.activeAssignment ||
          sessionUtilitiesSync.isPauseActiveForPlayers
            ? "pointer-events-none select-none"
            : ""
        }`}
      >
        <NavigationSidebar
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          isMestreAuth={isMestreAuth}
          setShowPasswordModal={setShowPasswordModal}
          setActiveFichaId={setActiveFichaId}
          setShowUpdateLog={setShowUpdateLog}
          gameMode={activeMode}
          onOpenModeModal={isMestreAuth ? handleOpenModeModal : undefined}
          isOnline={isOnline}
          unreadHandoutsCount={handoutsSync.unreadCount}
          onLogoutMaster={isMestreAuth ? handleLogoutMaster : undefined}
          customization={tabletopThemeSync.customization}
          isBaseUnlocked={baseAccessSync.isCurrentPlayerUnlocked}
          onOpenBaseAccessModal={() => setShowBaseRequestModal(true)}
        />

      <main className="flex-1 min-w-0 w-full transition-all min-h-[100dvh] relative z-10 flex flex-col">
        {/* Botão do menu somente quando fora de Mestre e Caderno (rola junto com o topo para não ficar na frente das informações) */}
        {currentPage !== "caderno" && currentPage !== "mestre" && (
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            style={{ top: "max(0.75rem, env(safe-area-inset-top, 0.75rem))" }}
            className={`lg:hidden absolute left-3 z-40 w-10 h-10 flex items-center justify-center transition-all duration-150 ease-out active:scale-95 cursor-pointer shadow-md rounded-none touch-manipulation ${
              isRlMode
                ? "bg-[#1a0b0e]/95 hover:bg-[#2a1015] active:bg-[#38141b] text-[#ff9aa0] hover:text-white border border-[#8f171c]/60"
                : "bg-[#111116]/95 hover:bg-[#1c1c24] active:bg-[#252530] text-[#dedede] hover:text-white border border-[#24242e]"
            }`}
            aria-label="Abrir menu de navegação"
            title="Menu"
          >
            <Menu size={19} />
          </button>
        )}

        {/* Indicador de Temperatura (à esquerda) + Dias e Horário (Dia/Noite) no canto superior direito + Fome/Sede recolhível na ficha */}
        {currentPage !== "mestre" && (
          <div
            style={{ top: "max(0.75rem, env(safe-area-inset-top, 0.75rem))" }}
            className="absolute right-3 lg:right-5 z-40 flex flex-col items-end pointer-events-none"
          >
            <div className="flex items-center gap-2 sm:gap-3">
              <TemperatureIndicator
                variant="stacked"
                day={dayCycleSync.state.day}
                minuteOfDay={dayCycleSync.state.minuteOfDay}
                isRlMode={isRlMode}
                isBaseRegulated={isPlayerTempRegulated}
                regulatedTempC={BASE_REGULATED_TEMPERATURE_C}
                onClick={
                  isMestreAuth
                    ? () => {
                        setCurrentPage("mestre");
                        setMestreTab("dias");
                      }
                    : undefined
                }
              />
              <DayCycleCornerBadge
                variant="stacked"
                day={dayCycleSync.state.day}
                period={dayCycleSync.period}
                formattedTime={dayCycleSync.formattedTime}
                isRlMode={isRlMode}
                onClick={
                  isMestreAuth
                    ? () => {
                        setCurrentPage("mestre");
                        setMestreTab("dias");
                      }
                    : undefined
                }
              />
            </div>
            {(currentPage === "ficha" || currentPage === "ficha_extra") && (
              <div className="-mt-1">
                <SurvivalBarsDropdown
                  survival={state.survival}
                  isRlMode={isRlMode}
                  onChange={handleUpdateSurvivalBars}
                  onOpenPendingCheck={() => {
                    setDailySurvivalRollResult(null);
                    setIsDailySurvivalModalOpen(true);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {showPlayerSceneOverlay && (
          <PlayerSceneOverlayBar
            publicState={sceneDirectorSync.publicState}
            isRlMode={isRlMode}
            extraTopClearance={
              currentPage === "ficha" || currentPage === "ficha_extra"
            }
          />
        )}

        <MotionTabSwitch
          viewKey={currentPage === "ficha_extra" ? `ficha_extra:${activeFichaId}` : currentPage}
          className="flex-1 flex flex-col w-full min-w-0"
        >
        {(currentPage === "ficha" || currentPage === "ficha_extra") && (
        <div className={`home-sheet-container max-w-7xl mx-auto w-full ${showPlayerSceneOverlay ? "pt-2.5 lg:pt-3" : "pt-[4.75rem] lg:pt-[4.75rem]"} pb-32 sm:pb-28 lg:pb-20 px-2.5 sm:px-4 lg:px-6 flex flex-col gap-3.5 sm:gap-4 lg:gap-6`}>
          {currentPage === "ficha_extra" && activeFichaId !== "main" && (
            <div className="w-full bg-[#0d0d13]/95 border border-[#262634] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 font-mono">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {state.isVirtualPlayer ? (
                  <span
                    data-testid="extra-sheet-virtual-player-badge"
                    className="text-[10px] uppercase tracking-widest px-1.5 py-0.5 bg-[#240a0e] text-[#ff9aa0] border border-[#b52a30]/75 font-bold shrink-0"
                  >
                    Player Virtual · Carnamal
                  </span>
                ) : (
                  <span className="text-[10px] uppercase tracking-widest px-1.5 py-0.5 bg-blue-950/50 text-blue-300 border border-blue-500/40 shrink-0">
                    Ficha Extra
                  </span>
                )}
                <span
                  data-testid="extra-sheet-mode-badge"
                  className={`text-[10px] uppercase tracking-widest px-1.5 py-0.5 border shrink-0 ${
                    state.hideDmSections
                      ? "bg-amber-950/50 text-amber-200 border-amber-500/40"
                      : "bg-[#1c090c] text-red-200 border-[#8f171c]"
                  }`}
                >
                  {state.hideDmSections ? "Visual Player" : "Modo DM"}
                </span>
                <span className="text-xs sm:text-sm font-bold text-white truncate">
                  {state.name || "Sem Nome"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="extra-sheet-toggle-hide-dm-btn"
                  aria-pressed={Boolean(state.hideDmSections)}
                  onClick={() =>
                    setState((prev: any) => ({
                      ...prev,
                      hideDmSections: !Boolean(prev.hideDmSections),
                    }))
                  }
                  title={
                    state.hideDmSections
                      ? "Restaurar partes DM (PE, Perfil, Habilidades e Tributo)"
                      : "Ocultar partes DM para a ficha se assemelhar à de um player"
                  }
                  className={`min-h-[40px] px-3 py-1.5 border text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation ${
                    state.hideDmSections
                      ? "bg-[#1a160c] hover:bg-[#272011] border-amber-500/60 text-amber-200"
                      : "bg-[#14141c] hover:bg-[#1e1e2a] border-[#2e2e40] text-[#d4d5e2] hover:text-white"
                  }`}
                >
                  {state.hideDmSections ? <Eye size={14} /> : <EyeOff size={14} />}
                  <span>
                    {state.hideDmSections
                      ? "Mostrar Partes DM"
                      : "Ocultar Partes DM"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage("oraculo")}
                  className="min-h-[40px] px-3 py-1.5 bg-[#1a090c] hover:bg-[#2c0d12] border border-[var(--op-red)]/50 text-white text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation"
                >
                  <Dices size={14} />
                  <span>Rolar Dados & Fórmulas</span>
                </button>
                {isMestreAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFichaId("main");
                      setCurrentPage("mestre");
                    }}
                    className="min-h-[40px] px-3 py-1.5 bg-[#14141c] hover:bg-[#1e1e2a] border border-[#2a2a36] text-[#c4c5d0] hover:text-white text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation"
                  >
                    <ArrowLeft size={14} />
                    <span>Mestre</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="w-full flex flex-col lg:flex-row gap-3.5 sm:gap-4 lg:gap-6 xl:gap-8 items-start">
          {/* Left Column: HUD, Variables, Skills */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-3.5 sm:gap-4 lg:gap-6">
            <div className="hud-wrapper-box">
              <SheetHud
                name={state.name || ""}
                hpCurrent={state.hp.current}
                hpMax={state.hp.max}
                peCurrent={state.pe.current}
                peMax={state.pe.max}
                smCurrent={state.sm.current}
                smMax={state.sm.max}
                ep={state.ep}
                lv={state.lv}
                profile={state.profile}
                variables={state.variables}
                statusEffects={state.statusEffects}
                ultimoSuspiro={state.ultimoSuspiro}
                isSheetRlMode={isSheetRlMode}
                useSmResource={isVirtualPlayerSheet}
                isMaster={isMestreAuth}
                canInteractUltimoSuspiro={
                  effectiveActiveFichaId === "main" || isMestreAuth
                }
                brandingHeaderTitle={effectiveTabletopBranding.headerTitle}
                brandingSecondaryLogo={effectiveTabletopBranding.secondaryLogo}
                brandingCampaignIcon={effectiveTabletopBranding.campaignIcon}
                brandingSeasonSubtitle={effectiveTabletopBranding.seasonSubtitle}
                activeMaskName={activeMask?.name || null}
                activeMaskIntent={activeMask?.killerIntent || null}
                onNameChange={handleHudNameChange}
                onChangeLv={handleHudLevelChange}
                onUpdateHpCurrent={handleUpdateHpCurrent}
                onUpdateHpMax={handleUpdateHpMax}
                onUpdatePeCurrent={handleUpdatePeCurrent}
                onUpdatePeMax={handleUpdatePeMax}
                onUpdateSmCurrent={handleUpdateSmCurrent}
                onUpdateSmMax={handleUpdateSmMax}
                onTriggerUltimoSuspiroTest={handleOpenUltimoSuspiroModal}
                onAdvanceUltimoSuspiroTurn={handleAdvanceActiveUltimoSuspiro}
                onFinalizeUltimoSuspiroDeath={handleFinalizeActiveUltimoSuspiro}
                onReviveUltimoSuspiro={handleReviveActiveUltimoSuspiro}
              />
            </div>

            <div className="section">
              {(() => {
                const activeProfile = normalizeCharacterProfile(state.profile);
                const profileDef = getProfileDefinition(activeProfile);
                const profileTheme = PROFILE_THEME_MAP[profileDef.id];
                const currentLv = normalizeLevel(
                  state.lv,
                  state.variables,
                  activeProfile,
                );
                const baseAttrLimit = getAttributeLimitForLevel(currentLv);
                return (
                  <>
                    <div className="section-title flex-wrap">
                      <span>Variáveis de Status</span>
                      {!isSheetRlMode && (
                        <div className="ml-auto flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid="sheet-profile-button"
                            data-profile={activeProfile}
                            onClick={() => setIsProfileModalOpen(true)}
                            aria-label={`Perfil do personagem: ${profileDef.name} (${getProfileBonusEntries(activeProfile)
                              .map((b) => `${b.stat} +${b.bonus}`)
                              .join(" · ")}). Clique para alterar o perfil.`}
                            title={`Perfil ativo: ${profileDef.name} (${getProfileBonusEntries(activeProfile)
                              .map((b) => `${b.stat} +${b.bonus}`)
                              .join(", ")})`}
                            className={`inline-flex items-center gap-1.5 min-h-[30px] px-2 py-1 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider border rounded-none cursor-pointer transition-all hover:brightness-125 touch-manipulation ${profileTheme.badgeBg} ${profileTheme.badgeBorder} ${profileTheme.badgeText}`}
                          >
                            <ProfileSymbolIcon symbol={profileDef.symbol} size={12} />
                            <span>{profileDef.name}</span>
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col gap-2.5">
                      {Object.entries(state.variables).map(([key, value]) => {
                        const upperKey = key.trim().toUpperCase();
                        const isDiceStat = isDiceStatusKey(upperKey);
                        const diceVal = isDiceStat
                          ? normalizeCarnamalDie(value, "1d4")
                          : "1d4";
                        const numVal = isDiceStat ? 0 : (Number(value) || 0);
                        const isDefaultStatus = isDefaultStatusKey(key);
                        const profileBonus = !isSheetRlMode
                          ? getProfileBonusForStat(key, activeProfile)
                          : 0;
                        const statLimit = !isSheetRlMode
                          ? getAttributeLimitForStat(currentLv, key, activeProfile)
                          : baseAttrLimit;
                        const isOverLimit = !isSheetRlMode && !isDiceStat
                          ? isAttributeOverLimit(numVal, currentLv, key, activeProfile)
                          : false;
                        const atMaxLimit = !isDiceStat && numVal >= statLimit;
                        const activePdiBadges = getActivePdiBadgesForStat(
                          key,
                          effectivePdisForRolls,
                        );
                        const statFriendlyLabel =
                          upperKey === "VIT"
                            ? "Vitalidade"
                            : upperKey === "SAN"
                              ? "Sanidade"
                              : upperKey === "OCU"
                                ? "Ocultismo"
                                : upperKey === "FS"
                                  ? "Físico"
                                  : upperKey === "MT"
                                    ? "Mental"
                                    : "";
                        return (
                          <div
                            key={key}
                            data-stat-key={key}
                            data-over-limit={isOverLimit ? "true" : "false"}
                            data-stat-limit={statLimit}
                            className={`var-list-row flex items-center justify-between gap-2 sm:gap-3 px-3 py-2 min-h-[48px] border rounded-none transition-colors ${
                              isOverLimit
                                ? "bg-[#1c1208]/90 border-amber-500/80"
                                : isRlMode
                                  ? "bg-[#150c0e]/90 border-[#8f171c]/45 hover:border-[#b52a30]/75 focus-within:border-[var(--op-red-bright)]"
                                  : "bg-[#101016]/90 border-[#242430] hover:border-[#343444] focus-within:border-[var(--op-red)]"
                            }`}
                          >
                            <div className="flex-1 min-w-[56px] flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                defaultValue={key}
                                readOnly={isDefaultStatus}
                                aria-label={`Nome da variável ${key}`}
                                title={
                                  isDefaultStatus
                                    ? `${statFriendlyLabel || key} — Atributo padrão do sistema`
                                    : "Clique para renomear variável"
                                }
                                className={`w-14 sm:w-auto sm:flex-1 min-w-[40px] bg-transparent font-mono font-bold text-sm uppercase tracking-wider outline-none focus:outline-none focus-visible:outline-none border-b border-transparent py-1 ${
                                  isOverLimit
                                    ? "text-amber-300"
                                    : "text-[var(--op-red-bright)] focus:border-[var(--op-red)]"
                                }`}
                                style={{ outline: "none" }}
                                onBlur={(e) => {
                                  if (!isDefaultStatus) renameVariable(key, e.target.value);
                                }}
                                onKeyDown={(e) =>
                                  e.key === "Enter" && e.currentTarget.blur()
                                }
                              />
                              {statFriendlyLabel && (
                                <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-wider text-[#8e8f9e]">
                                  {statFriendlyLabel}
                                </span>
                              )}
                              {isOverLimit && (
                                <span
                                  data-testid={`over-limit-badge-${key}`}
                                  title={`${key} (${numVal}) está acima do limite atual (${statLimit}) para LV ${currentLv} + ${profileDef.name}.`}
                                  className="px-1.5 py-0.5 text-[10px] font-mono font-bold uppercase tabular-nums border border-amber-500/75 bg-amber-950/75 text-amber-300 rounded-none leading-none"
                                >
                                  ACIMA ({numVal}/{statLimit})
                                </span>
                              )}
                              {activePdiBadges.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1">
                                  {activePdiBadges.map((badge) => (
                                    <span
                                      key={badge.key}
                                      title={`PDI ativo: ${badge.pdiName} (${badge.label})`}
                                      className={`px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums border rounded-none leading-none ${
                                        badge.type === "buff"
                                          ? "bg-emerald-950/70 border-emerald-700/70 text-emerald-300"
                                          : "bg-[#260b0f] border-[#7a191f] text-red-300"
                                      }`}
                                    >
                                      {badge.label}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                              {isDiceStat ? (
                                <>
                                  <select
                                    aria-label={`Dado de ${key}`}
                                    value={diceVal}
                                    onChange={(e) => updateVariable(key, e.target.value)}
                                    className="min-w-[74px] min-h-[38px] px-2 bg-[#0a0a0e] border border-[#8f171c]/55 focus:border-[var(--op-red-bright)] text-white text-center font-mono font-bold text-xs sm:text-sm uppercase rounded-none cursor-pointer touch-manipulation"
                                  >
                                    {CARNAMAL_DICE_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {opt.toUpperCase()}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      executeRoll(
                                        upperKey,
                                        `Teste de ${statFriendlyLabel || upperKey}`,
                                      )
                                    }
                                    title={`Rolar ${upperKey} (${diceVal.toUpperCase()})`}
                                    aria-label={`Rolar ${key}`}
                                    className="min-h-[38px] px-3 flex items-center justify-center gap-1.5 bg-[#8f171c] hover:bg-[#b52a30] active:scale-95 text-white border border-[#ff8085]/35 font-mono text-xs font-bold uppercase tracking-wider rounded-none transition-all cursor-pointer touch-manipulation"
                                  >
                                    <Dices size={14} />
                                    <span>Rolar</span>
                                  </button>
                                </>
                              ) : (
                                <>
                                  {(() => {
                                    const defaultFormula = getDefaultAttributeRollFormula(key);
                                    return (
                                      <button
                                        type="button"
                                        onClick={() => executeRoll(defaultFormula, `Teste de ${key}`)}
                                        title={`Rolar ${defaultFormula}`}
                                        aria-label={`Rolar ${defaultFormula}`}
                                        className="min-w-[36px] min-h-[36px] px-2 flex items-center justify-center bg-[#16161f] hover:bg-[#22222e] text-[#9ca3af] hover:text-white border border-[#262634] rounded-none transition-colors cursor-pointer touch-manipulation"
                                      >
                                        <Dices size={14} />
                                      </button>
                                    );
                                  })()}

                                  <button
                                    type="button"
                                    onClick={() => updateVariable(key, numVal - 1)}
                                    aria-label={`Diminuir ${key}`}
                                    className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#16161f] hover:bg-[#22222e] active:scale-95 text-[#9ca3af] hover:text-white border border-[#262634] rounded-none transition-all cursor-pointer touch-manipulation"
                                  >
                                    <Minus size={13} />
                                  </button>

                                  <MestreStatInput
                                    value={numVal}
                                    min={0}
                                    max={Math.max(statLimit, numVal)}
                                    onSave={(val) => updateVariable(key, val)}
                                    ariaLabel={`Valor de ${key}`}
                                    title={
                                      isOverLimit
                                        ? `${key} está acima do limite atual (${statLimit} no LV ${currentLv} · ${profileDef.name})`
                                        : `Valor de ${key} (máx. ${statLimit} no LV ${currentLv}${profileBonus > 0 ? ` · ${profileDef.name} +${profileBonus}` : ""})`
                                    }
                                    className={`w-12 min-h-[36px] bg-[#0a0a0e] border text-center font-mono font-bold text-sm outline-none focus:outline-none focus-visible:outline-none rounded-none ${
                                      isOverLimit
                                        ? "border-amber-500/80 text-amber-300"
                                        : "border-[#262634] focus:border-[var(--op-red)] text-white"
                                    }`}
                                  />

                                  <button
                                    type="button"
                                    disabled={atMaxLimit}
                                    onClick={() => updateVariable(key, numVal + 1)}
                                    aria-label={`Aumentar ${key}`}
                                    title={
                                      isOverLimit
                                        ? `Bloqueado: ${key} (${numVal}) está acima do limite (${statLimit}) para LV ${currentLv} · ${profileDef.name}`
                                        : atMaxLimit
                                          ? `Limite máximo de ${key} no LV ${currentLv} (${profileDef.name}): ${statLimit}`
                                          : `Aumentar ${key}`
                                    }
                                    className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#16161f] hover:bg-[#22222e] active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed text-[#9ca3af] hover:text-white border border-[#262634] rounded-none transition-all cursor-pointer touch-manipulation"
                                  >
                                    <Plus size={13} />
                                  </button>

                                  {!isDefaultStatus && (
                                    <button
                                      type="button"
                                      className="min-w-[34px] min-h-[36px] flex items-center justify-center text-[#686875] hover:text-[var(--op-red-bright)] hover:bg-red-950/25 border border-transparent hover:border-red-900/40 font-mono text-xs font-bold rounded-none transition-colors cursor-pointer touch-manipulation"
                                      onClick={() => removeVariable(key)}
                                      title={`Remover ${key}`}
                                      aria-label={`Remover variável ${key}`}
                                    >
                                      X
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
              <button className="btn-add" onClick={addVariable}>
                + ADICIONAR VARIÁVEL
              </button>
            </div>

            {!isSheetRlMode && (
              <div className="section skills-section">
                <div className="section-title">Habilidades (Skills)</div>
            <div className="skill-list">
              {state.skills.map((skill, index) => {
                const icon = icons[index % icons.length];
                const isActive = activeSkill === skill.id;
                return (
                  <div key={skill.id}>
                    <div
                      className="paper-bar"
                      onClick={() => toggleSkill(skill.id)}
                    >
                      <div className="skill-header">
                        <div className="skill-name-area">
                          <span
                            className="skill-icon"
                            style={
                              icon === "X"
                                ? { color: "#00a8ff", borderColor: "#00a8ff" }
                                : icon === "O"
                                  ? { color: "#d30000", borderColor: "#d30000" }
                                  : {}
                            }
                          >
                            {icon}
                          </span>
                          <span className="truncate">
                            <CreatureRichInlineText
                              text={skill.name || "Nova Skill"}
                              tone="light"
                            />
                          </span>
                        </div>
                        <div className="skill-cost">
                          {skill.cost}
                          {sheetResourceLabel}
                        </div>
                      </div>
                      <div
                        style={{
                          marginTop: "5px",
                          marginLeft: "35px",
                        }}
                      >
                        <CreatureRichText
                          text={skill.desc || ""}
                          emptyText="Sem descrição"
                          tone="light"
                          className="!text-[12px] leading-snug"
                        />
                      </div>
                    </div>
                    <MotionAccordion isOpen={isActive && editingSkill !== skill.id}>
                      <div
                        className="skill-details active"
                        style={{
                          display: "flex",
                          background: "#0a0a0a",
                          padding: "12px",
                          gap: "8px",
                          alignItems: "center",
                          borderTop: "none",
                          borderRadius: "0 0 8px 8px",
                        }}
                      >
                        <button
                          data-testid={`skill-use-btn-${skill.id}`}
                          className="min-h-[44px] bg-[#1a1a1a] border border-[#333] hover:bg-[#333] hover:border-gray-500 text-gray-300 hover:text-white uppercase font-bold text-xs tracking-wider rounded-none py-2.5 px-3 transition-colors cursor-pointer touch-manipulation"
                          style={{ flex: 1 }}
                          onClick={() => handleUseSkillAction(skill)}
                        >
                          USAR
                        </button>
                        <button
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent hover:bg-[#1A1A1A] text-gray-400 hover:text-white p-2 rounded-none transition-colors border-none cursor-pointer touch-manipulation"
                          onClick={() => setEditingSkill(skill.id)}
                          title="Editar Skill"
                        >
                          <Edit2 size={18} />
                        </button>
                      </div>
                    </MotionAccordion>

                    <MotionAccordion isOpen={editingSkill === skill.id}>
                      <div
                        className="skill-details active"
                        style={{ display: "block" }}
                      >
                      <div className="space-y-1.5 mb-2">
                        <input
                          type="text"
                          className="input-dark mb-0"
                          placeholder="Nome da Skill (**negrito**, ^^itálico^^, #(Afiliação))"
                          value={skill.name}
                          onChange={(e) =>
                            updateSkill(skill.id, "name", e.target.value)
                          }
                        />
                        <CreatureRichTextQuickBar
                          compact
                          showDivider={false}
                          label="Nome:"
                          onInsertSnippet={(snippet) => {
                            const cur = skill.name || "";
                            const next = cur
                              ? `${cur}${cur.endsWith(" ") ? "" : " "}${snippet}`
                              : snippet;
                            updateSkill(skill.id, "name", next);
                          }}
                        />
                      </div>
                      <input
                        type="number"
                        className="input-dark"
                        placeholder={`Custo ${sheetResourceLabel}`}
                        value={skill.cost}
                        onChange={(e) =>
                          updateSkill(skill.id, "cost", e.target.value)
                        }
                      />
                      <div className="space-y-1.5 mb-2">
                        <CreatureRichTextQuickBar
                          compact
                          label="Desc:"
                          onInsertSnippet={(snippet) => {
                            const cur = skill.desc || "";
                            const next = cur
                              ? `${cur}${cur.endsWith(" ") || snippet.startsWith("\n") ? "" : " "}${snippet}`
                              : snippet.trimStart();
                            updateSkill(skill.id, "desc", next);
                          }}
                        />
                        <textarea
                          className="input-dark mb-0"
                          placeholder="Descrição (**negrito**, ^^itálico^^, #(Afiliação))"
                          rows={2}
                          value={skill.desc}
                          onChange={(e) =>
                            updateSkill(skill.id, "desc", e.target.value)
                          }
                        />
                      </div>

                      <label className="flex items-center gap-2 text-[10px] text-gray-500 mb-2 cursor-pointer mt-2">
                        <input
                          type="checkbox"
                          checked={skill.needsTest || false}
                          onChange={(e) =>
                            updateSkill(skill.id, "needsTest", e.target.checked)
                          }
                          className="bg-black border-gray-700"
                        />
                        Necessita Teste (Exige Rolar Teste antes de Dano)
                      </label>

                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          marginBottom: "10px",
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Fórmula de Teste
                          </label>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Ex: 1D20+OCU"
                            value={skill.test}
                            onChange={(e) =>
                              updateSkill(skill.id, "test", e.target.value)
                            }
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Fórmula de Dano
                          </label>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Ex: 1D8+FOR"
                            value={skill.damage}
                            onChange={(e) =>
                              updateSkill(skill.id, "damage", e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Salvar Teste Em Var: (Opcional)
                          </label>
                          <select
                            className="input-dark"
                            value={skill.testVar || ""}
                            onChange={(e) =>
                              updateSkill(skill.id, "testVar", e.target.value)
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Salvar Dano Em Var: (Opcional)
                          </label>
                          <select
                            className="input-dark"
                            value={skill.damageVar || ""}
                            onChange={(e) =>
                              updateSkill(skill.id, "damageVar", e.target.value)
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          marginBottom: "10px",
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Após Teste Setar Var:
                          </label>
                          <select
                            className="input-dark mb-1"
                            value={skill.testPostVar || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "testPostVar",
                                e.target.value,
                              )
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Fórmula (Ex: AD-AD)"
                            value={skill.testPostFormula || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "testPostFormula",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Após Dano Setar Var:
                          </label>
                          <select
                            className="input-dark mb-1"
                            value={skill.damagePostVar || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "damagePostVar",
                                e.target.value,
                              )
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Fórmula (Ex: AD-AD)"
                            value={skill.damagePostFormula || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "damagePostFormula",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="action-btns">
                        <button
                          className="btn-action test"
                          onClick={() => useSkill(skill, "test")}
                        >
                          TESTE
                        </button>
                        <button
                          className="btn-action damage"
                          onClick={() => useSkill(skill, "damage")}
                        >
                          DANO
                        </button>
                      </div>
                      <div
                        className="action-btns"
                        style={{ marginTop: "10px" }}
                      >
                        <button
                          className="btn-action"
                          style={{ background: "#500" }}
                          onClick={() => removeSkill(skill.id)}
                        >
                          EXCLUIR
                        </button>
                        <button
                          className="btn-action"
                          style={{ background: "#1A1A1A" }}
                          onClick={() => setEditingSkill(null)}
                        >
                          FECHAR
                        </button>
                      </div>
                      </div>
                    </MotionAccordion>
                  </div>
                );
              })}
            </div>
            {state.skills.length < 8 && (
              <button className="btn-add" onClick={addSkill}>
                + ADICIONAR SKILL
              </button>
            )}

            <div className="paper-bar tributo-bar" onClick={toggleTributo}>
              <div className="tributo-header">
                {state.tributo.name || "Nome do Tributo"}
              </div>
              <div style={{ fontSize: "14px", fontWeight: "bold" }}>
                {state.tributo.desc}
              </div>
            </div>

            <MotionAccordion isOpen={activeTributo}>
              <div
                className="skill-details active"
                style={{ display: "block", background: "#1a1a1a", padding: "15px" }}
              >
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Nome do Tributo
              </label>
              <input
                type="text"
                className="input-dark"
                value={state.tributo.name}
                onChange={(e) => updateTributo("name", e.target.value)}
              />
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Descrição
              </label>
              <textarea
                className="input-dark"
                rows={2}
                value={state.tributo.desc}
                onChange={(e) => updateTributo("desc", e.target.value)}
              />
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Efeito Passivo
              </label>
              <textarea
                className="input-dark"
                rows={2}
                value={state.tributo.passivo}
                onChange={(e) => updateTributo("passivo", e.target.value)}
              />
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Efeito Ativo
              </label>
              <textarea
                className="input-dark"
                rows={2}
                value={state.tributo.ativo}
                onChange={(e) => updateTributo("ativo", e.target.value)}
              />
              </div>
            </MotionAccordion>
          </div>
          )}

          {activeMask && activeMaskSkills.length > 0 && (
            <div
              className="section"
              data-testid="mask-skills-section"
              style={{ borderColor: "rgba(143, 23, 28, 0.55)" }}
            >
              <div className="section-title flex-wrap">
                <span className="inline-flex items-center gap-2">
                  <MaskTabIcon size={15} className="text-[#c81e24]" />
                  <span>Skills da Máscara · {activeMask.name}</span>
                </span>
                <span className="ml-auto font-mono text-[10px] uppercase tracking-wider text-[#ff9aa0]">
                  Custo em SM
                </span>
              </div>
              <div className="skill-list">
                {activeMaskSkills.map((skill, index) => {
                  const icon = icons[index % icons.length];
                  const isActive = activeSkill === skill.numericId;
                  return (
                    <div
                      key={skill.numericId}
                      data-testid={`mask-skill-item-${skill.numericId}`}
                    >
                      <div
                        className="paper-bar"
                        style={{ borderLeft: "4px solid #8f171c" }}
                        onClick={() => toggleSkill(skill.numericId)}
                      >
                        <div className="skill-header">
                          <div className="skill-name-area">
                            <span
                              className="skill-icon"
                              style={{
                                color: "#991016",
                                borderColor: "#991016",
                              }}
                            >
                              {icon}
                            </span>
                            <span className="truncate">
                              <CreatureRichInlineText
                                text={skill.name || "Skill da Máscara"}
                                tone="light"
                              />
                            </span>
                          </div>
                          <div className="skill-cost">{skill.cost}SM</div>
                        </div>
                        <div
                          style={{
                            marginTop: "5px",
                            marginLeft: "35px",
                          }}
                        >
                          <CreatureRichText
                            text={skill.desc || ""}
                            emptyText="Sem descrição"
                            tone="light"
                            className="!text-[12px] leading-snug"
                          />
                        </div>
                      </div>
                      <MotionAccordion isOpen={isActive}>
                        <div
                          className="skill-details active"
                          style={{
                            display: "flex",
                            background: "#0a0a0a",
                            padding: "12px",
                            gap: "8px",
                            alignItems: "center",
                            borderTop: "none",
                            borderRadius: "0",
                          }}
                        >
                          <button
                            type="button"
                            data-testid={`mask-skill-use-btn-${skill.numericId}`}
                            className="min-h-[44px] bg-[#2a0a0d] border border-[#8f171c]/70 hover:bg-[#420f14] hover:border-[#c81e24] text-[#ffd6d9] hover:text-white uppercase font-bold text-xs tracking-wider rounded-none py-2.5 px-3 transition-colors cursor-pointer touch-manipulation"
                            style={{ flex: 1 }}
                            onClick={() =>
                              handleUseSkillAction(skill, {
                                forceSmResource: true,
                              })
                            }
                          >
                            USAR (-{skill.cost} SM)
                          </button>
                        </div>
                      </MotionAccordion>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <RitualsSection
            rituals={state.rituals}
            capacity={getRitualCapacityState(
              state.rituals,
              state.variables,
              state.profile,
            )}
            resourceLabel={sheetResourceLabel}
            activeRitualId={activeRitual}
            editingRitualId={editingRitual}
            onToggleRitual={toggleRitual}
            onAddRitual={addRitual}
            onUpdateRitual={updateRitual}
            onRemoveRitual={removeRitual}
            onStartEdit={(id) => {
              setActiveRitual(id);
              setEditingRitual(id);
            }}
            onCloseEdit={() => setEditingRitual(null)}
            onOpenUseModal={handleUseRitualAction}
            onQuickTest={(ritual) => castRitualTest(ritual)}
            onQuickDamage={(ritual) => castRitualDamage(ritual, false)}
            maskRituals={activeMaskRituals}
            activeMaskName={activeMask?.name || null}
            onOpenMaskRitualUse={(ritual) => handleUseRitualAction(ritual.id)}
          />

          <PdiSection
            pdis={state.pdis}
            canEdit={isMestreAuth}
            onToggle={handleToggleActiveSheetPdi}
            onAdd={
              isMestreAuth
                ? () => {
                    setEditingPdiItem(null);
                    setIsPdiModalOpen(true);
                  }
                : undefined
            }
            onEdit={
              isMestreAuth
                ? (pdi) => {
                    setEditingPdiItem(pdi);
                    setIsPdiModalOpen(true);
                  }
                : undefined
            }
            onDelete={isMestreAuth ? handleDeleteActiveSheetPdi : undefined}
          />
          </div> {/* End Left Column */}

          {/* Right Column: Rolling Terminal (when enabled / default on extra sheets), Inventory, System/Menu */}
          <div className="w-full lg:w-[360px] xl:w-[420px] flex flex-col gap-3.5 sm:gap-4 lg:gap-6 shrink-0">

          {(activeFichaId !== "main" ? state.diceInSheet !== false : diceInNormalSheet) && (
            <div className="section">
              <RollingTerminal
                diceInput={diceInput}
                setDiceInput={setDiceInput}
                onRoll={processManualRoll}
                history={state.history}
                historyRef={historyRef}
                isShaking={isShaking}
                title="Terminal de Rolagem"
                isRlMode={false}
              />
            </div>
          )}

          <SurvivalInventorySection
            survivalInventory={state.survivalInventory}
            isMaster={isMestreAuth}
            masterCatalogItems={survivalChestSync.catalogItems}
            pendingChestsCount={survivalChestSync.pendingChests.length}
            onOpenPendingChest={handleOpenPendingChest}
            onChangeInventory={handleChangeSurvivalInventory}
            onConsumeEffect={handleConsumeSurvivalItem}
            onRollFormula={executeRoll}
          />

          <div className="section">
            <div className="section-title">Sistema Carnamal</div>
            <div className="menu-grid">
              <button className="btn-menu" onClick={exportData}>
                Exportar JSON
              </button>
              <button className="btn-menu" onClick={importData}>
                Importar JSON
              </button>
              <button
                className="btn-menu"
                onClick={clearHistory}
                style={{ color: "#ffaa00" }}
              >
                {confirmClear ? "CONFIRME" : "Limpar Histórico"}
              </button>
              <button
                className="btn-menu"
                onClick={resetData}
                style={{ color: "var(--blood-red)" }}
              >
                {confirmReset ? "CONFIRME O RESET" : "Resetar Ficha"}
              </button>
              {activeFichaId === "main" && isOcultistaSheetName(state.name) && (
                <button
                  type="button"
                  onClick={() => handleManualSyncOcultista(false)}
                  className="btn-menu col-span-2 flex items-center justify-center gap-2"
                  style={{
                    color: ocultistaManualSync ? "#34d399" : "#fbbf24",
                    borderColor: ocultistaManualSync
                      ? "rgba(52, 211, 153, 0.4)"
                      : "rgba(251, 191, 36, 0.35)",
                  }}
                >
                  <RefreshCw size={14} />
                  <span>
                    {ocultistaManualSync
                      ? "Ocultista Sincronizado (Reenviar)"
                      : "Sincronizar Ficha Ocultista"}
                  </span>
                </button>
              )}
            </div>
            {activeFichaId === "main" &&
              isOcultistaSheetName(state.name) &&
              manualSyncFeedback && (
                <div
                  className={`mt-2 px-3 py-2 text-xs font-mono border ${
                    manualSyncFeedback.type === "error"
                      ? "bg-red-950/40 border-red-700/50 text-red-300"
                      : manualSyncFeedback.type === "success"
                        ? "bg-emerald-950/35 border-emerald-600/40 text-emerald-300"
                        : "bg-[#14141c] border-[#2c2c38] text-[#c4c5d0]"
                  }`}
                >
                  {manualSyncFeedback.text}
                </div>
              )}
          </div>
          </div> {/* End Right Column */}
          </div>

          <SheetMasksSection
            masks={availableSheetMasks}
            activeMaskId={activeMask?.id || null}
            isTransitioning={maskFadePhase !== "idle"}
            isMaster={isMestreAuth}
            onToggleMask={handleToggleSheetMask}
          />
        </div>
      )}

      {currentPage === "oraculo" && (
        <div className={`pb-32 lg:pb-16 max-w-6xl mx-auto w-full px-3 sm:px-4 lg:px-6 ${showPlayerSceneOverlay ? "pt-2.5 lg:pt-3" : "pt-14 lg:pt-6"} space-y-4`}>
          {/* Seletor / Indicador da Ficha Ativa para Dados e Fórmulas */}
          <div className="border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 font-mono bg-[#0e0e13]/95 border-[#22222c]">
              {(() => {
                const isUsingExtraSheet = effectiveActiveFichaId !== "main";
                return (
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-[10px] uppercase tracking-wider px-2 py-0.5 border shrink-0 ${
                        isUsingExtraSheet
                          ? "bg-blue-950/40 text-blue-300 border-blue-500/40"
                          : "bg-[#1a090c] text-[#ff9aa0] border-[var(--op-red)]/40"
                      }`}
                    >
                      {isUsingExtraSheet ? "Ficha Extra" : "Ficha Normal"}
                    </span>
                    <span className="text-xs sm:text-sm font-bold text-white truncate">
                      {state.name || "Sem Nome"}
                    </span>
                  </div>
                );
              })()}

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
              {(() => {
                const isUsingExtraSheet = effectiveActiveFichaId !== "main";
                const isDiceInSheetActive = isUsingExtraSheet
                  ? state.diceInSheet !== false
                  : diceInNormalSheet;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isUsingExtraSheet) {
                        setDiceInNormalSheet((prev) => !prev);
                      } else {
                        setState((prev: any) => ({
                          ...prev,
                          diceInSheet: prev.diceInSheet === false,
                        }));
                      }
                    }}
                    aria-pressed={isDiceInSheetActive}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-mono uppercase tracking-wider border rounded-none flex items-center gap-2 cursor-pointer transition-all touch-manipulation shrink-0 ${
                      isDiceInSheetActive
                        ? "bg-[#2a0b0f] border-[var(--op-red-bright)] text-white shadow-[0_0_12px_rgba(181,42,48,0.35)]"
                        : "bg-[#121218] border-[#2c2c38] text-[#9e9fae] hover:text-white hover:border-[#3c3c4c]"
                    }`}
                    title="Mostrar ou ocultar o Terminal de Rolagem na aba da ficha"
                  >
                    <span
                      className={`w-2 h-2 rounded-none shrink-0 ${
                        isDiceInSheetActive
                          ? "bg-[#ff4d57] shadow-[0_0_6px_#ff4d57]"
                          : "bg-[#4a4a58]"
                      }`}
                    />
                    <span>Dados em Ficha</span>
                  </button>
                );
              })()}

              {canSelectExtraSheetForRoll(isMestreAuth, extraFichas.length) && (
                <div className="flex items-center gap-2 flex-1 sm:flex-initial">
                  <label
                    htmlFor="dice-active-sheet-select"
                    className="text-[11px] text-[#8e90a0] uppercase tracking-wider shrink-0"
                  >
                    Ficha:
                  </label>
                  <select
                    id="dice-active-sheet-select"
                    value={effectiveActiveFichaId}
                    onChange={(e) => {
                      if (isMestreAuth) {
                        setActiveFichaId(e.target.value);
                      }
                    }}
                    className="flex-1 sm:flex-initial min-h-[38px] px-2.5 py-1 text-xs font-mono text-white border rounded-none outline-none cursor-pointer bg-[#121218] border-[#2c2c38] focus:border-[var(--op-red)]"
                  >
                    <option value="main">
                      Normal: {mainState.name || "Sem Nome"}
                    </option>
                    {extraFichas.map((ef) => (
                      <option key={ef.id} value={ef.id}>
                        Extra: {ef.name || "Ficha Extra"}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <div className="lg:col-span-6 w-full">
              <QuickDiceSection
                quickDiceQty={quickDiceQty}
                setQuickDiceQty={setQuickDiceQty}
                onRoll={executeRoll}
                lastRoll={lastRollResult}
                isRlMode={false}
              />
            </div>
            <div className="lg:col-span-6 w-full flex flex-col gap-4">
              <RollingTerminal
                diceInput={diceInput}
                setDiceInput={setDiceInput}
                onRoll={processManualRoll}
                history={state.history}
                historyRef={historyRef}
                isShaking={isShaking}
                title="Terminal de Rolagem"
                isRlMode={false}
              />
              <FormulaShortcutsSection
                formulas={state.customFormulas || []}
                onUpdateFormulas={(next) =>
                  setState((prev: any) => ({ ...prev, customFormulas: next }))
                }
                onExecuteFormula={executeCustomFormulaRoll}
                sheetName={state.name || "Sem Nome"}
                isExtraSheet={effectiveActiveFichaId !== "main"}
                isRlMode={false}
              />
            </div>
          </div>
        </div>
      )}

      {currentPage === "grid" && (
        <LazyModuleBoundary isRlMode={isRlMode} label="Carregando Grid Tático...">
          <TabletopGrid
            supabase={supabase}
            globalChannelRef={globalChannelRef}
            userUid={userUid}
            players={players}
            isMestreAuth={isMestreAuth}
            globalGridState={globalGridState}
            setGlobalGridState={setGlobalGridState}
          />
        </LazyModuleBoundary>
      )}

      {currentPage === "conexao" && (
        <>
          <div className="p-4 pt-14 lg:pt-8 flex-1 text-center flex flex-col items-center justify-center max-w-xl w-full mx-auto pb-20">
            <div className="w-full bg-[#0c0c10] border border-[#1f1f28] p-6 sm:p-8 flex flex-col items-center">
              {isOcultistaSheetName(mainState.name) ? (
                <>
                  <div
                    className={`w-3 h-3 rounded-full mb-4 ${
                      ocultistaManualSync && isOnline
                        ? "bg-emerald-400 shadow-[0_0_12px_#34d399]"
                        : "bg-amber-400 shadow-[0_0_12px_#fbbf24]"
                    }`}
                  />
                  <h2 className="text-xl font-bold text-white font-mono uppercase tracking-widest mb-2">
                    {ocultistaManualSync && isOnline
                      ? "Ocultista Conectado (Manual)"
                      : "Sincronização Manual (Ocultista)"}
                  </h2>
                  <p className="text-gray-400 text-xs font-mono mb-5 leading-relaxed">
                    Fichas com o nome &quot;Ocultista&quot; não sincronizam automaticamente.
                    Solicite o envio pontual ou ative manualmente a sincronização abaixo.
                  </p>

                  <div className="w-full flex flex-col gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleManualSyncOcultista(false)}
                      className="w-full min-h-[48px] py-3 px-5 text-sm font-mono font-bold uppercase tracking-wider rounded-none transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation border bg-[#1a0505] border-blood-red hover:bg-[#300505] text-white shadow-[0_0_15px_rgba(211,0,0,0.25)] flex items-center justify-center gap-2"
                    >
                      <RefreshCw size={16} />
                      <span>Sincronizar Ficha Agora</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (!ocultistaManualSync) {
                          handleManualSyncOcultista(true);
                        } else {
                          setOcultistaManualSync(false);
                          setManualSyncFeedback({
                            type: "success",
                            text: "Sincronização automática da ficha Ocultista desativada.",
                          });
                        }
                      }}
                      className={`w-full min-h-[44px] py-2.5 px-5 text-xs font-mono font-bold uppercase tracking-wider rounded-none transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation border ${
                        ocultistaManualSync
                          ? "bg-emerald-950/60 border-emerald-500/60 hover:bg-emerald-900/60 text-emerald-200"
                          : "bg-[#12121a] border-[#2c2c38] hover:border-amber-500/50 text-amber-200"
                      }`}
                    >
                      {ocultistaManualSync
                        ? "Desativar Sincronização Contínua"
                        : "Ativar Sincronização Contínua (Manual)"}
                    </button>

                    {isOnline && (
                      <button
                        type="button"
                        onClick={() => {
                          setOcultistaManualSync(false);
                          setIsOnline(false);
                          setManualSyncFeedback(null);
                          if (userUid) {
                            supabase
                              .from("players")
                              .delete()
                              .eq("id", userUid)
                              .then(null, (err: any) =>
                                console.warn(
                                  "Erro de rede ao desconectar do Supabase:",
                                  err.message,
                                ),
                              );
                          }
                        }}
                        className="w-full min-h-[40px] py-2 px-4 text-xs font-mono uppercase tracking-wider rounded-none border border-[#242430] bg-[#101016] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white cursor-pointer"
                      >
                        Desconectar da Sessão
                      </button>
                    )}
                  </div>

                  {manualSyncFeedback && (
                    <div
                      className={`mt-4 w-full px-3 py-2.5 text-xs font-mono border text-left ${
                        manualSyncFeedback.type === "error"
                          ? "bg-red-950/40 border-red-700/50 text-red-300"
                          : manualSyncFeedback.type === "success"
                            ? "bg-emerald-950/35 border-emerald-600/40 text-emerald-300"
                            : "bg-[#14141c] border-[#2c2c38] text-[#c4c5d0]"
                      }`}
                    >
                      {manualSyncFeedback.text}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div
                    className={`w-3 h-3 rounded-full mb-4 ${
                      isOnline
                        ? "bg-emerald-400 shadow-[0_0_12px_#34d399]"
                        : "bg-blood-red shadow-[0_0_12px_#d30000]"
                    }`}
                  />
                  <h2 className="text-xl font-bold text-white font-mono uppercase tracking-widest mb-2">
                    {isOnline ? "Sessão Conectada" : "Sessão Offline"}
                  </h2>
                  <p className="text-gray-400 text-xs font-mono mb-6">
                    {isOnline
                      ? "Sua ficha está sincronizada em tempo real com a mesa."
                      : "Conecte para sincronizar sua ficha em tempo real com o Mestre."}
                  </p>
                  <button
                    onClick={() => {
                      if (!isOnline) {
                        setIsOnline(true);
                        if (userUid) {
                          supabase
                            .from("players")
                            .upsert({
                              id: userUid,
                              data: state,
                              updated_at: new Date().toISOString(),
                            })
                            .then(({ error }) => {
                              if (error)
                                console.warn(
                                  "Error syncing to Supabase (manual):",
                                  error.message,
                                );
                            });
                        }
                      } else {
                        setIsOnline(false);
                        if (userUid) {
                          supabase
                            .from("players")
                            .delete()
                            .eq("id", userUid)
                            .then(null, (err: any) =>
                              console.warn(
                                "Erro de rede ao desconectar do Supabase:",
                                err.message,
                              ),
                            );
                        }
                      }
                    }}
                    className={`w-full min-h-[48px] py-3 px-6 text-sm font-mono font-bold uppercase tracking-wider rounded-none transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation border ${
                      isOnline
                        ? "bg-emerald-950/60 border-emerald-500/60 hover:bg-emerald-900/60 text-emerald-200"
                        : "bg-[#1a0505] border-blood-red hover:bg-[#300505] text-white shadow-[0_0_15px_rgba(211,0,0,0.25)]"
                    }`}
                  >
                    {isOnline ? "Desconectar" : "Conectar à Sessão"}
                  </button>
                </>
              )}
            </div>

            <Suspense fallback={null}>
              <SupabaseDiagnosticPanel />
            </Suspense>
          </div>
        </>
      )}

      {currentPage === "configuracoes" && (
        <PlayerSettingsView
          settings={playerSettings}
          onUpdateSettings={updatePlayerSettings}
          onResetSettings={resetPlayerSettings}
          wakeLock={wakeLock}
          currentOstVolume={playbackState?.volume ?? 1}
          isOstPlaying={Boolean(playbackState?.is_playing)}
          isRlMode={isRlMode}
          onTestSound={() => {
            unlockDiceAudioContext();
            playDiceRollSound({
              ostAudioAccepted: true,
              critical: "normal",
              enabled: true,
            });
          }}
          onTestNotification={() =>
            setRollToast({
              id: Date.now(),
              formula: "Teste de Notificação",
              result: "OK",
              details: `Duração configurada: ${playerSettings.notificationDurationSec}s`,
              critical: "normal",
              kind: "roll",
            })
          }
        />
      )}

      {currentPage === "chat" && (
        <div className="w-full h-[100dvh] max-h-[100dvh] overflow-hidden flex flex-col items-center pt-14 lg:pt-6 px-2 sm:px-4 lg:px-6 pb-3 sm:pb-4">
          <div className="w-full max-w-5xl flex-1 min-h-0 flex flex-col">
            <LazyModuleBoundary isRlMode={isRlMode} label="Carregando Chat...">
              <ChatContainer
                currentUser={chatCurrentUser}
                onlineCount={players.length + 1}
                isOnline={isOnline}
                onBackToFicha={handleBackToFicha}
              />
            </LazyModuleBoundary>
          </div>
        </div>
      )}

      {currentPage === "handouts" && (
        <div className={`${showPlayerSceneOverlay ? "pt-2.5 lg:pt-3" : "pt-14 lg:pt-6"} pb-28`}>
          <LazyModuleBoundary isRlMode={isRlMode} label="Carregando Handouts...">
            <HandoutsView
              handouts={handoutsSync.handouts}
              folders={handoutsSync.folders}
              unreadIds={handoutsSync.unreadIds}
              syncStatus={handoutsSync.syncStatus}
              isMestre={isMestreAuth}
              players={players}
              onMarkAsRead={handoutsSync.markAsRead}
              onSaveHandout={handoutsSync.saveHandout}
              onDeleteHandout={handoutsSync.deleteHandout}
              onUpdateVisibility={handoutsSync.updateHandoutVisibility}
              onToggleSecret={handoutsSync.toggleHandoutSecret}
              onCreateFolder={handoutsSync.createFolder}
              onDeleteFolder={handoutsSync.deleteFolder}
            />
          </LazyModuleBoundary>
        </div>
      )}

      {currentPage === "base" &&
        (baseAccessSync.isCurrentPlayerUnlocked || isMestreAuth) && (
          <BaseView
            isInBase={
              baseAccessSync.isCurrentPlayerInBase ||
              Boolean(mainState?.isInBase)
            }
            isPlayerTempRegulated={isPlayerTempRegulated}
            isMestreAuth={isMestreAuth}
            baseState={effectiveBaseState}
            inventoryResources={inventoryBaseResources}
            inventoryItems={state?.survivalInventory?.items || []}
            isSaving={baseStateSync.isSaving}
            isLeavingBase={baseAccessSync.isSubmitting}
            syncError={baseStateSync.syncError}
            onDepositResources={handleDepositToBase}
            onMasterAdjustResources={handleMasterAdjustBaseResources}
            onUnlockNode={handleUnlockBaseNode}
            onToggleFireplace={handleToggleFireplace}
            onCollectWater={handleCollectWaterFromBase}
            onStoreFoodInFridge={handleStoreFoodInFridge}
            onWithdrawFoodFromFridge={handleWithdrawFoodFromFridge}
            onLeaveBase={handleLeaveBase}
          />
        )}

      {currentPage === "mestre" && isMestreAuth && (
        <div className="min-h-[100dvh] pb-24 font-sans">
          <LazyModuleBoundary isRlMode={isRlMode} label="Carregando Painel do Mestre...">
            <MasterHeaderBar
              activeTab={mestreTab}
              setActiveTab={setMestreTab}
              playersCount={players.length}
              handoutsCount={handoutsSync.handouts.length}
              libraryCount={masterLibrarySync.items.length}
              masksCount={masksSync.masks.length}
              isOstPlaying={Boolean(playbackState?.is_playing)}
              hasActiveScene={Boolean(sceneDirectorSync.masterState.activeSceneId)}
              hasActiveUtility={
                sessionUtilitiesSync.isPauseActiveForSession ||
                Boolean(
                  sessionUtilitiesSync.activePoll &&
                    !sessionUtilitiesSync.isPollClosedNow,
                )
              }
              onRollInitiative={handleRollAllInitiatives}
              onOpenMenu={handleOpenSidebar}
              onReturnToMainSheet={() => {
                setActiveFichaId("main");
                setCurrentPage("ficha");
              }}
              viewMode={mestreViewMode}
              setViewMode={setMestreViewMode}
              onClearChatHistory={handleClearChatHistory}
              currentGlobalMode={gameModeConfig.globalMode}
              onOpenModeModal={handleOpenModeModal}
              onLogoutMaster={handleLogoutMaster}
              customization={tabletopThemeSync.customization}
              dayCount={dayCycleSync.state.day}
              dayPeriod={dayCycleSync.period}
              dayFormattedTime={dayCycleSync.formattedTime}
              dayMinuteOfDay={dayCycleSync.state.minuteOfDay}
            />

            {sessionUtilitiesSync.isPauseActiveForSession && (
              <div
                data-testid="master-active-pause-banner"
                className="w-full bg-[#1a090c] border-b border-[#8f171c]/70 px-3 sm:px-5 py-2 font-mono text-xs flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0 text-[#ffd5d7]">
                  <span className="px-1.5 py-0.5 bg-[#8f171c] text-white text-[10px] font-bold uppercase tracking-widest shrink-0">
                    Pause Ativo
                  </span>
                  <span className="truncate">
                    {sessionUtilitiesSync.pauseState?.message}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {mestreTab !== "utilities" && (
                    <button
                      type="button"
                      onClick={() => setMestreTab("utilities")}
                      className="min-h-[34px] px-2.5 bg-[#121218] hover:bg-[#1e1e28] border border-[#323240] text-zinc-200 text-[10px] font-bold uppercase tracking-wider cursor-pointer touch-manipulation"
                    >
                      Gerenciar
                    </button>
                  )}
                  {sessionUtilitiesSync.isCurrentMasterPauseOwner && (
                    <button
                      type="button"
                      disabled={sessionUtilitiesSync.isSavingPause}
                      onClick={() => {
                        void sessionUtilitiesSync.endPause();
                      }}
                      className="min-h-[34px] px-3 bg-[#8f171c] hover:bg-[#b52a30] border border-[#ff8085]/40 text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer touch-manipulation disabled:opacity-50"
                    >
                      Encerrar Pause
                    </button>
                  )}
                </div>
              </div>
            )}

            <MotionTabSwitch viewKey={mestreTab} className="w-full">
            {mestreTab === "fichas" && (
              <div>
                <MasterPlayersView
                  players={players}
                  extraFichas={extraFichas}
                  initiatives={initiatives}
                  viewMode={mestreViewMode}
                  isMaster={isMestreAuth}
                  onClearChatHistory={handleClearChatHistory}
                  onRollInitiative={handleRollAllInitiatives}
                  initiativeFilterRef={initiativeFilterRef}
                  playerModes={gameModeConfig.playerModes || {}}
                  currentGlobalMode={gameModeConfig.globalMode}
                  onTogglePlayerMode={handleTogglePlayerMode}
                  onKickPlayer={(player) => setPlayerToKick(player)}
                  onOpenInteractiveSheet={(sheetId) => {
                    setActiveFichaId(sheetId);
                    setCurrentPage("ficha_extra");
                  }}
                  onUpdateStat={(player, stat, val, isExtraSheet, rawExtraSheetId) => {
                    if (stat === "hp") {
                      editPlayerStatExact(player, stat, val, isExtraSheet, rawExtraSheetId);
                      return;
                    }
                    if (isExtraSheet && rawExtraSheetId) {
                      setExtraFichas((prev) =>
                        prev.map((f) =>
                          f.id === rawExtraSheetId
                            ? { ...f, [stat]: { ...f[stat], current: val }, last_local_edit: Date.now() }
                            : f
                        )
                      );
                    } else {
                      setPlayers((current) =>
                        current.map((pl) =>
                          pl.id === player.id ? { ...pl, [stat]: { ...pl[stat], current: val } } : pl
                        )
                      );
                    }
                    editPlayerStatExact(player, stat, val, isExtraSheet, rawExtraSheetId);
                  }}
                  onUpdateStatusEffects={updatePlayerStatusEffects}
                  onUpdatePdis={isMestreAuth ? updatePlayerPdis : undefined}
                  onUpdateEp={isMestreAuth ? updatePlayerEp : undefined}
                  onUpdateLv={isMestreAuth ? updatePlayerLv : undefined}
                  onAdvanceUltimoSuspiroTurn={
                    isMestreAuth ? handleMasterAdvanceUltimoSuspiroTurn : undefined
                  }
                  onFinalizeUltimoSuspiroDeath={
                    isMestreAuth ? handleMasterFinalizeUltimoSuspiroDeath : undefined
                  }
                  onRevivePlayer={isMestreAuth ? handleMasterRevivePlayer : undefined}
                  onNotifyTurn={isMestreAuth ? handleNotifyCombatTurn : undefined}
                />
              </div>
            )}

            {mestreTab === "direcao" && (
              <div>
                <MasterSceneDirectorView
                  masterState={sceneDirectorSync.masterState}
                  syncStatus={sceneDirectorSync.syncStatus}
                  syncError={sceneDirectorSync.syncError}
                  tracks={ostTracks}
                  soundBoardEffects={soundBoardEffects}
                  handouts={handoutsSync.handouts}
                  savedCustomPresets={tabletopThemeSync.savedPresets}
                  currentOstUrl={playbackState?.track_url || null}
                  runningTimelineSceneId={runningTimelineSceneId}
                  onStopTimeline={cancelActiveTimeline}
                  onSaveScene={sceneDirectorSync.saveScene}
                  onSaveSceneNodes={sceneDirectorSync.saveSceneNodes}
                  onDuplicateScene={sceneDirectorSync.duplicateScene}
                  onDeleteScene={sceneDirectorSync.deleteScene}
                  onActivateScene={handleActivateDirectorScene}
                  onDeactivateScene={handleDeactivateDirectorScene}
                  onToggleSceneVisibility={sceneDirectorSync.toggleSceneVisibility}
                  onSaveClock={sceneDirectorSync.saveClock}
                  onStepClock={sceneDirectorSync.stepClock}
                  onSetClockFilled={sceneDirectorSync.setClockSegmentsFilled}
                  onResetClock={sceneDirectorSync.clearClockProgress}
                  onToggleClockVisibility={sceneDirectorSync.toggleClockVisibility}
                  onDeleteClock={sceneDirectorSync.deleteClock}
                  roomId={currentRoomId}
                  isRlMode={isRlMode}
                />
              </div>
            )}

            {mestreTab === "ost" && (
              <div className="pt-3">
                <MasterOstPanel musicSync={musicSync} />
              </div>
            )}

            {mestreTab === "handouts" && (
              <div className="pt-4">
                <HandoutsView
                  handouts={handoutsSync.handouts}
                  folders={handoutsSync.folders}
                  unreadIds={handoutsSync.unreadIds}
                  syncStatus={handoutsSync.syncStatus}
                  isMestre={true}
                  players={players}
                  onMarkAsRead={handoutsSync.markAsRead}
                  onSaveHandout={handoutsSync.saveHandout}
                  onDeleteHandout={handoutsSync.deleteHandout}
                  onUpdateVisibility={handoutsSync.updateHandoutVisibility}
                  onToggleSecret={handoutsSync.toggleHandoutSecret}
                  onCreateFolder={handoutsSync.createFolder}
                  onDeleteFolder={handoutsSync.deleteFolder}
                />
              </div>
            )}

            {mestreTab === "biblioteca" && (
              <div className="pt-2">
                <MasterLibraryView
                  masterId={userUid}
                  folders={masterLibrarySync.folders}
                  items={masterLibrarySync.items}
                  customAffiliations={masterLibrarySync.customAffiliations}
                  syncStatus={masterLibrarySync.syncStatus}
                  syncError={masterLibrarySync.syncError}
                  players={players}
                  localPlayerRituals={state.rituals}
                  localPlayerName={state.name}
                  extraFichas={extraFichas}
                  defaultState={defaultState}
                  currentGlobalMode={gameModeConfig.globalMode || "demologia"}
                  isSendingDataPush={masterDataPushSync.isSending}
                  onCreateFolder={masterLibrarySync.createFolder}
                  onRenameFolder={masterLibrarySync.renameFolder}
                  onDeleteFolder={masterLibrarySync.deleteFolder}
                  onSaveItem={masterLibrarySync.saveItem}
                  onDeleteItem={masterLibrarySync.deleteItem}
                  onMoveItemToFolder={masterLibrarySync.moveItemToFolder}
                  onSaveCustomAffiliation={masterLibrarySync.saveCustomAffiliation}
                  onDeleteCustomAffiliation={masterLibrarySync.deleteCustomAffiliation}
                  onSendDataToPlayers={masterDataPushSync.sendDataToPlayers}
                  onInvokeCreatureSheets={handleInvokeCreatureSheets}
                  onOpenInitiativesTab={() => setMestreTab("fichas")}
                  survivalCatalogItems={survivalChestSync.catalogItems}
                  isSavingSurvivalCatalog={survivalChestSync.isSavingCatalog}
                  isSendingSurvivalChest={survivalChestSync.isSendingChest}
                  onSaveSurvivalCatalogItem={survivalChestSync.saveCatalogItem}
                  onDeleteSurvivalCatalogItem={survivalChestSync.deleteCatalogItem}
                  onResetSurvivalCatalog={survivalChestSync.resetCatalogToDefaults}
                  onSendSurvivalChest={survivalChestSync.sendChestToPlayers}
                  tabletopBranding={effectiveTabletopBranding}
                />
              </div>
            )}

            {mestreTab === "criacoes" && (
              <div className="pt-2">
                <MasterCreationsView
                  masterId={userUid}
                  roomId={currentRoomId}
                />
              </div>
            )}

            {mestreTab === "mascaras" && (
              <div className="pt-2">
                <MasterMasksView
                  masks={masksSync.masks}
                  libraryRefs={masksSync.libraryRefs}
                  libraryItems={masterLibrarySync.items}
                  players={players}
                  syncStatus={masksSync.syncStatus}
                  syncError={masksSync.syncError}
                  onSaveMask={masksSync.saveMask}
                  onDeleteMask={masksSync.deleteMask}
                />
              </div>
            )}

            {mestreTab === "customizacao" && (
              <div>
                <MasterCustomizationView
                  roomId={currentRoomId}
                  activeConfig={tabletopThemeSync.customization}
                  savedPresets={tabletopThemeSync.savedPresets}
                  syncStatus={tabletopThemeSync.syncStatus}
                  syncError={tabletopThemeSync.syncError}
                  isSaving={tabletopThemeSync.isSaving}
                  onSaveCustomization={tabletopThemeSync.saveCustomization}
                  onResetCustomization={tabletopThemeSync.resetCustomization}
                  onSaveCustomPreset={tabletopThemeSync.saveCustomPreset}
                  onDeleteCustomPreset={tabletopThemeSync.deleteCustomPreset}
                />
              </div>
            )}

            {mestreTab === "dias" && (
              <div className="pt-2">
                <MasterDaysView dayCycle={dayCycleSync} />
              </div>
            )}

            {mestreTab === "utilities" && (
              <div className="pt-2">
                <MasterUtilitiesView
                  ocultistaCount={ocultistaCount}
                  onDisconnectDefaultSheets={handleDisconnectDefaultSheets}
                  players={players}
                  minigameResults={minigamesSync.recentResults}
                  isSendingMinigame={minigamesSync.isSending}
                  onSendMinigame={minigamesSync.sendMinigame}
                  onClearMinigameResults={minigamesSync.clearRecentResults}
                  libraryItemsCount={masterLibrarySync.items.length}
                  libraryFoldersCount={masterLibrarySync.folders.length}
                  onOpenLibrary={() => setMestreTab("biblioteca")}
                  sessionUtilities={sessionUtilitiesSync}
                  baseState={effectiveBaseState}
                  baseMembersCount={
                    Object.values(baseAccessSync.state.members).filter(
                      (m) => m.unlocked,
                    ).length
                  }
                  isResettingBase={
                    baseStateSync.isSaving || baseAccessSync.isSubmitting
                  }
                  onResetBase={handleResetBase}
                />
              </div>
            )}
            </MotionTabSwitch>
          </LazyModuleBoundary>
        </div>
      )}

      {currentPage === "caderno" && (
        <div className="min-h-[100dvh] w-full flex flex-col pt-3 sm:pt-5 pb-16">
          <LazyModuleBoundary isRlMode={isRlMode} label="Carregando Caderno de Campo...">
            <CadernoDeCampoView
              onBackToSheet={handleBackToFicha}
              onOpenSidebar={handleOpenSidebar}
              userUid={userUid}
              isOnline={isOnline}
              playerName={state?.name || "Agente"}
              onQuickRoll={(formula, label) => executeRoll(formula, label)}
            />
          </LazyModuleBoundary>
        </div>
      )}
      </MotionTabSwitch>
      </main>
      </div>

      <AnimatePresence>
      {useSkillModalId !== null &&
        (() => {
          const foundMaskSkill = activeMaskSkills.find(
            (s) => s.numericId === useSkillModalId,
          );
          const modalSkill = foundMaskSkill
            ? {
                ...foundMaskSkill,
                id: foundMaskSkill.numericId,
                _forceSmResource: true,
              }
            : state.skills.find((s: any) => s.id === useSkillModalId);
          if (!modalSkill) return null;
          const modalResourceLabel = modalSkill._forceSmResource
            ? "SM"
            : sheetResourceLabel;
          return (
            <MotionModalBackdrop
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setUseSkillModalId(null)}
            >
              <MotionSheetPanel
                data-testid="use-skill-modal"
                className="bg-[#0a0a0e]/95 border-t sm:border border-[#2c2c38] rounded-none w-full max-w-sm flex flex-col p-4 sm:p-5 gap-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
                style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 1rem))" }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sm:hidden flex justify-center -mt-1 pb-1">
                  <div className="w-10 h-1 bg-[#32323e] rounded-none" />
                </div>
                <div className="flex justify-between items-center border-b border-[#1A1A1A] pb-2">
                  <h3 className="font-bold text-blood-red uppercase tracking-widest">
                    <CreatureRichInlineText
                      text={modalSkill.name || "Nova Skill"}
                      tone="inherit"
                    />
                  </h3>
                  <button
                    onClick={() => setUseSkillModalId(null)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:text-white cursor-pointer touch-manipulation"
                    aria-label="Fechar modal da skill"
                  >
                    <X size={20} />
                  </button>
                </div>

                {typeof modalSkill.desc === "string" &&
                  modalSkill.desc.trim() !== "" && (
                    <CreatureRichText
                      text={modalSkill.desc}
                      emptyText=""
                      tone="dark"
                      className="!text-xs text-[#b4b5c2]"
                    />
                  )}

                <div className="h-48 overflow-y-auto bg-[#1A1A1A] p-3 border border-[#1A1A1A] rounded-none text-[13px] text-[#aaa] flex flex-col shadow-[inset_0_0_10px_#000]">
                  {state.history.length > 0 ? (
                    state.history
                      .slice(0, 10)
                      .map((h, i) => (
                        <div
                          key={i}
                          className="log-entry"
                          dangerouslySetInnerHTML={{ __html: sanitizeRollHistoryHtml(h) }}
                        />
                      ))
                  ) : (
                    <span className="opacity-50 italic">
                      Nenhum log de rolagem.
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  {modalSkill.test?.trim() !== "" && (
                    <button
                      data-testid="skill-retest-btn"
                      className="flex-1 min-h-[44px] bg-[#1a1a1a] border border-[#333] hover:bg-[#333] hover:border-gray-500 text-gray-300 hover:text-white uppercase font-bold text-xs tracking-wider rounded-none py-3 transition-colors cursor-pointer touch-manipulation"
                      onClick={() => {
                        useSkill(modalSkill, "test", {
                          forceSmResource: Boolean(modalSkill._forceSmResource),
                        });
                        setSkillModalTested(true);
                      }}
                    >
                      {skillModalTested
                        ? `REPETIR TESTE (-${modalSkill.cost || 0} ${modalResourceLabel})`
                        : `ROLA TESTE (-${modalSkill.cost || 0} ${modalResourceLabel})`}
                    </button>
                  )}
                  {modalSkill.damage?.trim() !== "" && (
                    <button
                      data-testid="skill-roll-damage-btn"
                      disabled={Boolean(modalSkill.needsTest && !skillModalTested)}
                      className="flex-1 min-h-[44px] bg-gradient-to-r from-[#900] to-[var(--blood-red)] text-white hover:brightness-125 disabled:opacity-40 disabled:cursor-not-allowed uppercase font-bold text-xs tracking-wider rounded-none py-3 transition-[filter,opacity] duration-150 border-none cursor-pointer touch-manipulation"
                      onClick={() => {
                        if (modalSkill.needsTest && !skillModalTested) {
                          addToHistory(
                            '<span style="color: #ffaa00;">Realize o teste antes do dano!</span>',
                          );
                          return;
                        }
                        useSkill(modalSkill, "damage", {
                          forceSmResource: Boolean(modalSkill._forceSmResource),
                        });
                      }}
                    >
                      ROLA DANO (0 {modalResourceLabel})
                    </button>
                  )}
                </div>
              </MotionSheetPanel>
            </MotionModalBackdrop>
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {useRitualModalId !== null &&
          (() => {
            const foundMaskRitual = activeMaskRituals.find(
              (r) => r.id === useRitualModalId,
            );
            const modalRitual =
              foundMaskRitual ||
              state.rituals.find((r) => r.id === useRitualModalId);
            if (!modalRitual) return null;
            const isMaskRitual = Boolean(foundMaskRitual);
            return (
              <UseRitualModal
                ritual={modalRitual}
                history={state.history}
                lastOutcome={ritualModalOutcome}
                resourceLabel={isMaskRitual ? "SM" : sheetResourceLabel}
                onCastTest={(r) =>
                  castRitualTest(r, { forceSmResource: isMaskRitual })
                }
                onRollDamage={(r) => castRitualDamage(r, true)}
                onClose={() => {
                  setUseRitualModalId(null);
                  setRitualModalOutcome(null);
                }}
              />
            );
          })()}
      </AnimatePresence>

      <UltimoSuspiroMinigameModal
        isOpen={isUltimoSuspiroModalOpen}
        characterName={state.name || "Personagem"}
        vit={extractVitAttribute(state.variables)}
        maxHp={state.hp.max}
        ultimoSuspiro={state.ultimoSuspiro}
        onAttemptStart={handleUltimoSuspiroAttemptStart}
        onResolve={handleUltimoSuspiroResolve}
        onResolveCoinFlip={handleUltimoSuspiroCoinFlip}
        onClose={() => setIsUltimoSuspiroModalOpen(false)}
      />

      {isMestreAuth && (
        <PdiEditorModal
          isOpen={isPdiModalOpen}
          initialPdi={editingPdiItem}
          targetName={state.name || "Personagem"}
          onClose={() => {
            setIsPdiModalOpen(false);
            setEditingPdiItem(null);
          }}
          onSave={handleSaveActiveSheetPdi}
          onDelete={handleDeleteActiveSheetPdi}
        />
      )}

      {!isSheetRlMode && (
        <ProfileSelectorModal
          isOpen={isProfileModalOpen}
          currentProfile={normalizeCharacterProfile(state.profile)}
          lv={normalizeLevel(
            state.lv,
            state.variables,
            normalizeCharacterProfile(state.profile),
          )}
          variables={state.variables}
          characterName={state.name || "Personagem"}
          onSelect={handleSelectProfile}
          onClose={() => setIsProfileModalOpen(false)}
        />
      )}

      <SurvivalDailyCheckModal
        isOpen={isDailySurvivalModalOpen}
        survival={state.survival}
        pendingCheck={activePendingSurvivalCheck}
        lastResult={dailySurvivalRollResult}
        onRoll={handleRollDailySurvivalCheck}
        onClose={() => {
          setIsDailySurvivalModalOpen(false);
          setDailySurvivalRollResult(null);
        }}
      />

      <RollNotificationToast
        roll={rollToast}
        onDismiss={dismissRollToast}
        isRlMode={false}
        durationSec={playerSettings.notificationDurationSec}
      />

      <HandoutNotificationToast
        notification={handoutsSync.toastNotification}
        onDismiss={handoutsSync.dismissToast}
        durationSec={playerSettings.notificationDurationSec}
        onOpenHandout={(handout) => {
          handoutsSync.markAsRead(handout.id);
          setQuickViewHandout(handout);
        }}
      />

      {isMestreAuth && (
        <BaseAccessRequestToast
          requests={baseAccessSync.pendingRequests}
          resolvingPlayerId={baseAccessSync.resolvingPlayerId}
          onApprove={baseAccessSync.approveRequest}
          onDeny={baseAccessSync.denyRequest}
        />
      )}

      {(activeQuickViewHandout || hasOpenedQuickHandout) && (
        <Suspense fallback={null}>
          <HandoutViewerModal
            handout={activeQuickViewHandout}
            isMestre={isMestreAuth}
            folderName={quickViewFolderName}
            onClose={handleCloseQuickViewHandout}
            onToggleRevealSecret={
              isMestreAuth ? handoutsSync.toggleHandoutSecret : undefined
            }
          />
        </Suspense>
      )}

      {(minigamesSync.activeAssignment || hasOpenedMinigame) &&
        (!sessionUtilitiesSync.isPauseActiveForPlayers ||
          !minigamesSync.activeAssignment ||
          Boolean(
            sessionUtilitiesSync.pauseState?.allowedMinigames.includes(
              minigamesSync.activeAssignment.config.type,
            ),
          )) && (
          <Suspense fallback={null}>
            <PlayerMinigameOverlay
              assignment={minigamesSync.activeAssignment}
              onFinish={minigamesSync.submitResult}
              onDismiss={minigamesSync.dismissActiveMinigame}
            />
          </Suspense>
        )}

      {sessionUtilitiesSync.isPauseActiveForPlayers && (
        <Suspense fallback={null}>
          <PlayerPauseOverlay
            isOpen={sessionUtilitiesSync.isPauseActiveForPlayers}
            pauseState={sessionUtilitiesSync.pauseState}
            isRlMode={isRlMode}
            playerSettings={playerSettings}
            onUpdatePlayerSettings={updatePlayerSettings}
            onResetPlayerSettings={resetPlayerSettings}
            wakeLock={wakeLock}
            currentOstVolume={playbackState?.volume ?? 1}
            isOstPlaying={Boolean(playbackState?.is_playing)}
            onTestSound={() => {
              unlockDiceAudioContext();
              playDiceRollSound({
                ostAudioAccepted: true,
                critical: "normal",
                enabled: true,
              });
            }}
            onTestNotification={() =>
              setRollToast({
                id: Date.now(),
                formula: "Teste de Notificação",
                result: "OK",
                details: `Duração configurada: ${playerSettings.notificationDurationSec}s`,
                critical: "normal",
                kind: "roll",
              })
            }
            onRequestMasterAuth={() => setShowPasswordModal(true)}
            hasAvailablePoll={Boolean(
              sessionUtilitiesSync.activePoll &&
                !sessionUtilitiesSync.isPollPopupOpen,
            )}
            onOpenPoll={sessionUtilitiesSync.reopenPollPopup}
          />
        </Suspense>
      )}

      {sessionUtilitiesSync.isPollPopupOpen && (
        <Suspense fallback={null}>
          <PlayerPollModal
            isOpen={sessionUtilitiesSync.isPollPopupOpen}
            poll={sessionUtilitiesSync.activePoll}
            results={sessionUtilitiesSync.pollResults}
            isClosed={sessionUtilitiesSync.isPollClosedNow}
            remainingSeconds={sessionUtilitiesSync.pollRemainingSeconds}
            isSubmitting={sessionUtilitiesSync.isSubmittingVote}
            onVote={sessionUtilitiesSync.castVote}
            onClose={sessionUtilitiesSync.dismissPollPopup}
          />
        </Suspense>
      )}

      {isMestreAuth && (
        <Suspense fallback={null}>
          <MasterMinigameNotificationToast
            notification={minigamesSync.toastNotification}
            onDismiss={minigamesSync.dismissToast}
          />
        </Suspense>
      )}

      <ConfettiCelebrationOverlay
        burst={sessionUtilitiesSync.activeConfetti}
        reducedMotion={playerSettings.reducedMotion}
        ostAudioAccepted={ostAudioAccepted}
        isMestre={isMestreAuth}
        onComplete={sessionUtilitiesSync.clearActiveConfetti}
      />

      <SurvivalChestHudModal
        chest={activeChest}
        isOpen={Boolean(activeChest && isChestHudOpen)}
        inventory={state.survivalInventory}
        onChangeInventory={handleChangeSurvivalInventory}
        onCollectChestItem={survivalChestSync.removeChestItem}
        onDismissChest={survivalChestSync.dismissChest}
        onMinimize={handleMinimizeChestHud}
        onItemCollectedToast={handleChestItemCollectedToast}
      />

      <PlayerDataPushFadeOverlay
        phase={
          maskFadePhase !== "idle"
            ? maskFadePhase
            : masterDataPushSync.fadePhase
        }
      />
      </div>
    </div>
    </MotionConfig>
  );
}
