import {
  CharacterMaskState,
  MASK_ICON_LIST,
  MaskAvailabilityMode,
  MaskDefinition,
  MaskExclusiveSkill,
  MaskIconId,
  ResolvedMaskLibraryRefs,
  ResolvedMaskRitual,
  ResolvedMaskSkill,
} from "../types/masks";
import type { MasterLibraryItem, MasterLibrarySkillData } from "../types/masterLibrary";
import { normalizeRitualItem, normalizeRituals, type RitualItem } from "./rituals";
import { sanitizeSkillInput } from "./masterDataPush";
import { normalizeLibrarySkillData } from "./masterLibrary";
import {
  DEMOLOGIA_STAT_KEYS,
  DemologiaStatKey,
  PdiDiceValue,
  PdiItem,
  PdiStatModifier,
  VALID_PDI_DICE,
} from "./pdi";

export const MASKS_CATALOG_RECORD_ID = "MASKS_CATALOG_SHARED";
export const MASKS_CATALOG_LOCAL_KEY = "demologia_masks_catalog_v1";

const VALID_ICON_IDS = new Set<string>(MASK_ICON_LIST.map((icon) => icon.id));

export function isMaskIconId(val: unknown): val is MaskIconId {
  return typeof val === "string" && VALID_ICON_IDS.has(val.trim());
}

export function normalizeMaskIconId(val: unknown): MaskIconId {
  return isMaskIconId(val) ? val : "hockey_mutilador";
}

export function sanitizeModifierValue(val: unknown): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.max(-999, Math.min(999, Math.round(num)));
}

export function sanitizeSmCostMap(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = String(k || "").trim();
    if (!cleanKey) continue;
    const n = Number(v);
    if (Number.isFinite(n) && n >= 0) {
      out[cleanKey] = Math.min(999, Math.round(n));
    }
  }
  return out;
}

const VALID_MASK_PDI_DICE = new Set<string>(VALID_PDI_DICE);

export function sanitizeMaskStatModifiers(
  raw: unknown,
): Partial<Record<DemologiaStatKey, PdiStatModifier>> {
  const out: Partial<Record<DemologiaStatKey, PdiStatModifier>> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  const r = raw as Record<string, unknown>;

  const sanitizeDie = (val: unknown): PdiDiceValue => {
    if (typeof val !== "string") return "";
    const clean = val.trim().toLowerCase().replace(/^[+-]/, "");
    return VALID_MASK_PDI_DICE.has(clean) ? (clean as PdiDiceValue) : "";
  };

  const sanitizeFlat = (val: unknown): number => {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? Math.min(99, Math.floor(n)) : 0;
  };

  for (const stat of DEMOLOGIA_STAT_KEYS) {
    const entry = r[stat];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const m = entry as Record<string, unknown>;
    const buffDice = sanitizeDie(m.buffDice);
    const debuffDice = sanitizeDie(m.debuffDice);
    const buffFlat = sanitizeFlat(m.buffFlat);
    const debuffFlat = sanitizeFlat(m.debuffFlat);
    if (buffDice || debuffDice || buffFlat > 0 || debuffFlat > 0) {
      out[stat] = {
        ...(buffDice ? { buffDice } : {}),
        ...(debuffDice ? { debuffDice } : {}),
        ...(buffFlat > 0 ? { buffFlat } : {}),
        ...(debuffFlat > 0 ? { debuffFlat } : {}),
      };
    }
  }

  return out;
}

export function cloneMaskStatModifiers(
  raw?: Partial<Record<DemologiaStatKey, PdiStatModifier>>,
): Partial<Record<DemologiaStatKey, PdiStatModifier>> {
  const out: Partial<Record<DemologiaStatKey, PdiStatModifier>> = {};
  if (!raw) return out;
  for (const stat of DEMOLOGIA_STAT_KEYS) {
    const mod = raw[stat];
    if (mod) out[stat] = { ...mod };
  }
  return out;
}

/**
 * Converte os modificadores de atributos da máscara ativa em um item PDI virtual ativo,
 * integrando-se diretamente às rolagens (evaluateDiceFormula) e aos indicadores de atributos
 * sem duplicar dados no array `state.pdis` da ficha.
 */
