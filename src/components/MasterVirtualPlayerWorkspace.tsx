import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Dices,
  Edit2,
  Eye,
  EyeOff,
  Folder,
  Home,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Swords,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";
import { DEMOLOGIA_LOGO_URL } from "../constants/branding";
import type {
  CreatureFolder,
  CreatureRecord,
  VirtualPlayerSheetData,
} from "../types/masterCreatures";
import type { MasterLibrarySkillData } from "../types/masterLibrary";
import type {
  SurvivalBarKind,
  SurvivalBarsState,
} from "../types/survivalBars";
import type {
  SurvivalInventoryItem,
  SurvivalInventoryState,
  SurvivalItemCatalogEntry,
} from "../types/survivalInventory";
import {
  calculateVirtualPlayerMaxStats,
  createDefaultCreatureSkillData,
  createDefaultVirtualPlayerSheet,
  getCreatureFolderPathLabel,
  normalizeVirtualPlayerSheet,
  syncCreatureRecordFromVirtualPlayerSheet,
} from "../utils/masterCreatures";
import {
  CARNAMAL_DICE_OPTIONS,
  isDefaultStatusKey,
  isDiceStatusKey,
  normalizeCarnamalDie,
} from "../utils/statusVariables";
import {
  CharacterProfileId,
  getProfileBonusEntries,
  getProfileBonusForStat,
  getProfileDefinition,
  normalizeCharacterProfile,
} from "../utils/profiles";
import {
  getAttributeLimitForLevel,
  getAttributeLimitForStat,
  isAttributeOverLimit,
  normalizeLevel,
} from "../utils/levelSystem";
import {
  PdiItem,
  getActivePdiBadgesForStat,
  normalizePdis,
  removePdiItem,
  togglePdiActive,
  upsertPdiItem,
} from "../utils/pdi";
import {
  RITUAL_TEST_FORMULA,
  RitualItem,
  RitualTestOutcome,
  createDefaultRitual,
  evaluateRitualTestOutcome,
  getRitualCapacityState,
} from "../utils/rituals";
import {
  evaluateDiceFormula,
  getDefaultAttributeRollFormula,
} from "../utils/diceFormula";
import { sanitizeRollHistoryHtml } from "../utils/security";
import {
  adjustSurvivalBarValue,
  normalizeSurvivalBarsState,
  reconcileSurvivalRecovery,
  resolveDailySurvivalCheckRoll,
  syncSurvivalStatusEffects,
} from "../utils/survivalBars";
import { ensureBaseTag, hasBaseTag, removeBaseTag } from "../utils/baseAccess";
import type { StatusEffect } from "../utils/statusEffects";
import {
  advanceUltimoSuspiroTurn,
  applySurvivalTestResult,
  extractVitAttribute,
  reconcileHpChangeForUltimoSuspiro,
  resolveLastChanceCoinFlip,
  resolveMasterFinalizeDeath,
  resolveMasterRevive,
} from "../utils/ultimoSuspiro";
import { SheetHud } from "./SheetHud";
import { StatMathInput } from "./StatMathInput";
import { StatusEffectsEditor } from "./StatusPostIts";
import { SurvivalBarsDropdown } from "./SurvivalBarsDropdown";
import {
  DailySurvivalRollDisplayResult,
  SurvivalDailyCheckModal,
} from "./SurvivalDailyCheckModal";
import { SurvivalInventorySection } from "./SurvivalInventorySection";
import { RitualsSection } from "./RitualsSection";
import { UseRitualModal } from "./UseRitualModal";
import { PdiSection } from "./PdiSection";
import { PdiEditorModal } from "./PdiEditorModal";
import { RollingTerminal } from "./RollingTerminal";
import { ProfileSelectorModal } from "./ProfileSelectorModal";
import {
  PROFILE_THEME_MAP,
  ProfileSymbolIcon,
} from "./CharacterProfileButton";
import { UltimoSuspiroMinigameModal } from "./UltimoSuspiroMinigameModal";
import {
  CreatureRichInlineText,
  CreatureRichText,
  CreatureRichTextQuickBar,
} from "./CreatureRichText";
import { MotionAccordion } from "./MotionPrimitives";

export interface MasterVirtualPlayerWorkspaceProps {
  creature: CreatureRecord;
  folders: CreatureFolder[];
  survivalCatalogItems?: readonly SurvivalItemCatalogEntry[];
  brandingHeaderTitle?: string;
  brandingSecondaryLogo?: string;
  brandingCampaignIcon?: string;
  brandingSeasonSubtitle?: string;
  activeInstancesCount: number;
  isInvoking: boolean;
  isDeleting: boolean;
  onSaveCreature: (
    record: CreatureRecord,
  ) => Promise<{ ok: true; record: CreatureRecord } | { ok: false; error: string }>;
  onBackToList: () => void;
  onInvoke: (creature: CreatureRecord, quantity: number) => Promise<void>;
  onDeleteConfirm: (creature: CreatureRecord) => Promise<void>;
  onOpenInitiativesTab?: () => void;
}

type SaveStatus = "idle" | "saving" | "saved" | "error";

const AUTOSAVE_DEBOUNCE_MS = 600;
const SKILL_ICONS = ["X", "O", "▲", "■"] as const;

function buildRollLogEntry(
  label: string,
  formula: string,
  result: number,
  details: string,
  critical: "crit" | "fumble" | "normal",
): string {
  const safeLabel = sanitizeRollHistoryHtml(label);
  const safeFormula = sanitizeRollHistoryHtml(formula);
  const safeDetails = sanitizeRollHistoryHtml(details);
  const badgeColor =
    critical === "crit"
      ? "#34d399"
      : critical === "fumble"
        ? "#ef4444"
        : "#f87171";
  const critTag =
    critical === "crit"
      ? ` <span style="color:#34d399;font-weight:700;">[CRÍTICO]</span>`
      : critical === "fumble"
        ? ` <span style="color:#ef4444;font-weight:700;">[FALHA]</span>`
        : "";
  return `<div style="margin-bottom:4px;"><span style="color:#9ca3af;font-size:11px;">${safeLabel}</span> <span style="color:#6b7280;font-size:10px;">(${safeFormula})</span> → <strong style="color:${badgeColor};font-size:14px;">${result}</strong>${critTag}<div style="color:#888;font-size:10px;">${safeDetails}</div></div>`;
}

export const MasterVirtualPlayerWorkspace: React.FC<
  MasterVirtualPlayerWorkspaceProps
