import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Cloud,
  Edit2,
  Flame,
  Heart,
  Brain,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import {
  MaskDefinition,
  MaskExclusiveSkill,
  ResolvedMaskLibraryRefs,
} from "../types/masks";
import type {
  MasterLibraryItem,
  MasterLibraryRitualItem,
  MasterLibrarySkillData,
  MasterLibrarySkillItem,
} from "../types/masterLibrary";
import type { MasksActionResult } from "../services/useMasksSync";
import {
  cloneMaskStatModifiers,
  createEmptyMaskDraft,
  createEmptyMaskExclusiveSkill,
  formatMaskModifierBadge,
  resolveActiveMaskRituals,
  resolveActiveMaskSkills,
  sanitizeModifierValue,
} from "../utils/masks";
import {
  DEMOLOGIA_STAT_KEYS,
  DEMOLOGIA_STAT_LABELS,
  DemologiaStatKey,
  PdiDiceValue,
  VALID_PDI_DICE,
  formatPdiModifierChips,
} from "../utils/pdi";
import maskPaperBloodUrl from "../assets/images/mask_paper_blood_stain_1797391663260.jpg";
import {
  createDefaultRitual,
  normalizeRitualAffiliations,
  normalizeRitualCost,
  normalizeRitualDifficulty,
  normalizeRitualLevel,
  type RitualItem,
} from "../utils/rituals";
import { MaskTabIcon } from "./MaskIcons";
import { RitualFormFields, SkillFormFields } from "./MasterLibraryFormFields";
import { RitualAffiliationTag } from "./RitualsSection";
import {
  CLINICAL_EASE,
  MotionModalBackdrop,
  MotionSheetPanel,
} from "./MotionPrimitives";

export interface MasterMasksPlayerTarget {
  id: string;
  name?: string;
  maskState?: { activeMaskId?: string | null };
}

export interface MasterMasksViewProps {
  masks: MaskDefinition[];
  libraryRefs: ResolvedMaskLibraryRefs;
  libraryItems: MasterLibraryItem[];
  players: MasterMasksPlayerTarget[];
  syncStatus: "synced" | "syncing" | "offline";
  syncError: string | null;
  onSaveMask: (mask: MaskDefinition) => Promise<MasksActionResult>;
  onDeleteMask: (maskId: string) => Promise<MasksActionResult>;
}

type EditorTab = "geral" | "rituais" | "skills";