export function buildActiveMaskAsPdiItem(
  mask: MaskDefinition | null | undefined,
): PdiItem | null {
  if (!mask) return null;
  const cleanMods = sanitizeMaskStatModifiers(mask.statModifiers);
  if (Object.keys(cleanMods).length === 0) return null;
  return {
    id: `mask_pdi_${mask.id}`,
    name: `Máscara: ${mask.name}`,
    desc: mask.killerIntent || mask.description || "",
    active: true,
    modifiers: cleanMods,
  };
}

export function createDefaultMaskState(): CharacterMaskState {
  return {
    activeMaskId: null,
    appliedHpDelta: 0,
    appliedSmDelta: 0,
  };
}

export function normalizeCharacterMaskState(raw: unknown): CharacterMaskState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createDefaultMaskState();
  }
  const r = raw as Record<string, unknown>;
  const activeMaskId =
    typeof r.activeMaskId === "string" && r.activeMaskId.trim().length > 0
      ? r.activeMaskId.trim().slice(0, 100)
      : null;

  if (!activeMaskId) {
    return {
      activeMaskId: null,
      appliedHpDelta: sanitizeModifierValue(r.appliedHpDelta),
      appliedSmDelta: sanitizeModifierValue(r.appliedSmDelta),
    };
  }

  return {
    activeMaskId,
    appliedHpDelta: sanitizeModifierValue(r.appliedHpDelta),
    appliedSmDelta: sanitizeModifierValue(r.appliedSmDelta),
  };
}