> = ({
  creature,
  folders,
  survivalCatalogItems = [],
  brandingHeaderTitle = "Carnamal",
  brandingSecondaryLogo = DEMOLOGIA_LOGO_URL,
  brandingCampaignIcon,
  brandingSeasonSubtitle,
  activeInstancesCount,
  isInvoking,
  isDeleting,
  onSaveCreature,
  onBackToList,
  onInvoke,
  onDeleteConfirm,
  onOpenInitiativesTab,
}) => {
  const initialDraft = useMemo<CreatureRecord>(() => {
    const sheet = normalizeVirtualPlayerSheet(
      creature.virtualPlayerSheet ?? {
        name: creature.name,
        lv: creature.lv,
        notes: creature.description,
      },
    );
    return syncCreatureRecordFromVirtualPlayerSheet(creature, sheet);
  }, [creature]);

  const [draft, setDraft] = useState<CreatureRecord>(initialDraft);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [invokeQuantity, setInvokeQuantity] = useState(1);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Sheet interactive UI states (1:1 com App.tsx)
  const [activeSkillId, setActiveSkillId] = useState<number | null>(null);
  const [editingSkillId, setEditingSkillId] = useState<number | null>(null);
  const [activeTributo, setActiveTributo] = useState(false);
  const [activeRitualId, setActiveRitualId] = useState<number | null>(null);
  const [editingRitualId, setEditingRitualId] = useState<number | null>(null);
  const [useRitualModalId, setUseRitualModalId] = useState<number | null>(null);
  const [lastRitualOutcome, setLastRitualOutcome] =
    useState<RitualTestOutcome | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isPdiModalOpen, setIsPdiModalOpen] = useState(false);
  const [editingPdiItem, setEditingPdiItem] = useState<PdiItem | null>(null);
  const [isUltimoSuspiroModalOpen, setIsUltimoSuspiroModalOpen] =
    useState(false);
  const [isSurvivalCheckModalOpen, setIsSurvivalCheckModalOpen] =
    useState(false);
  const [lastSurvivalRollResult, setLastSurvivalRollResult] =
    useState<DailySurvivalRollDisplayResult | null>(null);
  const [showStatusEditor, setShowStatusEditor] = useState(false);

  // Terminal & System actions
  const [diceInput, setDiceInput] = useState("");
  const [isShaking, setIsShaking] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);
  const [confirmResetSheet, setConfirmResetSheet] = useState(false);
  const [systemFeedback, setSystemFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const historyRef = useRef<HTMLDivElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // Serialized debounced autosave refs
  const latestDraftRef = useRef<CreatureRecord>(initialDraft);
  const dirtyRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlightRef = useRef(false);
  const pendingAfterFlightRef = useRef(false);
  const mountedRef = useRef(true);
  const onSaveRef = useRef(onSaveCreature);
  onSaveRef.current = onSaveCreature;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    setDraft(initialDraft);
    latestDraftRef.current = initialDraft;
    dirtyRef.current = false;
    setSaveStatus("idle");
    setSaveError(null);
    setShowDeleteModal(false);
    setActiveSkillId(null);
    setEditingSkillId(null);
    setActiveTributo(false);
    setActiveRitualId(null);
    setEditingRitualId(null);
    setUseRitualModalId(null);
    setLastRitualOutcome(null);
    setConfirmClearHistory(false);
    setConfirmResetSheet(false);
    setSystemFeedback(null);
  }, [creature.id]);

  const executePersist = useCallback(async (): Promise<boolean> => {
    if (inFlightRef.current) {
      pendingAfterFlightRef.current = true;
      return true;
    }
    if (!dirtyRef.current) return true;

    inFlightRef.current = true;
    dirtyRef.current = false;
    const payload = latestDraftRef.current;

    if (mountedRef.current) {
      setSaveStatus("saving");
      setSaveError(null);
    }

    let ok = true;
    try {
      const res = await onSaveRef.current(payload);
      if (res.ok === false) {
        ok = false;
        dirtyRef.current = true;
        if (mountedRef.current) {
          setSaveStatus("error");
          setSaveError(res.error);
        }
      } else if (mountedRef.current) {
        setSaveStatus("saved");
        setSaveError(null);
      }
    } catch (err: any) {
      ok = false;
      dirtyRef.current = true;
      if (mountedRef.current) {
        setSaveStatus("error");
        setSaveError(err?.message || "Falha ao salvar Player Virtual.");
      }
    } finally {
      inFlightRef.current = false;
    }

    if (pendingAfterFlightRef.current) {
      pendingAfterFlightRef.current = false;
      if (dirtyRef.current) {
        return executePersist();
      }
    }
    return ok;
  }, []);

  const scheduleAutoSave = useCallback(() => {
    dirtyRef.current = true;
    setSaveStatus("saving");
    setSaveError(null);
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      void executePersist();
    }, AUTOSAVE_DEBOUNCE_MS);
  }, [executePersist]);

  const flushAutoSave = useCallback(async (): Promise<boolean> => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (!dirtyRef.current) return true;
    return executePersist();
  }, [executePersist]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (dirtyRef.current) {
        void onSaveRef.current(latestDraftRef.current);
      }
    };
  }, []);

  const sheet: VirtualPlayerSheetData = useMemo(
    () =>
      draft.virtualPlayerSheet
        ? draft.virtualPlayerSheet
        : normalizeVirtualPlayerSheet({
            name: draft.name,
            lv: draft.lv,
            notes: draft.description,
          }),
    [draft],
  );

  const commitSheet = useCallback(
    (
      updater: (prev: VirtualPlayerSheetData) => VirtualPlayerSheetData,
      extraRecordPatch?: Partial<CreatureRecord>,
    ) => {
      setDraft((prevRecord) => {
        const prevSheet =
          prevRecord.virtualPlayerSheet ??
          normalizeVirtualPlayerSheet({
            name: prevRecord.name,
            lv: prevRecord.lv,
            notes: prevRecord.description,
          });
        const nextSheet = updater(prevSheet);
        const synced = syncCreatureRecordFromVirtualPlayerSheet(
          extraRecordPatch ? { ...prevRecord, ...extraRecordPatch } : prevRecord,
          nextSheet,
        );
        latestDraftRef.current = synced;
        return synced;
      });
      scheduleAutoSave();
    },
    [scheduleAutoSave],
  );

  const triggerShake = useCallback(() => {
    setIsShaking(true);
    window.setTimeout(() => setIsShaking(false), 320);
  }, []);

  const appendHistory = useCallback(
    (htmlLine: string) => {
      commitSheet((prev) => ({
        ...prev,
        history: [htmlLine, ...(Array.isArray(prev.history) ? prev.history : [])].slice(
          0,
          25,
        ),
      }));
    },
    [commitSheet],
  );

  const executeRoll = useCallback(
    (formula: string, label = "Rolagem") => {
      const trimmed = String(formula || "").trim();
      if (!trimmed) return null;
      const evaluated = evaluateDiceFormula(
        trimmed,
        sheet.variables,
        Math.random,
        sheet.pdis,
      );
      if (!evaluated) {
        setSystemFeedback({
          type: "err",
          text: `Fórmula inválida: "${trimmed}".`,
        });
        return null;
      }
      triggerShake();
      const logLine = buildRollLogEntry(
        label,
        evaluated.formula,
        evaluated.result,
        evaluated.details,
        evaluated.critical,
      );
      appendHistory(logLine);
      return evaluated;
    },
    [sheet.variables, sheet.pdis, triggerShake, appendHistory],
  );

  const processManualRoll = useCallback(() => {
    const formula = diceInput.trim();
    if (!formula) return;
    executeRoll(formula, "Terminal");
    setDiceInput("");
  }, [diceInput, executeRoll]);

  // --- HUD Handlers ---
  const handleNameChange = useCallback(
    (nextName: string) => {
      commitSheet((prev) => ({ ...prev, name: nextName }));
    },
    [commitSheet],
  );

  const handleLvChange = useCallback(
    (nextLv: number) => {
      commitSheet((prev) => ({
        ...prev,
        lv: normalizeLevel(nextLv, prev.variables, prev.profile),
      }));
    },
    [commitSheet],
  );

  const handleUpdateHpCurrent = useCallback(
    (val: number) => {
      commitSheet((prev) => {
        const reconciled = reconcileHpChangeForUltimoSuspiro({
          prevUltimoSuspiro: prev.ultimoSuspiro,
          prevHp: prev.hp.current,
          nextHp: Math.max(0, val),
          maxHp: prev.hp.max,
          isMaster: true,
        });
        return {
          ...prev,
          hp: { ...prev.hp, current: reconciled.hpCurrent },
          ultimoSuspiro: reconciled.ultimoSuspiro,
        };
      });
    },
    [commitSheet],
  );

  const handleUpdateHpMax = useCallback(
    (val: number) => {
      commitSheet((prev) => ({
        ...prev,
        autoMaxStats: false,
        hp: { ...prev.hp, max: Math.max(1, val) },
      }));
    },
    [commitSheet],
  );

  const handleUpdatePeCurrent = useCallback(
    (val: number) => {
      commitSheet((prev) => ({
        ...prev,
        pe: { ...prev.pe, current: Math.max(0, val) },
      }));
    },
    [commitSheet],
  );

  const handleUpdatePeMax = useCallback(
    (val: number) => {
      commitSheet((prev) => ({
        ...prev,
        autoMaxStats: false,
        pe: { ...prev.pe, max: Math.max(0, val) },
      }));
    },
    [commitSheet],
  );

  const handleUpdateSmCurrent = useCallback(
    (val: number) => {
      commitSheet((prev) => ({
        ...prev,
        sm: { ...prev.sm, current: Math.max(0, val) },
      }));
    },
    [commitSheet],
  );

  const handleUpdateSmMax = useCallback(
    (val: number) => {
      commitSheet((prev) => ({
        ...prev,
        autoMaxStats: false,
        sm: { ...prev.sm, max: Math.max(1, val) },
      }));
    },
    [commitSheet],
  );

  // --- Último Suspiro Handlers ---
  const handleAdvanceUltimoSuspiroTurn = useCallback(() => {
    commitSheet((prev) => {
      const res = advanceUltimoSuspiroTurn({
        prevUltimoSuspiro: prev.ultimoSuspiro,
        turnToken: `vp_turn_${Date.now()}`,
      });
      return {
        ...prev,
        hp: {
          ...prev.hp,
          current: res.ultimoSuspiro.status === "dead" ? 0 : prev.hp.current,
        },
        ultimoSuspiro: res.ultimoSuspiro,
      };
    });
  }, [commitSheet]);

  const handleFinalizeUltimoSuspiroDeath = useCallback(() => {
    commitSheet((prev) => {
      const res = resolveMasterFinalizeDeath({
        isMaster: true,
        prevUltimoSuspiro: prev.ultimoSuspiro,
      });
      if (!res.ok || !res.ultimoSuspiro) return prev;
      return {
        ...prev,
        hp: { ...prev.hp, current: res.hpCurrent ?? 0 },
        ultimoSuspiro: res.ultimoSuspiro,
      };
    });
  }, [commitSheet]);

  const handleReviveUltimoSuspiro = useCallback(
    (targetHp: number) => {
      commitSheet((prev) => {
        const res = resolveMasterRevive({
          isMaster: true,
          targetHp,
          maxHp: prev.hp.max,
        });
        if (!res.ok || !res.ultimoSuspiro) return prev;
        return {
          ...prev,
          hp: { ...prev.hp, current: res.hpCurrent ?? prev.hp.current },
          ultimoSuspiro: res.ultimoSuspiro,
        };
      });
    },
    [commitSheet],
  );

  // --- Variáveis de Status (Carnamal 1:1) ---
  const updateVariable = useCallback(
    (key: string, value: number | string) => {
      commitSheet((prev) => {
        const upperKey = key.trim().toUpperCase();
        const isDice = isDiceStatusKey(upperKey);
        const nextVal = isDice
          ? normalizeCarnamalDie(value, "1d4")
          : Math.max(0, Math.round(Number(value) || 0));
        const nextVars = { ...prev.variables, [key]: nextVal };
        if (prev.autoMaxStats) {
          const maxStats = calculateVirtualPlayerMaxStats(nextVars);
          return {
            ...prev,
            variables: nextVars,
            hp: {
              current: Math.min(prev.hp.current, maxStats.hpMax),
              max: maxStats.hpMax,
            },
            pe: {
              current: Math.min(prev.pe.current, maxStats.peMax),
              max: maxStats.peMax,
            },
            sm: {
              current: Math.min(prev.sm.current, maxStats.smMax),
              max: maxStats.smMax,
            },
          };
        }
        return { ...prev, variables: nextVars };
      });
    },
    [commitSheet],
  );

  const renameVariable = useCallback(
    (oldKey: string, rawNewKey: string) => {
      const newKey = rawNewKey.trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
      if (!newKey || newKey === oldKey) return;
      commitSheet((prev) => {
        if (Object.prototype.hasOwnProperty.call(prev.variables, newKey)) {
          return prev;
        }
        const nextVars: Record<string, number | string> = {};
        for (const [k, v] of Object.entries(prev.variables)) {
          nextVars[k === oldKey ? newKey : k] =
            typeof v === "string" || typeof v === "number" ? v : 0;
        }
        return { ...prev, variables: nextVars };
      });
    },
    [commitSheet],
  );

  const addVariable = useCallback(() => {
    commitSheet((prev) => {
      let idx = 1;
      let candidate = `VAR${idx}`;
      while (Object.prototype.hasOwnProperty.call(prev.variables, candidate)) {
        idx += 1;
        candidate = `VAR${idx}`;
      }
      return {
        ...prev,
        variables: { ...prev.variables, [candidate]: 0 },
      };
    });
  }, [commitSheet]);

  const removeVariable = useCallback(
    (key: string) => {
      if (isDefaultStatusKey(key)) return;
      commitSheet((prev) => {
        const nextVars = { ...prev.variables };
        delete nextVars[key];
        return { ...prev, variables: nextVars };
      });
    },
    [commitSheet],
  );

  // --- Survival Bars & Daily Check ---
  const handleSurvivalBarsChange = useCallback(
    (nextSurvival: SurvivalBarsState) => {
      commitSheet((prev) => {
        const rec = reconcileSurvivalRecovery({
          survival: nextSurvival,
          hp: prev.hp,
          sm: prev.sm,
          statusEffects: prev.statusEffects,
        });
        const nextStatusEffects = syncSurvivalStatusEffects(
          rec.statusEffects,
          rec.survival.conditions,
        );
        return {
          ...prev,
          survival: rec.survival,
          hp: rec.hp,
          sm: rec.sm,
          statusEffects: nextStatusEffects,
        };
      });
    },
    [commitSheet],
  );

  const handleRollDailySurvivalCheck = useCallback(
    (chosenKind?: SurvivalBarKind) => {
      const pending = sheet.survival.pendingCheck;
      if (!pending) return;
      const effectiveKind = chosenKind ?? pending.kind;
      const formula = effectiveKind === "hunger" ? "2d6+VIT" : "2d6+SAN";
      const evaluated = evaluateDiceFormula(
        formula,
        sheet.variables,
        Math.random,
        sheet.pdis,
      );
      if (!evaluated) return;

      const resolved = resolveDailySurvivalCheckRoll({
        survival: sheet.survival,
        hp: sheet.hp,
        sm: sheet.sm,
        statusEffects: sheet.statusEffects,
        chosenKind: effectiveKind,
        rollTotal: evaluated.result,
      });
      if (!resolved) return;

      const logLine = buildRollLogEntry(
        `Sobrevivência (${effectiveKind === "hunger" ? "Fome" : "Sede"} · Dia ${pending.day})`,
        evaluated.formula,
        evaluated.result,
        `${evaluated.details} · Dif. ${resolved.difficulty} → ${resolved.success ? "SUCESSO" : "FALHA"}`,
        resolved.success ? "crit" : "fumble",
      );

      commitSheet((prev) => ({
        ...prev,
        survival: resolved.nextSurvival,
        hp: resolved.nextHp,
        sm: resolved.nextSm,
        statusEffects: resolved.nextStatusEffects,
        history: [logLine, ...prev.history].slice(0, 25),
      }));

      setLastSurvivalRollResult({
        success: resolved.success,
        kind: resolved.kind,
        targetStage: resolved.targetStage,
        rollTotal: resolved.rollTotal,
        difficulty: resolved.difficulty,
        details: evaluated.details,
        formula: evaluated.formula,
        penaltySummary: resolved.penaltySummary,
        autoAppliedOtherSummary: resolved.autoAppliedOther?.summary ?? null,
      });
    },
    [
      sheet.survival,
      sheet.hp,
      sheet.sm,
      sheet.variables,
      sheet.pdis,
      sheet.statusEffects,
      commitSheet,
    ],
  );

  // --- Base Tag Toggle ---
  const isInBase = hasBaseTag(sheet.tags);
  const handleToggleInBaseTag = useCallback(() => {
    commitSheet((prev) => {
      const currentlyInBase = hasBaseTag(prev.tags);
      const nextTags = currentlyInBase
        ? removeBaseTag(prev.tags)
        : ensureBaseTag(prev.tags);
      return {
        ...prev,
        tags: nextTags,
        isInBase: !currentlyInBase,
      };
    });
  }, [commitSheet]);

  // --- Skills ---
  const addSkill = useCallback(() => {
    commitSheet((prev) => {
      if (prev.skills.length >= 8) return prev;
      const newSkill = createDefaultCreatureSkillData({
        id: Date.now() + Math.floor(Math.random() * 1000),
        name: "Nova Skill",
        cost: 2,
      });
      setActiveSkillId(newSkill.id);
      setEditingSkillId(newSkill.id);
      return { ...prev, skills: [...prev.skills, newSkill] };
    });
  }, [commitSheet]);

  const updateSkill = useCallback(
    (skillId: number, field: keyof MasterLibrarySkillData, value: any) => {
      commitSheet((prev) => ({
        ...prev,
        skills: prev.skills.map((s) =>
          s.id === skillId
            ? {
                ...s,
                [field]:
                  field === "cost"
                    ? Math.max(0, Math.round(Number(value) || 0))
                    : value,
              }
            : s,
        ),
      }));
    },
    [commitSheet],
  );

  const removeSkill = useCallback(
    (skillId: number) => {
      commitSheet((prev) => ({
        ...prev,
        skills: prev.skills.filter((s) => s.id !== skillId),
      }));
      if (activeSkillId === skillId) setActiveSkillId(null);
      if (editingSkillId === skillId) setEditingSkillId(null);
    },
    [commitSheet, activeSkillId, editingSkillId],
  );

  const useSkillRoll = useCallback(
    (skill: MasterLibrarySkillData, rollType: "test" | "damage") => {
      const formula = rollType === "test" ? skill.test : skill.damage;
      if (!formula?.trim()) return;
      const evaluated = executeRoll(
        formula,
        `${skill.name || "Skill"} (${rollType === "test" ? "Teste" : "Dano"})`,
      );
      if (!evaluated) return;

      const targetVar = rollType === "test" ? skill.testVar : skill.damageVar;
      const postVar =
        rollType === "test" ? skill.testPostVar : skill.damagePostVar;
      const postFormula =
        rollType === "test" ? skill.testPostFormula : skill.damagePostFormula;

      if (targetVar || (postVar && postFormula)) {
        commitSheet((prev) => {
          const nextVars = { ...prev.variables };
          if (targetVar && Object.prototype.hasOwnProperty.call(nextVars, targetVar)) {
            nextVars[targetVar] = evaluated.result;
          }
          if (
            postVar &&
            postFormula &&
            Object.prototype.hasOwnProperty.call(nextVars, postVar)
          ) {
            const postEval = evaluateDiceFormula(
              postFormula,
              nextVars,
              Math.random,
              prev.pdis,
            );
            if (postEval) nextVars[postVar] = postEval.result;
          }
          return { ...prev, variables: nextVars };
        });
      }
    },
    [executeRoll, commitSheet],
  );

  const handleUseSkillAction = useCallback(
    (skill: MasterLibrarySkillData) => {
      const cost = Math.max(0, Number(skill.cost) || 0);
      if (cost > 0) {
        if (sheet.sm.current < cost) {
          setSystemFeedback({
            type: "err",
            text: `SM insuficiente (${sheet.sm.current}/${cost} SM) para usar ${skill.name || "Skill"}.`,
          });
          appendHistory(
            `<span style="color:#ffaa00;">SM Insuficiente para <b>${sanitizeRollHistoryHtml(skill.name || "Skill")}</b> (${sheet.sm.current}/${cost} SM).</span>`,
          );
          return;
        }
        commitSheet((prev) => ({
          ...prev,
          sm: {
            ...prev.sm,
            current: Math.max(0, prev.sm.current - cost),
          },
        }));
      }
      if (skill.test?.trim()) {
        useSkillRoll(skill, "test");
      } else if (skill.damage?.trim()) {
        useSkillRoll(skill, "damage");
      } else {
        appendHistory(
          `<span style="color:#f87171;"><b>${sanitizeRollHistoryHtml(skill.name || "Skill")}</b> utilizada${cost > 0 ? ` (-${cost} SM)` : ""}.</span>`,
        );
      }
    },
    [sheet.sm.current, commitSheet, useSkillRoll, appendHistory],
  );

  // --- Tributo ---
  const updateTributo = useCallback(
    (field: keyof VirtualPlayerSheetData["tributo"], value: string) => {
      commitSheet((prev) => ({
        ...prev,
        tributo: { ...prev.tributo, [field]: value },
      }));
    },
    [commitSheet],
  );

  // --- Rituais ---
  const addRitual = useCallback(() => {
    const cap = getRitualCapacityState(
      sheet.rituals,
      sheet.variables,
      sheet.profile,
    );
    if (!cap.canAdd) return;
    const newRitual = createDefaultRitual(
      Date.now() + Math.floor(Math.random() * 1000),
    );
    commitSheet((prev) => {
      const prevCap = getRitualCapacityState(
        prev.rituals,
        prev.variables,
        prev.profile,
      );
      if (!prevCap.canAdd) return prev;
      return {
        ...prev,
        rituals: [...prev.rituals, newRitual],
      };
    });
    setActiveRitualId(newRitual.id);
    setEditingRitualId(newRitual.id);
  }, [sheet.rituals, sheet.variables, sheet.profile, commitSheet]);

  const updateRitual = useCallback(
    (id: number, field: keyof RitualItem, value: any) => {
      commitSheet((prev) => ({
        ...prev,
        rituals: prev.rituals.map((r) =>
          r.id === id ? { ...r, [field]: value } : r,
        ),
      }));
    },
    [commitSheet],
  );

  const removeRitual = useCallback(
    (id: number) => {
      commitSheet((prev) => ({
        ...prev,
        rituals: prev.rituals.filter((r) => r.id !== id),
      }));
      if (activeRitualId === id) setActiveRitualId(null);
      if (editingRitualId === id) setEditingRitualId(null);
      if (useRitualModalId === id) setUseRitualModalId(null);
    },
    [commitSheet, activeRitualId, editingRitualId, useRitualModalId],
  );

  const castRitualTest = useCallback(
    (ritual: RitualItem) => {
      const cost = Math.max(0, Number(ritual.cost) || 0);
      if (cost > 0 && sheet.sm.current < cost) {
        setSystemFeedback({
          type: "err",
          text: `SM insuficiente (${sheet.sm.current}/${cost} SM) para conjurar ${ritual.name || "Ritual"}.`,
        });
        appendHistory(
          `<span style="color:#ffaa00;">SM Insuficiente para ritual <b>${sanitizeRollHistoryHtml(ritual.name || "Ritual")}</b> (${sheet.sm.current}/${cost} SM).</span>`,
        );
        return;
      }
      const evaluated = executeRoll(
        RITUAL_TEST_FORMULA,
        `Ritual: ${ritual.name || "Sem Nome"} (Teste)`,
      );
      if (!evaluated) return;
      const outcome = evaluateRitualTestOutcome(
        evaluated.result,
        ritual.difficulty,
      );
      setLastRitualOutcome(outcome);
      if (cost > 0) {
        commitSheet((prev) => ({
          ...prev,
          sm: { ...prev.sm, current: Math.max(0, prev.sm.current - cost) },
        }));
      }
    },
    [sheet.sm.current, executeRoll, commitSheet, appendHistory],
  );

  const castRitualDamage = useCallback(
    (ritual: RitualItem) => {
      if (!ritual.damage?.trim()) return;
      executeRoll(
        ritual.damage,
        `Ritual: ${ritual.name || "Sem Nome"} (Dano/Efeito)`,
      );
    },
    [executeRoll],
  );

  // --- PDIs ---
  const handleTogglePdi = useCallback(
    (pdiId: string) => {
      commitSheet((prev) => ({
        ...prev,
        pdis: togglePdiActive(prev.pdis, pdiId),
      }));
    },
    [commitSheet],
  );

  const handleSavePdi = useCallback(
    (pdi: PdiItem) => {
      commitSheet((prev) => ({
        ...prev,
        pdis: normalizePdis(upsertPdiItem(prev.pdis, pdi), []),
      }));
      setIsPdiModalOpen(false);
      setEditingPdiItem(null);
    },
    [commitSheet],
  );

  const handleDeletePdi = useCallback(
    (pdiId: string) => {
      commitSheet((prev) => ({
        ...prev,
        pdis: removePdiItem(prev.pdis, pdiId),
      }));
      setIsPdiModalOpen(false);
      setEditingPdiItem(null);
    },
    [commitSheet],
  );

  // --- Survival Inventory ---
  const handleChangeSurvivalInventory = useCallback(
    (nextInv: SurvivalInventoryState) => {
      commitSheet((prev) => ({
        ...prev,
        survivalInventory: nextInv,
      }));
    },
    [commitSheet],
  );

  const handleConsumeSurvivalItem = useCallback(
    (item: SurvivalInventoryItem): string | null => {
      const eff = item.effect;
      if (eff.type === "restore_hunger") {
        const logLine = `<span style="color: #fb923c;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} Fome</span>`;
        commitSheet((prev) => {
          const nextSurvival = adjustSurvivalBarValue(
            normalizeSurvivalBarsState(prev.survival),
            "hunger",
            eff.amount,
          );
          const rec = reconcileSurvivalRecovery({
            survival: nextSurvival,
            hp: prev.hp,
            sm: prev.sm,
            statusEffects: prev.statusEffects,
          });
          return {
            ...prev,
            survival: rec.survival,
            hp: rec.hp,
            sm: rec.sm,
            statusEffects: syncSurvivalStatusEffects(
              rec.statusEffects,
              rec.survival.conditions,
            ),
            history: [logLine, ...prev.history].slice(0, 25),
          };
        });
        return `Fome restaurada (+${eff.amount}).`;
      }

      if (eff.type === "restore_thirst") {
        const logLine = `<span style="color: #38bdf8;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} Sede</span>`;
        commitSheet((prev) => {
          const nextSurvival = adjustSurvivalBarValue(
            normalizeSurvivalBarsState(prev.survival),
            "thirst",
            eff.amount,
          );
          const rec = reconcileSurvivalRecovery({
            survival: nextSurvival,
            hp: prev.hp,
            sm: prev.sm,
            statusEffects: prev.statusEffects,
          });
          return {
            ...prev,
            survival: rec.survival,
            hp: rec.hp,
            sm: rec.sm,
            statusEffects: syncSurvivalStatusEffects(
              rec.statusEffects,
              rec.survival.conditions,
            ),
            history: [logLine, ...prev.history].slice(0, 25),
          };
        });
        return `Sede restaurada (+${eff.amount}).`;
      }

      if (eff.type === "restore_hunger_thirst") {
        const logLine = `<span style="color: #f59e0b;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.hunger} Fome · +${eff.thirst} Sede</span>`;
        commitSheet((prev) => {
          const s1 = adjustSurvivalBarValue(
            normalizeSurvivalBarsState(prev.survival),
            "hunger",
            eff.hunger,
          );
          const s2 = adjustSurvivalBarValue(s1, "thirst", eff.thirst);
          const rec = reconcileSurvivalRecovery({
            survival: s2,
            hp: prev.hp,
            sm: prev.sm,
            statusEffects: prev.statusEffects,
          });
          return {
            ...prev,
            survival: rec.survival,
            hp: rec.hp,
            sm: rec.sm,
            statusEffects: syncSurvivalStatusEffects(
              rec.statusEffects,
              rec.survival.conditions,
            ),
            history: [logLine, ...prev.history].slice(0, 25),
          };
        });
        return `Fome (+${eff.hunger}) e Sede (+${eff.thirst}) restauradas.`;
      }

      if (eff.type === "heal_hp") {
        const logLine = `<span style="color: #34d399;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} PV</span>`;
        commitSheet((prev) => {
          const reconciled = reconcileHpChangeForUltimoSuspiro({
            prevUltimoSuspiro: prev.ultimoSuspiro,
            prevHp: prev.hp.current,
            nextHp: Math.min(prev.hp.max, prev.hp.current + eff.amount),
            maxHp: prev.hp.max,
            isMaster: true,
          });
          return {
            ...prev,
            hp: { ...prev.hp, current: reconciled.hpCurrent },
            ultimoSuspiro: reconciled.ultimoSuspiro,
            history: [logLine, ...prev.history].slice(0, 25),
          };
        });
        return `PV restaurado em +${eff.amount}.`;
      }

      if (eff.type === "restore_sm") {
        const logLine = `<span style="color: #c084fc;"><b>${sanitizeRollHistoryHtml(item.name)}</b>: +${eff.amount} SM</span>`;
        commitSheet((prev) => ({
          ...prev,
          sm: {
            ...prev.sm,
            current: Math.min(prev.sm.max, prev.sm.current + eff.amount),
          },
          history: [logLine, ...prev.history].slice(0, 25),
        }));
        return `Sanidade Mental restaurada (+${eff.amount} SM).`;
      }

      return `${item.name} utilizado.`;
    },
    [commitSheet],
  );

  // --- Sistema Carnamal (Export / Import / Clear / Reset) ---
  const handleExportJson = useCallback(() => {
    try {
      const json = JSON.stringify(sheet, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = (sheet.name || "player-virtual")
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, "-")
        .slice(0, 48);
      a.href = url;
      a.download = `${safeName || "player-virtual"}-carnamal.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSystemFeedback({ type: "ok", text: "Ficha JSON exportada." });
    } catch {
      setSystemFeedback({ type: "err", text: "Falha ao exportar JSON." });
    }
  }, [sheet]);

  const handleImportJsonFile = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          const imported = normalizeVirtualPlayerSheet(parsed);
          commitSheet(() => imported);
          setSystemFeedback({
            type: "ok",
            text: `Ficha "${imported.name}" importada com sucesso.`,
          });
        } catch {
          setSystemFeedback({
            type: "err",
            text: "Arquivo JSON inválido para ficha Carnamal.",
          });
        }
      };
      reader.readAsText(file);
    },
    [commitSheet],
  );

  const handleClearHistory = useCallback(() => {
    if (!confirmClearHistory) {
      setConfirmClearHistory(true);
      window.setTimeout(() => setConfirmClearHistory(false), 3500);
      return;
    }
    setConfirmClearHistory(false);
    commitSheet((prev) => ({ ...prev, history: [] }));
  }, [confirmClearHistory, commitSheet]);

  const handleResetSheet = useCallback(() => {
    if (!confirmResetSheet) {
      setConfirmResetSheet(true);
      window.setTimeout(() => setConfirmResetSheet(false), 4000);
      return;
    }
    setConfirmResetSheet(false);
    commitSheet((prev) =>
      createDefaultVirtualPlayerSheet({
        name: prev.name,
      }),
    );
    setSystemFeedback({
      type: "ok",
      text: "Ficha resetada para o padrão Carnamal.",
    });
  }, [confirmResetSheet, commitSheet]);

  // --- Navigation & Invoke ---
  const handleBackClick = useCallback(async () => {
    await flushAutoSave();
    onBackToList();
  }, [flushAutoSave, onBackToList]);

  const handleInvokeClick = useCallback(async () => {
    await flushAutoSave();
    await onInvoke(latestDraftRef.current, invokeQuantity);
  }, [flushAutoSave, onInvoke, invokeQuantity]);

  const activeProfile = normalizeCharacterProfile(sheet.profile);
  const profileDef = getProfileDefinition(activeProfile);
  const profileTheme = PROFILE_THEME_MAP[profileDef.id];
  const currentLv = normalizeLevel(sheet.lv, sheet.variables, activeProfile);
  const baseAttrLimit = getAttributeLimitForLevel(currentLv);

  const activeUseRitual = useMemo(
    () =>
      useRitualModalId !== null
        ? sheet.rituals.find((r) => r.id === useRitualModalId) ?? null
        : null,
    [sheet.rituals, useRitualModalId],
  );

  const numericVariablesMap = useMemo(() => {
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(sheet.variables)) {
      if (!isDiceStatusKey(k)) {
        out[k] = Number(v) || 0;
      }
    }
    return out;
  }, [sheet.variables]);

  return (
    <div
      className="space-y-4 font-mono"
      data-testid="master-virtual-player-workspace"
    >
      {/* BARRA SUPERIOR DO MESTRE (CONTROLES DO PLAYER VIRTUAL) */}
      <div className="bg-[#0c0c10] border border-[#242432] p-3 sm:p-3.5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleBackClick}
              data-testid="virtual-player-back-btn"
              className="min-h-[42px] px-3 bg-[#14141e] hover:bg-[#1e1e2b] border border-[#2a2a38] text-zinc-200 hover:text-white text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation"
            >
              <ArrowLeft size={14} />
              <span>Voltar</span>
            </button>

            <span
              data-testid="virtual-player-kind-badge"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#1a0b0e] border border-[#8f171c]/80 text-[#ff9aa0] text-[10px] font-bold uppercase tracking-widest"
            >
              <UserCheck size={12} />
              <span>Player Virtual · Carnamal</span>
            </span>

            {/* Status de salvamento */}
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider">
              {saveStatus === "saving" && (
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Loader2 size={12} className="animate-spin" />
                  <span>Salvando...</span>
                </span>
              )}
              {saveStatus === "saved" && (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 size={12} />
                  <span>Salvo</span>
                </span>
              )}
              {saveStatus === "error" && (
                <button
                  type="button"
                  onClick={() => void flushAutoSave()}
                  className="inline-flex items-center gap-1 px-2 py-1 bg-red-950/60 border border-red-700/60 text-red-300 hover:text-white cursor-pointer"
                  title={saveError || "Erro ao salvar"}
                >
                  <AlertTriangle size={12} />
                  <span>Tentar Salvar</span>
                </button>
              )}
            </div>
          </div>

          {/* Ações direitas: Pasta, Ocultar DM, Invocar, Excluir */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Seletor de Pasta */}
            <label className="inline-flex items-center gap-1.5 bg-[#12121a] border border-[#262634] px-2 min-h-[42px] text-[11px] text-[#9b9caa]">
              <Folder size={13} className="text-[var(--op-red-bright)] shrink-0" />
              <select
                aria-label="Pasta do Player Virtual"
                value={draft.folderId || ""}
                onChange={(e) => {
                  const nextFolder = e.target.value || null;
                  commitSheet((prev) => prev, { folderId: nextFolder });
                }}
                className="bg-transparent text-zinc-200 text-xs outline-none cursor-pointer max-w-[140px]"
              >
                <option value="" className="bg-[#0c0c10]">
                  Raiz
                </option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id} className="bg-[#0c0c10]">
                    {getCreatureFolderPathLabel(folders, f.id)}
                  </option>
                ))}
              </select>
            </label>

            {/* Alternar Modo DM / Visual Player */}
            <button
              type="button"
              data-testid="virtual-player-toggle-dm-btn"
              aria-pressed={Boolean(sheet.hideDmSections)}
              onClick={() =>
                commitSheet((prev) => ({
                  ...prev,
                  hideDmSections: !prev.hideDmSections,
                }))
              }
              className={`min-h-[42px] px-3 border text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation ${
                sheet.hideDmSections
                  ? "bg-[#1a160c] border-amber-500/60 text-amber-200 hover:bg-[#272011]"
                  : "bg-[#14141e] border-[#2a2a38] text-zinc-200 hover:text-white hover:bg-[#1e1e2b]"
              }`}
              title={
                sheet.hideDmSections
                  ? "Mostrar seções DM (Skills e Tributo)"
                  : "Ocultar Skills e Tributo para visual de jogador"
              }
            >
              {sheet.hideDmSections ? <Eye size={14} /> : <EyeOff size={14} />}
              <span className="hidden sm:inline">
                {sheet.hideDmSections ? "Visual Player" : "Modo DM"}
              </span>
            </button>

            {/* Invocar na sessão */}
            <div className="inline-flex items-stretch border border-[#8f171c]/70 bg-[#1a0b0e]">
              <select
                aria-label="Quantidade para invocar"
                value={invokeQuantity}
                onChange={(e) => setInvokeQuantity(Number(e.target.value) || 1)}
                className="min-h-[42px] px-2 bg-[#12080a] text-xs font-bold text-white border-r border-[#8f171c]/50 outline-none cursor-pointer"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n} className="bg-[#0c0c10]">
                    {n}x
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={isInvoking}
                onClick={handleInvokeClick}
                data-testid="virtual-player-invoke-btn"
                className="min-h-[42px] px-3.5 bg-[var(--op-red)] hover:bg-[var(--op-red-bright)] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 touch-manipulation"
              >
                {isInvoking ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Swords size={14} />
                )}
                <span>Invocar</span>
              </button>
            </div>

            {activeInstancesCount > 0 && onOpenInitiativesTab && (
              <button
                type="button"
                onClick={onOpenInitiativesTab}
                className="min-h-[42px] px-2.5 bg-[#101828] hover:bg-[#16233b] border border-sky-700/50 text-sky-300 text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
              >
                <Users size={13} />
                <span>{activeInstancesCount} em sessão</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowDeleteModal(true)}
              aria-label="Excluir Player Virtual"
              data-testid="virtual-player-delete-btn"
              className="min-w-[42px] min-h-[42px] bg-[#160b0d] hover:bg-[#2a1015] border border-[#4a1820] text-red-400 hover:text-red-300 flex items-center justify-center cursor-pointer transition-colors touch-manipulation"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {/* Barra secundária: Tag Base + Sobrevivência (Fome e Sede) */}
        <div className="pt-2.5 border-t border-[#1c1c26] flex flex-wrap items-start justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="virtual-player-base-tag-btn"
              aria-pressed={isInBase}
              onClick={handleToggleInBaseTag}
              className={`min-h-[40px] px-3 border text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation ${
                isInBase
                  ? "bg-emerald-950/50 border-emerald-600/60 text-emerald-300 hover:bg-emerald-950/70"
                  : "bg-[#12121a] border-[#282834] text-[#9b9caa] hover:text-white hover:border-[#3c3c4e]"
              }`}
            >
              <Home size={13} />
              <span>{isInBase ? "Está na Base" : "Fora da Base"}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowStatusEditor((p) => !p)}
              className={`min-h-[40px] px-3 border text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors touch-manipulation ${
                showStatusEditor
                  ? "bg-[#190a0d] border-[#8f171c] text-white"
                  : "bg-[#12121a] border-[#282834] text-[#9b9caa] hover:text-white"
              }`}
            >
              <span>
                Status / Post-its ({sheet.statusEffects.length})
              </span>
            </button>
          </div>

          <div className="ml-auto">
            <SurvivalBarsDropdown
              survival={sheet.survival}
              onChange={handleSurvivalBarsChange}
              onOpenPendingCheck={() => {
                setLastSurvivalRollResult(null);
                setIsSurvivalCheckModalOpen(true);
              }}
              isRlMode={false}
            />
          </div>
        </div>

        {showStatusEditor && (
          <div className="pt-2.5 border-t border-[#1c1c26]">
            <StatusEffectsEditor
              effects={sheet.statusEffects}
              onChange={(nextEffects: StatusEffect[]) =>
                commitSheet((prev) => ({
                  ...prev,
                  statusEffects: nextEffects,
                }))
              }
            />
          </div>
        )}
      </div>

      {/* FICHA 1:1 DO CARNAMAL (ESPEÇALHADA DA FICHA OFICIAL DO JOGADOR) */}
      <div className="w-full flex flex-col lg:flex-row gap-3.5 sm:gap-4 lg:gap-6 items-start">
        {/* COLUNA ESQUERDA: HUD, VARIÁVEIS, SKILLS, TRIBUTO, RITUAIS, PDIS */}
        <div className="flex-1 min-w-0 w-full flex flex-col gap-3.5 sm:gap-4 lg:gap-6">
          <div className="hud-wrapper-box">
            <SheetHud
              name={sheet.name}
              hpCurrent={sheet.hp.current}
              hpMax={sheet.hp.max}
              peCurrent={sheet.pe.current}
              peMax={sheet.pe.max}
              smCurrent={sheet.sm.current}
              smMax={sheet.sm.max}
              ep={sheet.ep}
              lv={sheet.lv}
              profile={sheet.profile}
              variables={sheet.variables}
              statusEffects={sheet.statusEffects}
              ultimoSuspiro={sheet.ultimoSuspiro}
              isSheetRlMode={false}
              useSmResource={true}
              isMaster={true}
              canInteractUltimoSuspiro={true}
              brandingHeaderTitle={brandingHeaderTitle}
              brandingSecondaryLogo={brandingSecondaryLogo}
              brandingCampaignIcon={brandingCampaignIcon}
              brandingSeasonSubtitle={brandingSeasonSubtitle}
              onNameChange={handleNameChange}
              onChangeLv={handleLvChange}
              onUpdateHpCurrent={handleUpdateHpCurrent}
              onUpdateHpMax={handleUpdateHpMax}
              onUpdatePeCurrent={handleUpdatePeCurrent}
              onUpdatePeMax={handleUpdatePeMax}
              onUpdateSmCurrent={handleUpdateSmCurrent}
              onUpdateSmMax={handleUpdateSmMax}
              onTriggerUltimoSuspiroTest={() =>
                setIsUltimoSuspiroModalOpen(true)
              }
              onAdvanceUltimoSuspiroTurn={handleAdvanceUltimoSuspiroTurn}
              onFinalizeUltimoSuspiroDeath={handleFinalizeUltimoSuspiroDeath}
              onReviveUltimoSuspiro={handleReviveUltimoSuspiro}
            />
          </div>

          {/* VARIÁVEIS DE STATUS (CARNAMAL 1:1) */}
          <div className="section">
            <div className="section-title flex-wrap">
              <span>Variáveis de Status</span>
              <div className="ml-auto flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="virtual-player-profile-button"
                  data-profile={activeProfile}
                  onClick={() => setIsProfileModalOpen(true)}
                  aria-label={`Perfil do personagem: ${profileDef.name}`}
                  title={`Perfil ativo: ${profileDef.name} (${getProfileBonusEntries(activeProfile)
                    .map((b) => `${b.stat} +${b.bonus}`)
                    .join(", ")})`}
                  className={`inline-flex items-center gap-1.5 min-h-[30px] px-2 py-1 text-[10px] sm:text-[11px] font-mono font-bold uppercase tracking-wider border rounded-none cursor-pointer transition-all hover:brightness-125 touch-manipulation ${profileTheme.badgeBg} ${profileTheme.badgeBorder} ${profileTheme.badgeText}`}
                >
                  <ProfileSymbolIcon symbol={profileDef.symbol} size={12} />
                  <span>{profileDef.name}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {Object.entries(sheet.variables).map(([key, value]) => {
                const upperKey = key.trim().toUpperCase();
                const isDiceStat = isDiceStatusKey(upperKey);
                const diceVal = isDiceStat
                  ? normalizeCarnamalDie(value, "1d4")
                  : "1d4";
                const numVal = isDiceStat ? 0 : Number(value) || 0;
                const isDefaultStatus = isDefaultStatusKey(key);
                const profileBonus = getProfileBonusForStat(key, activeProfile);
                const statLimit = getAttributeLimitForStat(
                  currentLv,
                  key,
                  activeProfile,
                );
                const isOverLimit = !isDiceStat
                  ? isAttributeOverLimit(numVal, currentLv, key, activeProfile)
                  : false;
                const atMaxLimit = !isDiceStat && numVal >= statLimit;
                const activePdiBadges = getActivePdiBadgesForStat(
                  key,
                  sheet.pdis,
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
                        : "bg-[#101016]/90 border-[#242430] hover:border-[#343444] focus-within:border-[var(--op-red)]"
                    }`}
                  >
                    <div className="flex-1 min-w-[56px] flex flex-wrap items-center gap-1.5">
                      <input
                        type="text"
                        defaultValue={key}
                        readOnly={isDefaultStatus}
                        aria-label={`Nome da variável ${key}`}
                        className={`w-14 sm:w-auto sm:flex-1 min-w-[40px] bg-transparent font-mono font-bold text-sm uppercase tracking-wider outline-none border-b border-transparent py-1 ${
                          isOverLimit
                            ? "text-amber-300"
                            : "text-[var(--op-red-bright)] focus:border-[var(--op-red)]"
                        }`}
                        onBlur={(e) => {
                          if (!isDefaultStatus)
                            renameVariable(key, e.target.value);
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
                            aria-label={`Rolar ${key}`}
                            className="min-h-[38px] px-3 flex items-center justify-center gap-1.5 bg-[#8f171c] hover:bg-[#b52a30] active:scale-95 text-white border border-[#ff8085]/35 font-mono text-xs font-bold uppercase tracking-wider rounded-none transition-all cursor-pointer touch-manipulation"
                          >
                            <Dices size={14} />
                            <span>Rolar</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              executeRoll(
                                getDefaultAttributeRollFormula(key),
                                `Teste de ${key}`,
                              )
                            }
                            title={`Rolar ${getDefaultAttributeRollFormula(key)}`}
                            aria-label={`Rolar ${key}`}
                            className="min-w-[36px] min-h-[36px] px-2 flex items-center justify-center bg-[#16161f] hover:bg-[#22222e] text-[#9ca3af] hover:text-white border border-[#262634] rounded-none transition-colors cursor-pointer touch-manipulation"
                          >
                            <Dices size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => updateVariable(key, numVal - 1)}
                            aria-label={`Diminuir ${key}`}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#16161f] hover:bg-[#22222e] active:scale-95 text-[#9ca3af] hover:text-white border border-[#262634] rounded-none transition-all cursor-pointer touch-manipulation"
                          >
                            <Minus size={13} />
                          </button>

                          <StatMathInput
                            value={numVal}
                            min={0}
                            max={Math.max(statLimit, numVal, baseAttrLimit)}
                            onSave={(val) => updateVariable(key, val)}
                            ariaLabel={`Valor de ${key}`}
                            title={
                              isOverLimit
                                ? `${key} está acima do limite atual (${statLimit} no LV ${currentLv} · ${profileDef.name})`
                                : `Valor de ${key} (máx. ${statLimit} no LV ${currentLv}${profileBonus > 0 ? ` · ${profileDef.name} +${profileBonus}` : ""})`
                            }
                            className={`w-12 min-h-[36px] bg-[#0a0a0e] border text-center font-mono font-bold text-sm outline-none rounded-none ${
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
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center bg-[#16161f] hover:bg-[#22222e] active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed text-[#9ca3af] hover:text-white border border-[#262634] rounded-none transition-all cursor-pointer touch-manipulation"
                          >
                            <Plus size={13} />
                          </button>

                          {!isDefaultStatus && (
                            <button
                              type="button"
                              className="min-w-[34px] min-h-[36px] flex items-center justify-center text-[#686875] hover:text-[var(--op-red-bright)] hover:bg-red-950/25 border border-transparent hover:border-red-900/40 font-mono text-xs font-bold rounded-none transition-colors cursor-pointer touch-manipulation"
                              onClick={() => removeVariable(key)}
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

            <button type="button" className="btn-add" onClick={addVariable}>
              + ADICIONAR VARIÁVEL
            </button>
          </div>

          {/* HABILIDADES (SKILLS) & TRIBUTO */}
          {!sheet.hideDmSections && (
            <div className="section skills-section">
              <div className="section-title">Habilidades (Skills)</div>
              <div className="skill-list">
                {sheet.skills.map((skill, index) => {
                  const icon = SKILL_ICONS[index % SKILL_ICONS.length];
                  const isActive = activeSkillId === skill.id;
                  const isEditing = editingSkillId === skill.id;
                  return (
                    <div key={skill.id}>
                      <div
                        className="paper-bar"
                        onClick={() =>
                          setActiveSkillId((prev) =>
                            prev === skill.id ? null : skill.id,
                          )
                        }
                      >
                        <div className="skill-header">
                          <div className="skill-name-area">
                            <span
                              className="skill-icon"
                              style={
                                icon === "X"
                                  ? { color: "#00a8ff", borderColor: "#00a8ff" }
                                  : icon === "O"
                                    ? {
                                        color: "#d30000",
                                        borderColor: "#d30000",
                                      }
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
                          <div className="skill-cost">{skill.cost}SM</div>
                        </div>
                        <div className="mt-1 ml-9">
                          <CreatureRichText
                            text={skill.desc || ""}
                            emptyText="Sem descrição"
                            tone="light"
                            className="!text-[12px] leading-snug"
                          />
                        </div>
                      </div>

                      <MotionAccordion isOpen={isActive && !isEditing}>
                        <div className="skill-details active flex bg-[#0a0a0a] p-3 gap-2 items-center border-t-0">
                          <button
                            type="button"
                            className="flex-1 min-h-[44px] bg-[#1a1a1a] border border-[#333] hover:bg-[#333] hover:border-gray-500 text-gray-300 hover:text-white uppercase font-bold text-xs tracking-wider rounded-none py-2.5 px-3 transition-colors cursor-pointer touch-manipulation"
                            onClick={() => handleUseSkillAction(skill)}
                          >
                            USAR
                          </button>
                          <button
                            type="button"
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent hover:bg-[#1A1A1A] text-gray-400 hover:text-white p-2 rounded-none transition-colors border-none cursor-pointer touch-manipulation"
                            onClick={() => setEditingSkillId(skill.id)}
                            title="Editar Skill"
                          >
                            <Edit2 size={18} />
                          </button>
                        </div>
                      </MotionAccordion>

                      <MotionAccordion isOpen={isEditing}>
                        <div className="skill-details active block">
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
                            placeholder="Custo SM"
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
                              checked={Boolean(skill.needsTest)}
                              onChange={(e) =>
                                updateSkill(
                                  skill.id,
                                  "needsTest",
                                  e.target.checked,
                                )
                              }
                              className="bg-black border-gray-700"
                            />
                            Necessita Teste (Exige Rolar Teste antes de Dano)
                          </label>

                          <div className="flex gap-2.5 mb-2.5">
                            <div className="flex-1">
                              <label className="text-[10px] text-[#888]">
                                Fórmula de Teste
                              </label>
                              <input
                                type="text"
                                className="input-dark mb-0"
                                placeholder="Ex: 2d6+OCU"
                                value={skill.test}
                                onChange={(e) =>
                                  updateSkill(skill.id, "test", e.target.value)
                                }
                              />
                            </div>
                            <div className="flex-1">
                              <label className="text-[10px] text-[#888]">
                                Fórmula de Dano
                              </label>
                              <input
                                type="text"
                                className="input-dark mb-0"
                                placeholder="Ex: 1d8+FS"
                                value={skill.damage}
                                onChange={(e) =>
                                  updateSkill(
                                    skill.id,
                                    "damage",
                                    e.target.value,
                                  )
                                }
                              />
                            </div>
                          </div>

                          <div className="action-btns">
                            <button
                              type="button"
                              className="btn-action test"
                              onClick={() => useSkillRoll(skill, "test")}
                            >
                              TESTE
                            </button>
                            <button
                              type="button"
                              className="btn-action damage"
                              onClick={() => useSkillRoll(skill, "damage")}
                            >
                              DANO
                            </button>
                          </div>
                          <div className="action-btns mt-2.5">
                            <button
                              type="button"
                              className="btn-action bg-[#500]"
                              onClick={() => removeSkill(skill.id)}
                            >
                              EXCLUIR
                            </button>
                            <button
                              type="button"
                              className="btn-action bg-[#1A1A1A]"
                              onClick={() => setEditingSkillId(null)}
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

              {sheet.skills.length < 8 && (
                <button type="button" className="btn-add" onClick={addSkill}>
                  + ADICIONAR SKILL
                </button>
              )}

              {/* TRIBUTO */}
              <div
                className="paper-bar tributo-bar"
                onClick={() => setActiveTributo((p) => !p)}
              >
                <div className="tributo-header">
                  {sheet.tributo.name || "Nome do Tributo"}
                </div>
                <div className="text-sm font-bold">{sheet.tributo.desc}</div>
              </div>

              <MotionAccordion isOpen={activeTributo}>
                <div className="skill-details active block bg-[#1a1a1a] p-4 space-y-2">
                  <div>
                    <label className="block mb-1 text-xs text-[#aaa]">
                      Nome do Tributo
                    </label>
                    <input
                      type="text"
                      className="input-dark"
                      value={sheet.tributo.name}
                      onChange={(e) => updateTributo("name", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-xs text-[#aaa]">
                      Descrição
                    </label>
                    <textarea
                      className="input-dark"
                      rows={2}
                      value={sheet.tributo.desc}
                      onChange={(e) => updateTributo("desc", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-xs text-[#aaa]">
                      Efeito Passivo
                    </label>
                    <textarea
                      className="input-dark"
                      rows={2}
                      value={sheet.tributo.passivo}
                      onChange={(e) => updateTributo("passivo", e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block mb-1 text-xs text-[#aaa]">
                      Efeito Ativo
                    </label>
                    <textarea
                      className="input-dark"
                      rows={2}
                      value={sheet.tributo.ativo}
                      onChange={(e) => updateTributo("ativo", e.target.value)}
                    />
                  </div>
                </div>
              </MotionAccordion>
            </div>
          )}

          {/* RITUAIS */}
          <RitualsSection
            rituals={sheet.rituals}
            capacity={getRitualCapacityState(
              sheet.rituals,
              sheet.variables,
              sheet.profile,
            )}
            resourceLabel="SM"
            activeRitualId={activeRitualId}
            editingRitualId={editingRitualId}
            onToggleRitual={(id) =>
              setActiveRitualId((prev) => (prev === id ? null : id))
            }
            onAddRitual={addRitual}
            onUpdateRitual={updateRitual}
            onRemoveRitual={removeRitual}
            onStartEdit={(id) => {
              setActiveRitualId(id);
              setEditingRitualId(id);
            }}
            onCloseEdit={() => setEditingRitualId(null)}
            onOpenUseModal={(id) => {
              setLastRitualOutcome(null);
              setUseRitualModalId(id);
            }}
            onQuickTest={castRitualTest}
            onQuickDamage={castRitualDamage}
          />

          {/* PDIS */}
          <PdiSection
            pdis={sheet.pdis}
            canEdit={true}
            onToggle={handleTogglePdi}
            onAdd={() => {
              setEditingPdiItem(null);
              setIsPdiModalOpen(true);
            }}
            onEdit={(pdi) => {
              setEditingPdiItem(pdi);
              setIsPdiModalOpen(true);
            }}
            onDelete={handleDeletePdi}
          />
        </div>

        {/* COLUNA DIREITA: TERMINAL DE ROLAGEM, INVENTÁRIO, ANOTAÇÕES, SISTEMA CARNAMAL */}
        <div className="w-full lg:w-[360px] xl:w-[420px] flex flex-col gap-3.5 sm:gap-4 lg:gap-6 shrink-0">
          <div className="section">
            <RollingTerminal
              diceInput={diceInput}
              setDiceInput={setDiceInput}
              onRoll={processManualRoll}
              history={sheet.history}
              historyRef={historyRef}
              isShaking={isShaking}
              title="Terminal de Rolagem"
              isRlMode={false}
            />
          </div>

          <SurvivalInventorySection
            survivalInventory={sheet.survivalInventory}
            isMaster={true}
            masterCatalogItems={survivalCatalogItems}
            onChangeInventory={handleChangeSurvivalInventory}
            onConsumeEffect={handleConsumeSurvivalItem}
            onRollFormula={executeRoll}
          />

          {/* Anotações / Descrição (sincronizado com o card da Biblioteca) */}
          <div className="section">
            <div className="section-title">Anotações & Dossiê</div>
            <textarea
              rows={4}
              value={sheet.notes}
              onChange={(e) =>
                commitSheet((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="Anotações de interpretação, objetivos, segredos ou resumo para o card do Bestiário..."
              className="w-full bg-[#0a0a0e] border border-[#242430] focus:border-[var(--op-red)] p-2.5 text-xs text-zinc-100 placeholder-[#686a7a] outline-none rounded-none resize-y"
            />
          </div>

          {/* Sistema Carnamal */}
          <div className="section">
            <div className="section-title">Sistema Carnamal</div>
            <div className="menu-grid">
              <button
                type="button"
                className="btn-menu"
                onClick={handleExportJson}
              >
                Exportar JSON
              </button>
              <button
                type="button"
                className="btn-menu"
                onClick={() => importInputRef.current?.click()}
              >
                Importar JSON
              </button>
              <button
                type="button"
                className="btn-menu text-amber-400"
                onClick={handleClearHistory}
              >
                {confirmClearHistory ? "CONFIRME" : "Limpar Histórico"}
              </button>
              <button
                type="button"
                className="btn-menu text-red-400"
                onClick={handleResetSheet}
              >
                {confirmResetSheet ? "CONFIRME O RESET" : "Resetar Ficha"}
              </button>
            </div>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportJsonFile}
            />
            {systemFeedback && (
              <div
                className={`mt-2 px-3 py-2 text-xs font-mono border ${
                  systemFeedback.type === "err"
                    ? "bg-red-950/40 border-red-700/50 text-red-300"
                    : "bg-emerald-950/35 border-emerald-600/40 text-emerald-300"
                }`}
              >
                {systemFeedback.text}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAIS 1:1 REUTILIZADOS */}
      <ProfileSelectorModal
        isOpen={isProfileModalOpen}
        currentProfile={activeProfile}
        lv={currentLv}
        variables={numericVariablesMap}
        characterName={sheet.name}
        onSelect={(nextProfile: CharacterProfileId) => {
          commitSheet((prev) => ({
            ...prev,
            profile: nextProfile,
          }));
          setIsProfileModalOpen(false);
        }}
        onClose={() => setIsProfileModalOpen(false)}
      />

      <PdiEditorModal
        isOpen={isPdiModalOpen}
        initialPdi={editingPdiItem}
        targetName={sheet.name || "Player Virtual"}
        onClose={() => {
          setIsPdiModalOpen(false);
          setEditingPdiItem(null);
        }}
        onSave={handleSavePdi}
        onDelete={editingPdiItem ? handleDeletePdi : undefined}
      />

      {activeUseRitual && (
        <UseRitualModal
          ritual={activeUseRitual}
          history={sheet.history}
          lastOutcome={lastRitualOutcome}
          resourceLabel="SM"
          onCastTest={castRitualTest}
          onRollDamage={castRitualDamage}
          onClose={() => setUseRitualModalId(null)}
        />
      )}

      <SurvivalDailyCheckModal
        isOpen={isSurvivalCheckModalOpen}
        survival={sheet.survival}
        pendingCheck={sheet.survival.pendingCheck ?? null}
        lastResult={lastSurvivalRollResult}
        onRoll={handleRollDailySurvivalCheck}
        onClose={() => setIsSurvivalCheckModalOpen(false)}
      />

      <UltimoSuspiroMinigameModal
        isOpen={isUltimoSuspiroModalOpen}
        characterName={sheet.name || "Player Virtual"}
        vit={extractVitAttribute(sheet.variables)}
        maxHp={sheet.hp.max}
        ultimoSuspiro={sheet.ultimoSuspiro}
        onAttemptStart={() => {}}
        onResolve={({ testResult, turnToken }) => {
          const res = applySurvivalTestResult({
            prevUltimoSuspiro: sheet.ultimoSuspiro,
            currentHp: sheet.hp.current,
            maxHp: sheet.hp.max,
            testResult,
            turnToken,
          });
          if (!res.ignored) {
            commitSheet((prev) => ({
              ...prev,
              hp: { ...prev.hp, current: res.nextHp },
              ultimoSuspiro: res.ultimoSuspiro,
            }));
          }
          return {
            appliedHp: res.nextHp,
            nextFailures: res.ultimoSuspiro.failures,
            isDead: res.ultimoSuspiro.status === "dead",
            coinFlipAvailable: res.coinFlipAvailable,
            ignored: res.ignored,
          };
        }}
        onResolveCoinFlip={({ choice, landed }) => {
          const res = resolveLastChanceCoinFlip({
            prevUltimoSuspiro: sheet.ultimoSuspiro,
            choice,
            coinRoller: () => landed,
          });
          if (!res.ignored) {
            commitSheet((prev) => ({
              ...prev,
              hp: {
                ...prev.hp,
                current: res.ultimoSuspiro.status === "dead" ? 0 : prev.hp.current,
              },
              ultimoSuspiro: res.ultimoSuspiro,
            }));
          }
          return {
            coinFlip: res.coinFlip,
            won: res.won,
            nextFailures: res.ultimoSuspiro.failures,
            isDead: res.ultimoSuspiro.status === "dead",
            ignored: res.ignored,
          };
        }}
        onClose={() => setIsUltimoSuspiroModalOpen(false)}
      />

      {/* MODAL DE CONFIRMAÇÃO DE EXCLUSÃO */}
      {showDeleteModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-mono"
            onClick={() => !isDeleting && setShowDeleteModal(false)}
          >
            <div
              className="w-full max-w-md bg-[#0c0c10] border border-[#8f171c] p-5 space-y-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-red-950/60 border border-red-700/60 flex items-center justify-center text-red-400 shrink-0">
                  <Trash2 size={18} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Excluir Player Virtual?
                  </h3>
                  <p className="text-xs text-[#9b9caa] mt-1 leading-relaxed">
                    A ficha de{" "}
                    <strong className="text-white">{sheet.name}</strong> será
                    removida permanentemente da Biblioteca. Exemplares já
                    invocados na sessão permanecem intactos.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#1e1e28]">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setShowDeleteModal(false)}
                  className="min-h-[42px] px-4 bg-[#14141e] hover:bg-[#1d1d2a] border border-[#2a2a38] text-xs text-zinc-200 uppercase tracking-wider cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => void onDeleteConfirm(latestDraftRef.current)}
                  data-testid="virtual-player-confirm-delete-btn"
                  className="min-h-[42px] px-4 bg-[#8f171c] hover:bg-[#b52a30] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {isDeleting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <RefreshCw size={13} className="hidden" />
                  )}
                  <span>Excluir Permanentemente</span>
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