export const MasterMasksView: React.FC<MasterMasksViewProps> = ({
  masks,
  libraryRefs,
  libraryItems,
  players,
  syncStatus,
  syncError,
  onSaveMask,
  onDeleteMask,
}) => {
  const [search, setSearch] = useState("");
  const [editingMask, setEditingMask] = useState<MaskDefinition | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>("geral");
  const [isSaving, setIsSaving] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);

  // Nested inline editors for custom rituals / exclusive skills inside the mask editor
  const [expandedCustomRitualId, setExpandedCustomRitualId] = useState<number | null>(
    null,
  );
  const [expandedExclusiveSkillId, setExpandedExclusiveSkillId] = useState<string | null>(
    null,
  );

  const libraryRituals = useMemo(
    () =>
      libraryItems.filter(
        (item): item is MasterLibraryRitualItem => item.type === "ritual",
      ),
    [libraryItems],
  );

  const librarySkills = useMemo(
    () =>
      libraryItems.filter(
        (item): item is MasterLibrarySkillItem => item.type === "skill",
      ),
    [libraryItems],
  );

  const filteredMasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return masks;
    return masks.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.killerIntent.toLowerCase().includes(q),
    );
  }, [masks, search]);

  const activeWearersByMask = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const p of players) {
      const activeId = p?.maskState?.activeMaskId;
      if (!activeId) continue;
      const list = map.get(activeId) || [];
      list.push(p.name || p.id.slice(0, 6));
      map.set(activeId, list);
    }
    return map;
  }, [players]);

  const openCreateModal = () => {
    setFeedback(null);
    setEditorError(null);
    setEditorTab("geral");
    setExpandedCustomRitualId(null);
    setExpandedExclusiveSkillId(null);
    setEditingMask(createEmptyMaskDraft());
  };

  const openEditModal = (mask: MaskDefinition) => {
    setFeedback(null);
    setEditorError(null);
    setEditorTab("geral");
    setExpandedCustomRitualId(null);
    setExpandedExclusiveSkillId(null);
    setEditingMask({
      ...mask,
      statModifiers: cloneMaskStatModifiers(mask.statModifiers),
      ritualLibraryIds: [...mask.ritualLibraryIds],
      customRituals: mask.customRituals.map((r) => ({
        ...r,
        affiliations: [...r.affiliations],
      })),
      skillLibraryIds: [...mask.skillLibraryIds],
      exclusiveSkills: mask.exclusiveSkills.map((s) => ({ ...s })),
      librarySkillSmCosts: { ...mask.librarySkillSmCosts },
      libraryRitualSmCosts: { ...mask.libraryRitualSmCosts },
      assignedPlayerIds: [...mask.assignedPlayerIds],
    });
  };

  const updateMaskStatModifierField = (
    stat: DemologiaStatKey,
    field: "buffDice" | "debuffDice" | "buffFlat" | "debuffFlat",
    rawVal: string,
  ) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      const nextMods = cloneMaskStatModifiers(prev.statModifiers);
      const current = { ...(nextMods[stat] || {}) };

      if (field === "buffDice" || field === "debuffDice") {
        const cleanDie = rawVal as PdiDiceValue;
        if (cleanDie) {
          current[field] = cleanDie;
        } else {
          delete current[field];
        }
      } else {
        const parsed = parseInt(rawVal, 10);
        const cleanNum =
          Number.isFinite(parsed) && parsed > 0 ? Math.min(99, parsed) : 0;
        if (cleanNum > 0) {
          current[field] = cleanNum;
        } else {
          delete current[field];
        }
      }

      if (
        current.buffDice ||
        current.debuffDice ||
        (current.buffFlat && current.buffFlat > 0) ||
        (current.debuffFlat && current.debuffFlat > 0)
      ) {
        nextMods[stat] = current;
      } else {
        delete nextMods[stat];
      }

      return { ...prev, statModifiers: nextMods };
    });
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMask || isSaving) return;
    setEditorError(null);

    if (!editingMask.name.trim()) {
      setEditorTab("geral");
      setEditorError("Informe o nome da máscara antes de salvar.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await onSaveMask(editingMask);
      if (!res.ok) {
        setEditorError(res.error || "Falha ao salvar máscara.");
        return;
      }
      setFeedback({
        type: "success",
        text: `Máscara "${res.mask?.name || editingMask.name}" salva e sincronizada para os jogadores.`,
      });
      setEditingMask(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async (mask: MaskDefinition) => {
    setConfirmDeleteId(null);
    const res = await onDeleteMask(mask.id);
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error || "Não foi possível excluir a máscara.",
      });
      return;
    }
    setFeedback({
      type: "info",
      text: `Máscara "${mask.name}" removida do catálogo.`,
    });
  };

  const toggleLibraryRitualRef = (libId: string) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      const exists = prev.ritualLibraryIds.includes(libId);
      const nextIds = exists
        ? prev.ritualLibraryIds.filter((id) => id !== libId)
        : [...prev.ritualLibraryIds, libId];
      const nextOverrides = { ...prev.libraryRitualSmCosts };
      if (exists) delete nextOverrides[libId];
      return {
        ...prev,
        ritualLibraryIds: nextIds,
        libraryRitualSmCosts: nextOverrides,
      };
    });
  };

  const toggleLibrarySkillRef = (libId: string, defaultCost: number) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      const exists = prev.skillLibraryIds.includes(libId);
      const nextIds = exists
        ? prev.skillLibraryIds.filter((id) => id !== libId)
        : [...prev.skillLibraryIds, libId];
      const nextOverrides = { ...prev.librarySkillSmCosts };
      if (exists) {
        delete nextOverrides[libId];
      } else if (nextOverrides[libId] === undefined) {
        nextOverrides[libId] = Math.max(0, Math.round(Number(defaultCost) || 0));
      }
      return {
        ...prev,
        skillLibraryIds: nextIds,
        librarySkillSmCosts: nextOverrides,
      };
    });
  };

  const addCustomRitualToMask = () => {
    const newId = Date.now();
    const draft = createDefaultRitual(newId);
    setEditingMask((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        customRituals: [...prev.customRituals, draft],
      };
    });
    setExpandedCustomRitualId(newId);
  };

  const updateCustomRitual = <K extends keyof RitualItem>(
    ritualId: number,
    field: K,
    val: RitualItem[K] | string,
  ) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        customRituals: prev.customRituals.map((r) => {
          if (r.id !== ritualId) return r;
          if (field === "level") return { ...r, level: normalizeRitualLevel(val) };
          if (field === "difficulty")
            return { ...r, difficulty: normalizeRitualDifficulty(val, 0) };
          if (field === "cost") return { ...r, cost: normalizeRitualCost(val) };
          if (field === "affiliations")
            return { ...r, affiliations: normalizeRitualAffiliations(val) };
          if (field === "needsTest") return { ...r, needsTest: Boolean(val) };
          return { ...r, [field]: val };
        }),
      };
    });
  };

  const removeCustomRitual = (ritualId: number) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        customRituals: prev.customRituals.filter((r) => r.id !== ritualId),
      };
    });
    setExpandedCustomRitualId((curr) => (curr === ritualId ? null : curr));
  };

  const addExclusiveSkillToMask = () => {
    const draft = createEmptyMaskExclusiveSkill();
    setEditingMask((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exclusiveSkills: [...prev.exclusiveSkills, draft],
      };
    });
    setExpandedExclusiveSkillId(draft.id);
  };

  const updateExclusiveSkill = <K extends keyof MasterLibrarySkillData>(
    skillId: string,
    field: K,
    val: MasterLibrarySkillData[K] | string | number | boolean,
  ) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exclusiveSkills: prev.exclusiveSkills.map((s) => {
          if (s.id !== skillId) return s;
          if (field === "cost") {
            const n = Number(val);
            return {
              ...s,
              cost: Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0,
            };
          }
          if (field === "needsTest") {
            return { ...s, needsTest: Boolean(val) };
          }
          return { ...s, [field]: val } as MaskExclusiveSkill;
        }),
      };
    });
  };

  const removeExclusiveSkill = (skillId: string) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        exclusiveSkills: prev.exclusiveSkills.filter((s) => s.id !== skillId),
      };
    });
    setExpandedExclusiveSkillId((curr) => (curr === skillId ? null : curr));
  };

  const toggleAssignedPlayer = (playerId: string) => {
    setEditingMask((prev) => {
      if (!prev) return prev;
      const exists = prev.assignedPlayerIds.includes(playerId);
      return {
        ...prev,
        assignedPlayerIds: exists
          ? prev.assignedPlayerIds.filter((id) => id !== playerId)
          : [...prev.assignedPlayerIds, playerId],
      };
    });
  };

  return (
    <div
      className="w-full max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 font-mono space-y-4 my-4"
      data-testid="master-masks-view"
    >
      {/* Header bar */}
      <div className="bg-[#0c0c10] border border-[#202028] border-t-2 border-t-[var(--op-red)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] uppercase tracking-[0.2em] text-[#8e90a0]">
            <span>Identidades Assassinas · Carnamal</span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span
              className={`inline-flex items-center gap-1 ${
                syncStatus === "synced"
                  ? "text-emerald-400"
                  : syncStatus === "syncing"
                    ? "text-amber-300"
                    : "text-zinc-500"
              }`}
            >
              <Cloud size={11} />
              {syncStatus === "synced"
                ? "Sincronizado"
                : syncStatus === "syncing"
                  ? "Sincronizando"
                  : "Local"}
            </span>
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <MaskTabIcon size={18} className="text-[var(--op-red-bright)] shrink-0" />
            <h2 className="text-base sm:text-lg font-bold text-white uppercase tracking-wider truncate">
              Máscaras
            </h2>
            <span className="text-[11px] text-[#9b9caa] tabular-nums shrink-0">
              {masks.length} registrada{masks.length === 1 ? "" : "s"}
            </span>
          </div>
        </div>

        <button
          type="button"
          data-testid="create-mask-btn"
          onClick={openCreateModal}
          className="min-h-[44px] px-4 bg-[var(--op-red)] hover:bg-[var(--op-red-bright)] text-white border border-[#ff8085]/40 text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors touch-manipulation shrink-0 rounded-none"
        >
          <Plus size={15} />
          <span>Nova Máscara</span>
        </button>
      </div>

      {/* Feedback & sync alerts */}
      <AnimatePresence initial={false}>
        {(feedback || syncError) && (
          <motion.div
            key={feedback?.text || syncError || "mask-msg"}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15, ease: CLINICAL_EASE }}
            role={feedback?.type === "error" || syncError ? "alert" : "status"}
            className={`px-3.5 py-2.5 text-xs border flex items-center justify-between gap-2 ${
              feedback?.type === "error" || (!feedback && syncError)
                ? "bg-red-950/45 border-red-700/60 text-red-300"
                : feedback?.type === "success"
                  ? "bg-emerald-950/40 border-emerald-600/50 text-emerald-300"
                  : "bg-[#13131b] border-[#282834] text-[#c8c9d6]"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {feedback?.type === "error" || (!feedback && syncError) ? (
                <AlertTriangle size={14} className="shrink-0 text-red-400" />
              ) : (
                <CheckCircle2
                  size={14}
                  className={`shrink-0 ${
                    feedback?.type === "success"
                      ? "text-emerald-400"
                      : "text-[#8a8b99]"
                  }`}
                />
              )}
              <span className="break-words">{feedback?.text || syncError}</span>
            </div>
            {feedback && (
              <button
                type="button"
                onClick={() => setFeedback(null)}
                aria-label="Fechar aviso"
                className="p-1 text-current opacity-70 hover:opacity-100 cursor-pointer shrink-0"
              >
                <X size={14} />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search bar */}
      <div className="bg-[#0c0c10] border border-[#202028] p-3">
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#727282] pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar máscaras por nome, descrição ou intenção assassina..."
            aria-label="Pesquisar máscaras"
            className="w-full min-h-[42px] bg-[#13131b] border border-[#262632] focus:border-[var(--op-red-bright)] pl-9 pr-9 py-2 text-xs text-white placeholder-[#6e7080] outline-none rounded-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpar busca"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#727282] hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Masks grid */}
      {filteredMasks.length === 0 ? (
        <div className="bg-[#0c0c10] border border-dashed border-[#2a2a38] p-8 text-center space-y-3">
          <div className="w-12 h-12 mx-auto bg-[#160a0d] border border-[#8f171c]/50 flex items-center justify-center text-[var(--op-red-bright)]">
            <MaskTabIcon size={24} />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              {masks.length === 0
                ? "Nenhuma Máscara Criada"
                : "Nenhuma Máscara Encontrada"}
            </h3>
            <p className="text-xs text-[#8a8b99] max-w-md mx-auto">
              {masks.length === 0
                ? "Crie máscaras assassinas com intenção própria, modificadores de HP/SM, rituais padrões e skills exclusivas com custo em SM."
                : "Tente ajustar o termo de busca."}
            </p>
          </div>
          {masks.length === 0 && (
            <button
              type="button"
              onClick={openCreateModal}
              className="min-h-[44px] px-4 bg-[var(--op-red)] hover:bg-[var(--op-red-bright)] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Criar Primeira Máscara</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredMasks.map((mask) => {
            const resolvedRituals = resolveActiveMaskRituals(
              mask,
              libraryRefs,
              libraryItems,
            );
            const resolvedSkills = resolveActiveMaskSkills(
              mask,
              libraryRefs,
              libraryItems,
            );
            const hpModLabel = formatMaskModifierBadge("HP", mask.hpModifier);
            const smModLabel = formatMaskModifierBadge("SM", mask.smModifier);
            const activeWearers = activeWearersByMask.get(mask.id) || [];
            const isConfirming = confirmDeleteId === mask.id;

            return (
              <div
                key={mask.id}
                data-testid={`master-mask-card-${mask.id}`}
                className="bg-[#0c0c10] border border-[#22222e] hover:border-[#3c3c4e] p-4 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-3">
                  {/* Top row: Title + Active wearers */}
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-white uppercase tracking-wider truncate">
                          {mask.name}
                        </h3>
                        <span className="text-[10px] uppercase tracking-wider text-[#9b9caa]">
                          {mask.availabilityMode === "assigned"
                            ? `${mask.assignedPlayerIds.length} jogador(es)`
                            : "Todos os jogadores"}
                        </span>
                      </div>

                      {mask.description && (
                        <p className="text-xs text-[#b4b5c2] leading-snug line-clamp-2">
                          {mask.description}
                        </p>
                      )}

                      {mask.killerIntent && (
                        <p className="text-[11px] text-[#e09aa0] italic leading-snug line-clamp-2">
                          Intenção Assassina: {mask.killerIntent}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Quiet typographic metadata line */}
                  <div className="pt-2 border-t border-[#1b1b26] flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#9b9caa] tabular-nums">
                    <span className={hpModLabel ? "text-red-300 font-bold" : undefined}>
                      {hpModLabel || "HP +0"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={smModLabel ? "text-purple-300 font-bold" : undefined}>
                      {smModLabel || "SM +0"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {resolvedRituals.length} ritual{resolvedRituals.length === 1 ? "" : "is"} (SM)
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {resolvedSkills.length} skill{resolvedSkills.length === 1 ? "" : "s"} (SM)
                    </span>
                  </div>

                  {(() => {
                    const statChips = formatPdiModifierChips(mask.statModifiers);
                    if (statChips.length === 0) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10px] font-mono font-bold uppercase tracking-wider tabular-nums">
                        {statChips.map((chip, cIdx) => (
                          <span
                            key={`${mask.id}_${chip.stat}_${chip.type}_${cIdx}`}
                            className={
                              chip.type === "buff"
                                ? "text-emerald-300"
                                : "text-red-300"
                            }
                          >
                            {chip.label}
                          </span>
                        ))}
                      </div>
                    );
                  })()}

                  {activeWearers.length > 0 && (
                    <div className="px-2.5 py-1.5 bg-[#1b090d] border border-[#6e151d] text-[11px] text-[#ff9aa0]">
                      Ativa agora em: <strong>{activeWearers.join(", ")}</strong>
                    </div>
                  )}
                </div>

                {/* Actions */}
                {isConfirming ? (
                  <div className="pt-2.5 border-t border-[#1f1f2a] flex items-center justify-between gap-2 text-xs">
                    <span className="text-amber-300">
                      Excluir esta máscara permanentemente?
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-testid={`confirm-delete-mask-${mask.id}`}
                        onClick={() => handleConfirmDelete(mask)}
                        className="min-h-[38px] px-3 bg-[#7f1d1d] hover:bg-[#991b1b] text-white font-bold uppercase cursor-pointer"
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-3 bg-[#16161f] border border-[#282834] text-[#b4b5c2] uppercase cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pt-2.5 border-t border-[#1a1a24] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      data-testid={`edit-mask-btn-${mask.id}`}
                      onClick={() => openEditModal(mask)}
                      className="min-h-[40px] px-3 bg-[#14141c] hover:bg-[#1e1e2a] border border-[#2a2a38] text-[#dedfe8] hover:text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer touch-manipulation"
                    >
                      <Edit2 size={13} />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`delete-mask-btn-${mask.id}`}
                      onClick={() => setConfirmDeleteId(mask.id)}
                      aria-label={`Excluir máscara ${mask.name}`}
                      className="min-w-[40px] min-h-[40px] bg-[#160b0d] hover:bg-[#2a1015] border border-[#4a1820] text-red-400 hover:text-red-300 flex items-center justify-center cursor-pointer touch-manipulation"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Mask Modal */}
      <AnimatePresence>
        {editingMask && (
          <MotionModalBackdrop
            className="fixed inset-0 z-[380] flex items-end sm:items-center justify-center p-0 sm:p-4 font-mono"
            onClick={() => {
              if (!isSaving) setEditingMask(null);
            }}
          >
            <MotionSheetPanel
              role="dialog"
              aria-modal="true"
              aria-labelledby="mask-editor-modal-title"
              data-testid="mask-editor-modal"
              className="w-full sm:max-w-3xl max-h-[92dvh] bg-[#0c0c10] border-t sm:border border-[#2b2b38] rounded-none shadow-[0_24px_75px_rgba(0,0,0,0.95)] flex flex-col min-h-0 overflow-hidden"
              style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-[2px] w-full bg-[var(--op-red)] shrink-0" />

              {/* Modal header */}
              <div className="px-4 sm:px-5 py-3.5 bg-[#101016] border-b border-[#202028] flex items-center justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <h3
                    id="mask-editor-modal-title"
                    className="text-sm font-bold text-white uppercase tracking-wider truncate"
                  >
                    {masks.some((m) => m.id === editingMask.id)
                      ? `Editar Máscara · ${editingMask.name || "Sem Nome"}`
                      : "Nova Máscara — Carnamal"}
                  </h3>
                  <p className="text-[11px] text-[#8c8d9c] mt-0.5 truncate">
                    Salva no banco e sincronizada para os jogadores.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setEditingMask(null)}
                  aria-label="Fechar editor de máscara"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8a8a98] hover:text-white hover:bg-white/[0.05] cursor-pointer touch-manipulation shrink-0"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Editor section tabs */}
              <div
                role="tablist"
                className="grid grid-cols-3 bg-[#0e0e14] border-b border-[#202028] p-1 gap-1 shrink-0"
              >
                {(
                  [
                    { id: "geral", label: "Identidade & Atributos", icon: MaskTabIcon },
                    {
                      id: "rituais",
                      label: `Rituais (${editingMask.ritualLibraryIds.length + editingMask.customRituals.length})`,
                      icon: Flame,
                    },
                    {
                      id: "skills",
                      label: `Skills (${editingMask.skillLibraryIds.length + editingMask.exclusiveSkills.length})`,
                      icon: Sparkles,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = editorTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`mask-editor-tab-${tab.id}`}
                      onClick={() => setEditorTab(tab.id)}
                      className={`min-h-[42px] px-2 text-[11px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 border transition-colors cursor-pointer touch-manipulation ${
                        active
                          ? "bg-[#1a0b0e] border-[#8f171c] text-white"
                          : "bg-transparent border-transparent text-[#8c8d9c] hover:text-white hover:bg-[#14141d]"
                      }`}
                    >
                      <Icon size={13} className="shrink-0 text-[var(--op-red-bright)]" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={handleSaveEditor}
                className="flex flex-col flex-1 min-h-0 overflow-hidden"
              >
                <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-5">
                  {/* TAB 1: GERAL */}
                  {editorTab === "geral" && (
                    <>
                      {/* Live preview of blood-stained document button */}
                      <div className="space-y-1.5">
                        <span className="block text-[10px] uppercase tracking-wider text-[#9a9ba8]">
                          Prévia do Botão na Ficha
                        </span>
                        <div className="mask-document-card px-3 py-2 flex items-center justify-between gap-2.5">
                          <img
                            src={maskPaperBloodUrl}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none opacity-88"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 pointer-events-none"
                            style={{
                              background:
                                "linear-gradient(90deg, rgba(232,222,205,0.44) 0%, rgba(240,232,217,0.72) 28%, rgba(240,232,217,0.68) 72%, rgba(224,212,194,0.38) 100%)",
                            }}
                          />
                          <div className="relative z-10 min-w-0 flex-1">
                            <div className="font-serif text-[17px] sm:text-[19px] font-black uppercase tracking-wide text-[#070608] leading-none truncate">
                              {editingMask.name.trim() || "NOME DA MÁSCARA"}
                            </div>
                            {editingMask.description.trim() && (
                              <div className="mt-0.5 text-[11px] text-[#221a18] leading-tight line-clamp-1">
                                {editingMask.description}
                              </div>
                            )}
                          </div>
                          <div className="relative z-10 shrink-0 min-w-[68px] h-[40px] px-3 bg-[#4b0a16] border-2 border-[#1c0408] text-[#d5c5c8] font-serif text-xs font-black uppercase tracking-widest flex items-center justify-center">
                            OFF
                          </div>
                        </div>
                      </div>

                      {/* Nome + Descrição + Intenção Assassina */}
                      <div className="space-y-3">
                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-[#9a9ba8] mb-1">
                            Nome da Máscara *
                          </label>
                          <input
                            type="text"
                            maxLength={80}
                            required
                            data-testid="mask-input-name"
                            value={editingMask.name}
                            onChange={(e) =>
                              setEditingMask((p) =>
                                p ? { ...p, name: e.target.value } : p,
                              )
                            }
                            placeholder="Ex: MULTILADOR"
                            className="input-dark mb-0"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-[#9a9ba8] mb-1">
                            Descrição
                          </label>
                          <textarea
                            rows={2}
                            maxLength={600}
                            data-testid="mask-input-description"
                            value={editingMask.description}
                            onChange={(e) =>
                              setEditingMask((p) =>
                                p ? { ...p, description: e.target.value } : p,
                              )
                            }
                            placeholder="Aparência, história e breve resumo exibido no botão da ficha..."
                            className="input-dark mb-0"
                          />
                        </div>

                        <div>
                          <label className="block text-[10px] uppercase tracking-wider text-[#9a9ba8] mb-1">
                            Intenção Assassina (Personalidade, Comportamento e Presença)
                          </label>
                          <textarea
                            rows={3}
                            maxLength={600}
                            data-testid="mask-input-intent"
                            value={editingMask.killerIntent}
                            onChange={(e) =>
                              setEditingMask((p) =>
                                p ? { ...p, killerIntent: e.target.value } : p,
                              )
                            }
                            placeholder="Como a máscara pensa, age, fala e altera a presença do portador ao ser vestida..."
                            className="input-dark mb-0"
                          />
                        </div>
                      </div>

                      {/* Modificadores de HP e SM */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div className="bg-[#111118] border border-[#242432] p-3 space-y-2">
                          <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-red-300">
                            <Heart size={13} />
                            <span>Modificador de HP</span>
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMask((p) =>
                                  p
                                    ? {
                                        ...p,
                                        hpModifier: sanitizeModifierValue(
                                          p.hpModifier - 5,
                                        ),
                                      }
                                    : p,
                                )
                              }
                              className="min-w-[40px] min-h-[42px] bg-[#1a0b0e] border border-[#4a1820] text-red-300 text-xs font-bold cursor-pointer"
                            >
                              -5
                            </button>
                            <input
                              type="number"
                              data-testid="mask-input-hp-mod"
                              value={editingMask.hpModifier}
                              onChange={(e) =>
                                setEditingMask((p) =>
                                  p
                                    ? {
                                        ...p,
                                        hpModifier: sanitizeModifierValue(
                                          e.target.value,
                                        ),
                                      }
                                    : p,
                                )
                              }
                              aria-label="Modificador de HP da Máscara"
                              className="input-dark mb-0 text-center tabular-nums font-bold"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMask((p) =>
                                  p
                                    ? {
                                        ...p,
                                        hpModifier: sanitizeModifierValue(
                                          p.hpModifier + 5,
                                        ),
                                      }
                                    : p,
                                )
                              }
                              className="min-w-[40px] min-h-[42px] bg-[#102019] border border-emerald-800/70 text-emerald-300 text-xs font-bold cursor-pointer"
                            >
                              +5
                            </button>
                          </div>
                          <p className="text-[10px] text-[#7e8090]">
                            Aplicado automaticamente ao ativar e revertido ao desativar.
                          </p>
                        </div>

                        <div className="bg-[#111118] border border-[#242432] p-3 space-y-2">
                          <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-purple-300">
                            <Brain size={13} />
                            <span>Modificador de SM</span>
                          </label>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMask((p) =>
                                  p
                                    ? {
                                        ...p,
                                        smModifier: sanitizeModifierValue(
                                          p.smModifier - 5,
                                        ),
                                      }
                                    : p,
                                )
                              }
                              className="min-w-[40px] min-h-[42px] bg-[#1a0b0e] border border-[#4a1820] text-red-300 text-xs font-bold cursor-pointer"
                            >
                              -5
                            </button>
                            <input
                              type="number"
                              data-testid="mask-input-sm-mod"
                              value={editingMask.smModifier}
                              onChange={(e) =>
                                setEditingMask((p) =>
                                  p
                                    ? {
                                        ...p,
                                        smModifier: sanitizeModifierValue(
                                          e.target.value,
                                        ),
                                      }
                                    : p,
                                )
                              }
                              aria-label="Modificador de SM da Máscara"
                              className="input-dark mb-0 text-center tabular-nums font-bold"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMask((p) =>
                                  p
                                    ? {
                                        ...p,
                                        smModifier: sanitizeModifierValue(
                                          p.smModifier + 5,
                                        ),
                                      }
                                    : p,
                                )
                              }
                              className="min-w-[40px] min-h-[42px] bg-[#102019] border border-emerald-800/70 text-emerald-300 text-xs font-bold cursor-pointer"
                            >
                              +5
                            </button>
                          </div>
                          <p className="text-[10px] text-[#7e8090]">
                            Suporta valores positivos ou negativos sem alterar a base original.
                          </p>
                        </div>
                      </div>

                      {/* Buffs / Debuffs nos Atributos (igual Perícias / PDIs) */}
                      <div
                        className="border border-[#242432] bg-[#0c0c12]"
                        data-testid="mask-stat-modifiers-editor"
                      >
                        <div className="px-3 py-2 bg-[#111119] border-b border-[#1f1f2b] flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase tracking-widest text-[#d2d3e0] font-bold">
                            Buffs de Atributos (Igual Perícias / PDIs)
                          </span>
                          <span className="text-[10px] font-mono text-[#7c7d8e]">
                            Aplicados nas rolagens enquanto a máscara estiver ativa
                          </span>
                        </div>

                        <div className="hidden sm:grid sm:grid-cols-[112px_1fr_1fr_76px_76px] gap-2 px-3 py-1.5 bg-[#0a0a10] border-b border-[#191924] text-[10px] font-mono uppercase tracking-wider text-[#6b6c7e]">
                          <span>Atributo</span>
                          <span className="text-emerald-400/90">Buff Dado</span>
                          <span className="text-red-400/90">Debuff Dado</span>
                          <span className="text-emerald-400/90 text-center">Buff +</span>
                          <span className="text-red-400/90 text-center">Debuff -</span>
                        </div>

                        <div className="divide-y divide-[#181822]">
                          {DEMOLOGIA_STAT_KEYS.map((stat) => {
                            const row = editingMask.statModifiers?.[stat] || {};
                            const buffDice = row.buffDice || "";
                            const debuffDice = row.debuffDice || "";
                            const buffFlat =
                              row.buffFlat && row.buffFlat > 0 ? String(row.buffFlat) : "";
                            const debuffFlat =
                              row.debuffFlat && row.debuffFlat > 0
                                ? String(row.debuffFlat)
                                : "";
                            const hasAny =
                              Boolean(buffDice) ||
                              Boolean(debuffDice) ||
                              Number(buffFlat) > 0 ||
                              Number(debuffFlat) > 0;

                            return (
                              <div
                                key={stat}
                                className={`p-3 sm:px-3 sm:py-2 grid grid-cols-1 sm:grid-cols-[112px_1fr_1fr_76px_76px] gap-2 sm:items-center ${
                                  hasAny ? "bg-[#12121b]" : ""
                                }`}
                              >
                                <div className="flex items-center justify-between sm:block">
                                  <div className="flex items-baseline gap-1.5 sm:flex-col sm:gap-0">
                                    <span className="font-mono text-xs font-bold text-white tracking-wider">
                                      {stat}
                                    </span>
                                    <span className="text-[10px] text-[#757688]">
                                      {DEMOLOGIA_STAT_LABELS[stat]}
                                    </span>
                                  </div>
                                  {hasAny && (
                                    <span className="sm:hidden text-[10px] font-mono text-[#9ca3af] uppercase">
                                      Ativo
                                    </span>
                                  )}
                                </div>

                                <div className="grid grid-cols-2 gap-2 sm:contents">
                                  <div>
                                    <span className="sm:hidden block text-[9px] font-mono uppercase text-emerald-400/80 mb-0.5">
                                      Buff Dado
                                    </span>
                                    <select
                                      aria-label={`${stat} Buff Dado da Máscara`}
                                      data-testid={`mask-stat-${stat}-buffDice`}
                                      value={buffDice}
                                      onChange={(e) =>
                                        updateMaskStatModifierField(
                                          stat,
                                          "buffDice",
                                          e.target.value,
                                        )
                                      }
                                      className={`w-full min-h-[40px] sm:min-h-[36px] bg-[#09090e] border outline-none px-2 py-1 text-xs font-mono rounded-none ${
                                        buffDice
                                          ? "border-emerald-700/70 text-emerald-300"
                                          : "border-[#232330] text-[#9ca3af]"
                                      }`}
                                    >
                                      {VALID_PDI_DICE.map((die) => (
                                        <option key={die || "none"} value={die}>
                                          {die ? `+${die.toUpperCase()}` : "—"}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <span className="sm:hidden block text-[9px] font-mono uppercase text-red-400/80 mb-0.5">
                                      Debuff Dado
                                    </span>
                                    <select
                                      aria-label={`${stat} Debuff Dado da Máscara`}
                                      data-testid={`mask-stat-${stat}-debuffDice`}
                                      value={debuffDice}
                                      onChange={(e) =>
                                        updateMaskStatModifierField(
                                          stat,
                                          "debuffDice",
                                          e.target.value,
                                        )
                                      }
                                      className={`w-full min-h-[40px] sm:min-h-[36px] bg-[#09090e] border outline-none px-2 py-1 text-xs font-mono rounded-none ${
                                        debuffDice
                                          ? "border-[#8f171c] text-red-300"
                                          : "border-[#232330] text-[#9ca3af]"
                                      }`}
                                    >
                                      {VALID_PDI_DICE.map((die) => (
                                        <option key={die || "none"} value={die}>
                                          {die ? `-${die.toUpperCase()}` : "—"}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <span className="sm:hidden block text-[9px] font-mono uppercase text-emerald-400/80 mb-0.5">
                                      Buff Fixo (+)
                                    </span>
                                    <input
                                      aria-label={`${stat} Buff Fixo da Máscara`}
                                      data-testid={`mask-stat-${stat}-buffFlat`}
                                      type="number"
                                      min={0}
                                      max={99}
                                      inputMode="numeric"
                                      value={buffFlat}
                                      onChange={(e) =>
                                        updateMaskStatModifierField(
                                          stat,
                                          "buffFlat",
                                          e.target.value,
                                        )
                                      }
                                      placeholder="0"
                                      className={`w-full min-h-[40px] sm:min-h-[36px] bg-[#09090e] border outline-none px-2 py-1 text-xs font-mono text-center tabular-nums rounded-none ${
                                        Number(buffFlat) > 0
                                          ? "border-emerald-700/70 text-emerald-300"
                                          : "border-[#232330] text-[#9ca3af]"
                                      }`}
                                    />
                                  </div>

                                  <div>
                                    <span className="sm:hidden block text-[9px] font-mono uppercase text-red-400/80 mb-0.5">
                                      Debuff Fixo (-)
                                    </span>
                                    <input
                                      aria-label={`${stat} Debuff Fixo da Máscara`}
                                      data-testid={`mask-stat-${stat}-debuffFlat`}
                                      type="number"
                                      min={0}
                                      max={99}
                                      inputMode="numeric"
                                      value={debuffFlat}
                                      onChange={(e) =>
                                        updateMaskStatModifierField(
                                          stat,
                                          "debuffFlat",
                                          e.target.value,
                                        )
                                      }
                                      placeholder="0"
                                      className={`w-full min-h-[40px] sm:min-h-[36px] bg-[#09090e] border outline-none px-2 py-1 text-xs font-mono text-center tabular-nums rounded-none ${
                                        Number(debuffFlat) > 0
                                          ? "border-[#8f171c] text-red-300"
                                          : "border-[#232330] text-[#9ca3af]"
                                      }`}
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Disponibilidade aos jogadores */}
                      <div className="bg-[#111118] border border-[#242432] p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white">
                            <Users size={13} className="text-[var(--op-red-bright)]" />
                            <span>Disponibilidade nas Fichas</span>
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMask((p) =>
                                  p ? { ...p, availabilityMode: "all" } : p,
                                )
                              }
                              className={`min-h-[34px] px-2.5 text-[10px] uppercase font-bold border cursor-pointer ${
                                editingMask.availabilityMode === "all"
                                  ? "bg-[#1c0b0e] border-[var(--op-red-bright)] text-white"
                                  : "bg-[#0d0d13] border-[#262634] text-[#8c8d9c]"
                              }`}
                            >
                              Todos os Jogadores
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setEditingMask((p) =>
                                  p ? { ...p, availabilityMode: "assigned" } : p,
                                )
                              }
                              className={`min-h-[34px] px-2.5 text-[10px] uppercase font-bold border cursor-pointer ${
                                editingMask.availabilityMode === "assigned"
                                  ? "bg-[#1c0b0e] border-[var(--op-red-bright)] text-white"
                                  : "bg-[#0d0d13] border-[#262634] text-[#8c8d9c]"
                              }`}
                            >
                              Jogadores Específicos
                            </button>
                          </div>
                        </div>

                        {editingMask.availabilityMode === "assigned" && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {players.length === 0 ? (
                              <span className="text-[11px] text-[#7e8090]">
                                Nenhum jogador conectado para vincular no momento.
                              </span>
                            ) : (
                              players.map((pl) => {
                                const selected =
                                  editingMask.assignedPlayerIds.includes(pl.id);
                                return (
                                  <button
                                    key={pl.id}
                                    type="button"
                                    onClick={() => toggleAssignedPlayer(pl.id)}
                                    className={`min-h-[38px] px-2.5 border text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer ${
                                      selected
                                        ? "bg-[#1e0b0f] border-[var(--op-red-bright)] text-white font-bold"
                                        : "bg-[#0d0d13] border-[#262634] text-[#9b9caa] hover:text-white"
                                    }`}
                                  >
                                    <span
                                      className={`w-3.5 h-3.5 border flex items-center justify-center ${
                                        selected
                                          ? "border-[#ff8085] bg-[#8f171c]/50 text-white"
                                          : "border-[#3f3f46]"
                                      }`}
                                    >
                                      {selected && <Check size={10} />}
                                    </span>
                                    <span>{pl.name || pl.id.slice(0, 8)}</span>
                                  </button>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* TAB 2: RITUAIS DA MÁSCARA */}
                  {editorTab === "rituais" && (
                    <div className="space-y-4">
                      <div className="px-3 py-2 bg-[#140a0d] border border-[#4a1820] text-[11px] text-[#e4c8cc]">
                        Rituais da máscara ficam disponíveis ao equipá-la independentemente do
                        modo do personagem e utilizam <strong>SM</strong> como custo.
                      </div>

                      {/* Referenciar rituais da Biblioteca (sem duplicação) */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                            <BookOpen size={13} className="text-[var(--op-red-bright)]" />
                            <span>Referenciar Rituais da Biblioteca ({editingMask.ritualLibraryIds.length})</span>
                          </span>
                        </div>

                        {libraryRituals.length === 0 ? (
                          <div className="px-3 py-3 bg-[#101018] border border-dashed border-[#262634] text-xs text-[#7e8090]">
                            Nenhum ritual cadastrado na Biblioteca do Mestre ainda. Você pode
                            cadastrar rituais diretamente abaixo.
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {libraryRituals.map((libItem) => {
                              const linked = editingMask.ritualLibraryIds.includes(
                                libItem.id,
                              );
                              const effectiveSmCost =
                                editingMask.libraryRitualSmCosts[libItem.id] ??
                                libItem.data.cost;

                              return (
                                <div
                                  key={libItem.id}
                                  className={`p-2.5 border flex flex-wrap items-center justify-between gap-2 ${
                                    linked
                                      ? "bg-[#190a0e] border-[#8f171c]"
                                      : "bg-[#111118] border-[#242432]"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => toggleLibraryRitualRef(libItem.id)}
                                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                                  >
                                    <span
                                      className={`w-4 h-4 shrink-0 border flex items-center justify-center ${
                                        linked
                                          ? "border-[#ff8085] bg-[#8f171c] text-white"
                                          : "border-[#3f3f46]"
                                      }`}
                                    >
                                      {linked && <Check size={11} />}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-white truncate">
                                        NV {libItem.data.level} / {libItem.data.name || "Ritual"}
                                      </div>
                                      <div className="flex flex-wrap items-center gap-1 mt-0.5">
                                        {libItem.data.affiliations.map((aff) => (
                                          <RitualAffiliationTag
                                            key={aff}
                                            affiliationId={aff}
                                            compact
                                          />
                                        ))}
                                      </div>
                                    </div>
                                  </button>

                                  {linked && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <label className="text-[10px] uppercase text-[#a8aab8]">
                                        Custo SM:
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        value={effectiveSmCost}
                                        onChange={(e) => {
                                          const n = Math.max(
                                            0,
                                            Math.round(Number(e.target.value) || 0),
                                          );
                                          setEditingMask((p) =>
                                            p
                                              ? {
                                                  ...p,
                                                  libraryRitualSmCosts: {
                                                    ...p.libraryRitualSmCosts,
                                                    [libItem.id]: n,
                                                  },
                                                }
                                              : p,
                                          );
                                        }}
                                        className="w-16 min-h-[34px] bg-[#0b0b10] border border-[#343444] text-xs text-white text-center tabular-nums"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Rituais padrões cadastrados na máscara */}
                      <div className="space-y-2.5 pt-2 border-t border-[#1e1e2a]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                            Rituais Padrões da Máscara ({editingMask.customRituals.length})
                          </span>
                          <button
                            type="button"
                            data-testid="mask-add-custom-ritual-btn"
                            onClick={addCustomRitualToMask}
                            className="min-h-[38px] px-3 bg-[#1a0b0e] hover:bg-[#2a1015] border border-[#8f171c]/70 text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus size={13} />
                            <span>Novo Ritual</span>
                          </button>
                        </div>

                        {editingMask.customRituals.length === 0 ? (
                          <div className="px-3 py-3 bg-[#101018] border border-dashed border-[#262634] text-xs text-[#7e8090]">
                            Nenhum ritual próprio adicionado diretamente nesta máscara.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {editingMask.customRituals.map((ritual) => {
                              const isOpen = expandedCustomRitualId === ritual.id;
                              return (
                                <div
                                  key={ritual.id}
                                  className="bg-[#111118] border border-[#262634]"
                                >
                                  <div className="p-2.5 flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedCustomRitualId(isOpen ? null : ritual.id)
                                      }
                                      className="flex-1 min-w-0 text-left text-xs font-bold text-white truncate cursor-pointer"
                                    >
                                      NV {ritual.level} · {ritual.name || "Novo Ritual"} ({ritual.cost} SM)
                                    </button>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedCustomRitualId(isOpen ? null : ritual.id)
                                        }
                                        className="min-h-[34px] px-2.5 bg-[#181822] border border-[#2c2c3c] text-[10px] uppercase text-[#d4d5e0] cursor-pointer"
                                      >
                                        {isOpen ? "Recolher" : "Editar"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeCustomRitual(ritual.id)}
                                        aria-label="Remover ritual da máscara"
                                        className="min-w-[34px] min-h-[34px] bg-[#1a0b0e] border border-[#4a1820] text-red-400 flex items-center justify-center cursor-pointer"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                  {isOpen && (
                                    <div className="p-3 border-t border-[#222230] bg-[#0b0b10]">
                                      <RitualFormFields
                                        ritual={ritual}
                                        resourceLabel="SM"
                                        onChange={(field, val) =>
                                          updateCustomRitual(ritual.id, field, val)
                                        }
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 3: SKILLS EXCLUSIVAS DA MÁSCARA */}
                  {editorTab === "skills" && (
                    <div className="space-y-4">
                      <div className="px-3 py-2 bg-[#140a0d] border border-[#4a1820] text-[11px] text-[#e4c8cc]">
                        Skills da máscara ficam disponíveis ao equipá-la independentemente do
                        modo do personagem e utilizam <strong>SM</strong> como custo de ativação.
                      </div>

                      {/* Referenciar Skills da Biblioteca (sem duplicação) */}
                      <div className="space-y-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
                          <BookOpen size={13} className="text-[var(--op-red-bright)]" />
                          <span>Referenciar Skills da Biblioteca ({editingMask.skillLibraryIds.length})</span>
                        </span>

                        {librarySkills.length === 0 ? (
                          <div className="px-3 py-3 bg-[#101018] border border-dashed border-[#262634] text-xs text-[#7e8090]">
                            Nenhuma skill cadastrada na Biblioteca do Mestre ainda. Você pode
                            criar skills exclusivas abaixo.
                          </div>
                        ) : (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {librarySkills.map((libItem) => {
                              const linked = editingMask.skillLibraryIds.includes(
                                libItem.id,
                              );
                              const effectiveSmCost =
                                editingMask.librarySkillSmCosts[libItem.id] ??
                                libItem.data.cost;

                              return (
                                <div
                                  key={libItem.id}
                                  className={`p-2.5 border flex flex-wrap items-center justify-between gap-2 ${
                                    linked
                                      ? "bg-[#190a0e] border-[#8f171c]"
                                      : "bg-[#111118] border-[#242432]"
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleLibrarySkillRef(
                                        libItem.id,
                                        libItem.data.cost,
                                      )
                                    }
                                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                                  >
                                    <span
                                      className={`w-4 h-4 shrink-0 border flex items-center justify-center ${
                                        linked
                                          ? "border-[#ff8085] bg-[#8f171c] text-white"
                                          : "border-[#3f3f46]"
                                      }`}
                                    >
                                      {linked && <Check size={11} />}
                                    </span>
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-white truncate">
                                        {libItem.data.name || "Skill"}
                                      </div>
                                      {libItem.data.desc && (
                                        <div className="text-[10px] text-[#8c8d9c] truncate">
                                          {libItem.data.desc}
                                        </div>
                                      )}
                                    </div>
                                  </button>

                                  {linked && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <label className="text-[10px] uppercase text-[#a8aab8]">
                                        Custo SM:
                                      </label>
                                      <input
                                        type="number"
                                        min={0}
                                        value={effectiveSmCost}
                                        onChange={(e) => {
                                          const n = Math.max(
                                            0,
                                            Math.round(Number(e.target.value) || 0),
                                          );
                                          setEditingMask((p) =>
                                            p
                                              ? {
                                                  ...p,
                                                  librarySkillSmCosts: {
                                                    ...p.librarySkillSmCosts,
                                                    [libItem.id]: n,
                                                  },
                                                }
                                              : p,
                                          );
                                        }}
                                        className="w-16 min-h-[34px] bg-[#0b0b10] border border-[#343444] text-xs text-white text-center tabular-nums"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Skills exclusivas cadastradas diretamente na máscara */}
                      <div className="space-y-2.5 pt-2 border-t border-[#1e1e2a]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                            Skills Exclusivas da Máscara ({editingMask.exclusiveSkills.length})
                          </span>
                          <button
                            type="button"
                            data-testid="mask-add-exclusive-skill-btn"
                            onClick={addExclusiveSkillToMask}
                            className="min-h-[38px] px-3 bg-[#1a0b0e] hover:bg-[#2a1015] border border-[#8f171c]/70 text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Plus size={13} />
                            <span>Nova Skill Exclusiva</span>
                          </button>
                        </div>

                        {editingMask.exclusiveSkills.length === 0 ? (
                          <div className="px-3 py-3 bg-[#101018] border border-dashed border-[#262634] text-xs text-[#7e8090]">
                            Nenhuma skill exclusiva cadastrada nesta máscara.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {editingMask.exclusiveSkills.map((skill, sIdx) => {
                              const isOpen = expandedExclusiveSkillId === skill.id;
                              return (
                                <div
                                  key={skill.id}
                                  className="bg-[#111118] border border-[#262634]"
                                >
                                  <div className="p-2.5 flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedExclusiveSkillId(
                                          isOpen ? null : skill.id,
                                        )
                                      }
                                      className="flex-1 min-w-0 text-left text-xs font-bold text-white truncate cursor-pointer"
                                    >
                                      {skill.name || `Skill Exclusiva #${sIdx + 1}`} ({skill.cost} SM)
                                    </button>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedExclusiveSkillId(
                                            isOpen ? null : skill.id,
                                          )
                                        }
                                        className="min-h-[34px] px-2.5 bg-[#181822] border border-[#2c2c3c] text-[10px] uppercase text-[#d4d5e0] cursor-pointer"
                                      >
                                        {isOpen ? "Recolher" : "Editar"}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => removeExclusiveSkill(skill.id)}
                                        aria-label="Remover skill exclusiva"
                                        className="min-w-[34px] min-h-[34px] bg-[#1a0b0e] border border-[#4a1820] text-red-400 flex items-center justify-center cursor-pointer"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  </div>
                                  {isOpen && (
                                    <div className="p-3 border-t border-[#222230] bg-[#0b0b10]">
                                      <SkillFormFields
                                        skill={{ ...skill, id: sIdx + 1 }}
                                        resourceLabel="SM"
                                        onChange={(field, val) =>
                                          updateExclusiveSkill(skill.id, field, val)
                                        }
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {editorError && (
                  <div
                    role="alert"
                    className="mx-4 sm:mx-5 mb-2 px-3 py-2 text-xs border bg-red-950/50 border-red-700/60 text-red-300 flex items-center gap-2 shrink-0"
                  >
                    <AlertTriangle size={14} className="shrink-0 text-red-400" />
                    <span>{editorError}</span>
                  </div>
                )}

                {/* Modal footer */}
                <div className="px-4 sm:px-5 py-3.5 bg-[#101016] border-t border-[#202028] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setEditingMask(null)}
                    className="min-h-[44px] px-5 bg-[#14141c] hover:bg-[#1e1e28] border border-[#2c2c38] text-[#9ca3af] hover:text-white text-xs font-bold uppercase tracking-wider cursor-pointer touch-manipulation rounded-none"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    data-testid="save-mask-submit-btn"
                    disabled={isSaving}
                    className="min-h-[44px] px-6 bg-[var(--op-red)] hover:bg-[var(--op-red-bright)] disabled:opacity-50 border border-[#ff8085]/35 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation transition-colors rounded-none"
                  >
                    <Check size={14} />
                    <span>{isSaving ? "Salvando..." : "Salvar Máscara"}</span>
                  </button>
                </div>
              </form>
            </MotionSheetPanel>
          </MotionModalBackdrop>
        )}
      </AnimatePresence>
    </div>
  );
};