export function createEmptyMaskExclusiveSkill(
  now: number = Date.now(),
): MaskExclusiveSkill {
  return {
    id: `mskill_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: "",
    cost: 0,
    desc: "",
    test: "",
    damage: "",
    needsTest: false,
    testVar: "",
    damageVar: "",
    testPostVar: "",
    testPostFormula: "",
    damagePostVar: "",
    damagePostFormula: "",
  };
}

export function normalizeMaskExclusiveSkill(
  raw: unknown,
  idx: number = 0,
): MaskExclusiveSkill | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const sanitized = sanitizeSkillInput({
    name: typeof r.name === "string" ? r.name : "",
    cost: Number(r.cost ?? 0),
    desc: typeof r.desc === "string" ? r.desc : "",
    test: typeof r.test === "string" ? r.test : "",
    damage: typeof r.damage === "string" ? r.damage : "",
    needsTest: Boolean(r.needsTest),
    testVar: typeof r.testVar === "string" ? r.testVar : "",
    damageVar: typeof r.damageVar === "string" ? r.damageVar : "",
    testPostVar: typeof r.testPostVar === "string" ? r.testPostVar : "",
    testPostFormula: typeof r.testPostFormula === "string" ? r.testPostFormula : "",
    damagePostVar: typeof r.damagePostVar === "string" ? r.damagePostVar : "",
    damagePostFormula:
      typeof r.damagePostFormula === "string" ? r.damagePostFormula : "",
  });

  const id =
    typeof r.id === "string" && r.id.trim()
      ? r.id.trim().slice(0, 80)
      : `mskill_${idx}_${Date.now()}`;

  return {
    id,
    name: sanitized.name || "Habilidade da Máscara",
    cost: sanitized.cost,
    desc: sanitized.desc,
    test: sanitized.test,
    damage: sanitized.damage,
    needsTest: sanitized.needsTest,
    testVar: sanitized.testVar || "",
    damageVar: sanitized.damageVar || "",
    testPostVar: sanitized.testPostVar || "",
    testPostFormula: sanitized.testPostFormula || "",
    damagePostVar: sanitized.damagePostVar || "",
    damagePostFormula: sanitized.damagePostFormula || "",
  };
}

export function createEmptyMaskDraft(now: number = Date.now()): MaskDefinition {
  return {
    id: `mask_${now}_${Math.random().toString(36).slice(2, 6)}`,
    name: "",
    description: "",
    killerIntent: "",
    iconId: "hockey_mutilador",
    hpModifier: 0,
    smModifier: 0,
    statModifiers: {},
    ritualLibraryIds: [],
    customRituals: [],
    skillLibraryIds: [],
    exclusiveSkills: [],
    librarySkillSmCosts: {},
    libraryRitualSmCosts: {},
    availabilityMode: "all",
    assignedPlayerIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeMaskDefinition(
  raw: unknown,
  idx: number = 0,
): MaskDefinition | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const now = Date.now();

  const id =
    typeof r.id === "string" && r.id.trim()
      ? r.id.trim().slice(0, 80)
      : `mask_${now}_${idx}`;

  const name =
    typeof r.name === "string" && r.name.trim()
      ? r.name.trim().slice(0, 80)
      : "Máscara Sem Nome";

  const description =
    typeof r.description === "string" ? r.description.trim().slice(0, 600) : "";

  const killerIntent =
    typeof r.killerIntent === "string" ? r.killerIntent.trim().slice(0, 600) : "";

  const ritualLibraryIds = Array.isArray(r.ritualLibraryIds)
    ? Array.from(
        new Set(
          r.ritualLibraryIds
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim()),
        ),
      )
    : [];

  const skillLibraryIds = Array.isArray(r.skillLibraryIds)
    ? Array.from(
        new Set(
          r.skillLibraryIds
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim()),
        ),
      )
    : [];

  const customRituals = normalizeRituals(r.customRituals);

  const exclusiveSkills = Array.isArray(r.exclusiveSkills)
    ? r.exclusiveSkills
        .map((s, sIdx) => normalizeMaskExclusiveSkill(s, sIdx))
        .filter((s): s is MaskExclusiveSkill => Boolean(s))
    : [];

  const availabilityMode: MaskAvailabilityMode =
    r.availabilityMode === "assigned" ? "assigned" : "all";

  const assignedPlayerIds = Array.isArray(r.assignedPlayerIds)
    ? Array.from(
        new Set(
          r.assignedPlayerIds
            .filter((x): x is string => typeof x === "string" && x.trim().length > 0)
            .map((x) => x.trim()),
        ),
      )
    : [];

  const createdAt =
    typeof r.createdAt === "number" && Number.isFinite(r.createdAt)
      ? r.createdAt
      : now;
  const updatedAt =
    typeof r.updatedAt === "number" && Number.isFinite(r.updatedAt)
      ? r.updatedAt
      : createdAt;

  return {
    id,
    name,
    description,
    killerIntent,
    iconId: normalizeMaskIconId(r.iconId),
    hpModifier: sanitizeModifierValue(r.hpModifier),
    smModifier: sanitizeModifierValue(r.smModifier),
    statModifiers: sanitizeMaskStatModifiers(r.statModifiers),
    ritualLibraryIds,
    customRituals,
    skillLibraryIds,
    exclusiveSkills,
    librarySkillSmCosts: sanitizeSmCostMap(r.librarySkillSmCosts),
    libraryRitualSmCosts: sanitizeSmCostMap(r.libraryRitualSmCosts),
    availabilityMode,
    assignedPlayerIds,
    createdAt,
    updatedAt,
  };
}

export function normalizeMasksList(raw: unknown): MaskDefinition[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: MaskDefinition[] = [];
  raw.forEach((entry, idx) => {
    const clean = normalizeMaskDefinition(entry, idx);
    if (!clean || seen.has(clean.id)) return;
    seen.add(clean.id);
    out.push(clean);
  });
  return out;
}

export function normalizeResolvedMaskLibraryRefs(
  raw: unknown,
): ResolvedMaskLibraryRefs {
  const rituals: Record<string, RitualItem> = {};
  const skills: Record<string, MasterLibrarySkillData> = {};

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { rituals, skills };
  }
  const r = raw as Record<string, unknown>;

  if (r.rituals && typeof r.rituals === "object" && !Array.isArray(r.rituals)) {
    let idx = 1;
    for (const [id, val] of Object.entries(r.rituals as Record<string, unknown>)) {
      const cleanId = String(id || "").trim();
      if (!cleanId) continue;
      const norm = normalizeRitualItem(val, 900000 + idx++);
      if (norm) rituals[cleanId] = norm;
    }
  }

  if (r.skills && typeof r.skills === "object" && !Array.isArray(r.skills)) {
    let idx = 1;
    for (const [id, val] of Object.entries(r.skills as Record<string, unknown>)) {
      const cleanId = String(id || "").trim();
      if (!cleanId) continue;
      const norm = normalizeLibrarySkillData(val, 800000 + idx++);
      if (norm) skills[cleanId] = norm;
    }
  }

  return { rituals, skills };
}

/**
 * Monta o mapa deduplicado de referências da Biblioteca usadas pelas máscaras,
 * permitindo que jogadores resolvam rituais e skills referenciados sem duplicar
 * registros no banco nem expor o restante da Biblioteca do Mestre.
 */
export function buildResolvedMaskLibraryRefs(
  masks: readonly MaskDefinition[],
  libraryItems: readonly MasterLibraryItem[],
  previousRefs?: ResolvedMaskLibraryRefs,
): ResolvedMaskLibraryRefs {
  const neededRitualIds = new Set<string>();
  const neededSkillIds = new Set<string>();

  for (const mask of masks) {
    for (const id of mask.ritualLibraryIds) neededRitualIds.add(id);
    for (const id of mask.skillLibraryIds) neededSkillIds.add(id);
  }

  const rituals: Record<string, RitualItem> = {};
  const skills: Record<string, MasterLibrarySkillData> = {};

  const libraryById = new Map<string, MasterLibraryItem>(
    libraryItems.map((item) => [item.id, item]),
  );

  for (const id of neededRitualIds) {
    const found = libraryById.get(id);
    if (found && found.type === "ritual") {
      rituals[id] = found.data;
    } else if (previousRefs?.rituals?.[id]) {
      rituals[id] = previousRefs.rituals[id];
    }
  }

  for (const id of neededSkillIds) {
    const found = libraryById.get(id);
    if (found && found.type === "skill") {
      skills[id] = found.data;
    } else if (previousRefs?.skills?.[id]) {
      skills[id] = previousRefs.skills[id];
    }
  }

  return { rituals, skills };
}

/**
 * Filtra as máscaras disponíveis para uma ficha específica.
 * Por padrão (`availabilityMode === "all"`), todas as máscaras ficam disponíveis para todos os jogadores.
 * O Mestre também visualiza todas ao inspecionar fichas, ou pode restringir por jogador.
 */
export function getAvailableMasksForSheet(
  masks: readonly MaskDefinition[],
  sheetOwnerId: string | null | undefined,
  options?: { isMasterViewing?: boolean },
): MaskDefinition[] {
  if (!Array.isArray(masks) || masks.length === 0) return [];
  if (options?.isMasterViewing) return [...masks];

  const cleanId = typeof sheetOwnerId === "string" ? sheetOwnerId.trim() : "";
  return masks.filter((mask) => {
    if (mask.availabilityMode !== "assigned") return true;
    if (!cleanId) return false;
    return mask.assignedPlayerIds.includes(cleanId);
  });
}

function stableNegativeId(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  const abs = Math.abs(hash) || 1;
  return -(100000 + (abs % 800000000));
}

/**
 * Resolve os rituais da máscara ativa (referências da Biblioteca + rituais padrões da máscara),
 * sem duplicá-los no estado da ficha. Todos usam SM.
 */
export function resolveActiveMaskRituals(
  mask: MaskDefinition | null | undefined,
  libraryRefs: ResolvedMaskLibraryRefs,
  masterLibraryItems?: readonly MasterLibraryItem[],
): ResolvedMaskRitual[] {
  if (!mask) return [];

  const libMap = new Map<string, RitualItem>();
  if (masterLibraryItems) {
    for (const item of masterLibraryItems) {
      if (item.type === "ritual") libMap.set(item.id, item.data);
    }
  }

  const resolved: ResolvedMaskRitual[] = [];
  const usedIds = new Set<number>();

  const nextUniqueNegativeId = (seed: string): number => {
    let candidate = stableNegativeId(seed);
    while (usedIds.has(candidate)) {
      candidate -= 1;
    }
    usedIds.add(candidate);
    return candidate;
  };

  for (const libId of mask.ritualLibraryIds) {
    const ritualData = libMap.get(libId) || libraryRefs.rituals[libId];
    if (!ritualData) continue;
    const overrideCost = mask.libraryRitualSmCosts?.[libId];
    resolved.push({
      ...ritualData,
      id: nextUniqueNegativeId(`mask_rit_lib_${mask.id}_${libId}`),
      cost:
        typeof overrideCost === "number" && Number.isFinite(overrideCost)
          ? Math.max(0, Math.round(overrideCost))
          : ritualData.cost,
      source: "mask_library_ref",
      maskId: mask.id,
      maskName: mask.name,
      libraryItemId: libId,
    });
  }

  for (const ritual of mask.customRituals) {
    resolved.push({
      ...ritual,
      id: nextUniqueNegativeId(`mask_rit_custom_${mask.id}_${ritual.id}`),
      source: "mask_custom",
      maskId: mask.id,
      maskName: mask.name,
    });
  }

  return resolved;
}

/**
 * Resolve as skills da máscara ativa (referências da Biblioteca + skills exclusivas da máscara),
 * sempre com custo configurado em SM e sem duplicação na ficha.
 */
export function resolveActiveMaskSkills(
  mask: MaskDefinition | null | undefined,
  libraryRefs: ResolvedMaskLibraryRefs,
  masterLibraryItems?: readonly MasterLibraryItem[],
): ResolvedMaskSkill[] {
  if (!mask) return [];

  const libMap = new Map<string, MasterLibrarySkillData>();
  if (masterLibraryItems) {
    for (const item of masterLibraryItems) {
      if (item.type === "skill") libMap.set(item.id, item.data);
    }
  }

  const resolved: ResolvedMaskSkill[] = [];
  const usedIds = new Set<number>();

  const nextUniqueNegativeId = (seed: string): number => {
    let candidate = stableNegativeId(seed);
    while (usedIds.has(candidate)) {
      candidate -= 1;
    }
    usedIds.add(candidate);
    return candidate;
  };

  for (const libId of mask.skillLibraryIds) {
    const skillData = libMap.get(libId) || libraryRefs.skills[libId];
    if (!skillData) continue;
    const overrideCost = mask.librarySkillSmCosts?.[libId];
    resolved.push({
      id: `ref_${libId}`,
      numericId: nextUniqueNegativeId(`mask_sk_lib_${mask.id}_${libId}`),
      name: skillData.name || "Skill da Máscara",
      cost:
        typeof overrideCost === "number" && Number.isFinite(overrideCost)
          ? Math.max(0, Math.round(overrideCost))
          : Math.max(0, Math.round(Number(skillData.cost) || 0)),
      desc: skillData.desc || "",
      test: skillData.test || "",
      damage: skillData.damage || "",
      needsTest: Boolean(skillData.needsTest),
      testVar: skillData.testVar || "",
      damageVar: skillData.damageVar || "",
      testPostVar: skillData.testPostVar || "",
      testPostFormula: skillData.testPostFormula || "",
      damagePostVar: skillData.damagePostVar || "",
      damagePostFormula: skillData.damagePostFormula || "",
      source: "mask_library_ref",
      maskId: mask.id,
      maskName: mask.name,
      libraryItemId: libId,
    });
  }

  for (const skill of mask.exclusiveSkills) {
    resolved.push({
      ...skill,
      numericId: nextUniqueNegativeId(`mask_sk_excl_${mask.id}_${skill.id}`),
      source: "mask_exclusive",
      maskId: mask.id,
      maskName: mask.name,
    });
  }

  return resolved;
}

/**
 * Aplica ou reverte com segurança os modificadores de HP e SM de uma máscara no estado da ficha.
 * Garante idempotência total:
 * - Ativar a mesma máscara novamente não duplica bônus.
 * - Alternar da Máscara A para a Máscara B reverte A e aplica B atomicamente.
 * - Desativar (targetMask = null) restaura exatamente os valores originais do personagem.
 * - Recarregar a página com a máscara ativa preserva o estado sem reaplicar bônus.
 */
export function applyMaskTransitionToSheetState<T extends Record<string, any>>(
  prevState: T,
  targetMask: MaskDefinition | null,
): T {
  const prevMaskState = normalizeCharacterMaskState(prevState?.maskState);

  const nextMaskId = targetMask ? targetMask.id : null;
  const desiredHpDelta = targetMask ? sanitizeModifierValue(targetMask.hpModifier) : 0;
  const desiredSmDelta = targetMask ? sanitizeModifierValue(targetMask.smModifier) : 0;

  const hpDeltaDiff = desiredHpDelta - prevMaskState.appliedHpDelta;
  const smDeltaDiff = desiredSmDelta - prevMaskState.appliedSmDelta;

  // Se já está exatamente no estado desejado (ex: reload ou clique redundante), não altera nada
  if (
    prevMaskState.activeMaskId === nextMaskId &&
    hpDeltaDiff === 0 &&
    smDeltaDiff === 0
  ) {
    return prevState;
  }

  const prevHp = prevState?.hp || { current: 20, max: 20 };
  const prevSm = prevState?.sm || prevState?.san || { current: 30, max: 30 };

  const isDead = prevState?.ultimoSuspiro?.status === "dead";

  const nextHpMax = Math.max(1, (Number(prevHp.max) || 1) + hpDeltaDiff);
  const nextHpCurrent = isDead
    ? 0
    : Math.max(0, Math.min(nextHpMax, (Number(prevHp.current) || 0) + hpDeltaDiff));

  const nextSmMax = Math.max(1, (Number(prevSm.max) || 1) + smDeltaDiff);
  const nextSmCurrent = Math.max(
    0,
    Math.min(nextSmMax, (Number(prevSm.current) || 0) + smDeltaDiff),
  );

  const nextMaskState: CharacterMaskState = {
    activeMaskId: nextMaskId,
    appliedHpDelta: desiredHpDelta,
    appliedSmDelta: desiredSmDelta,
  };

  const nextSmObj = {
    ...prevSm,
    current: nextSmCurrent,
    max: nextSmMax,
  };

  return {
    ...prevState,
    hp: {
      ...prevHp,
      current: nextHpCurrent,
      max: nextHpMax,
    },
    sm: nextSmObj,
    ...(prevState?.san ? { san: nextSmObj } : {}),
    maskState: nextMaskState,
  };
}

/**
 * Reconcilia uma ficha com o catálogo atual de máscaras:
 * - Se a máscara ativa foi editada pelo Mestre (novo hpModifier/smModifier), ajusta apenas a diferença.
 * - Se a máscara ativa foi excluída pelo Mestre, reverte os bônus e desativa com segurança.
 * - Se a máscara ativa não mudou, retorna a mesma referência `prevState` (zero re-render/duplicação).
 */
export function reconcileSheetMaskWithCatalog<T extends Record<string, any>>(
  prevState: T,
  masks: readonly MaskDefinition[],
  catalogLoaded: boolean,
): T {
  if (!catalogLoaded) return prevState;
  const maskState = normalizeCharacterMaskState(prevState?.maskState);

  if (!maskState.activeMaskId) {
    // Se houve algum delta residual órfão sem máscara ativa, limpa com segurança
    if (maskState.appliedHpDelta !== 0 || maskState.appliedSmDelta !== 0) {
      return applyMaskTransitionToSheetState(prevState, null);
    }
    return prevState;
  }

  const activeMask = masks.find((m) => m.id === maskState.activeMaskId) || null;
  return applyMaskTransitionToSheetState(prevState, activeMask);
}

export function formatMaskModifierBadge(label: "HP" | "SM", value: number): string | null {
  const clean = sanitizeModifierValue(value);
  if (clean === 0) return null;
  return `${label} ${clean > 0 ? `+${clean}` : clean}`;
}
