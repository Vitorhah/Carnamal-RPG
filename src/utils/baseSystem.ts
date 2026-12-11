import type {
  BaseActivityEntry,
  BaseFireplaceState,
  BaseFridgeItem,
  BaseResourceKind,
  BaseResources,
  BaseSharedState,
  BaseSkillBranchId,
  BaseSkillNodeDefinition,
  BaseWaterFilterState,
} from "../types/baseSystem";
import type {
  SurvivalInventoryItem,
  SurvivalInventoryState,
  SurvivalItemCategory,
  SurvivalItemIconId,
} from "../types/survivalInventory";
import {
  SURVIVAL_ITEM_CATALOG,
  VALID_ITEM_CATEGORIES,
  VALID_ITEM_ICON_IDS,
  normalizeSurvivalItemEffect,
} from "./survivalInventory";
import { sanitizeRoomKey } from "./tabletopCustomization";

export const BASE_STATE_RECORD_PREFIX = "BASE_STATE_";
export const BASE_ROOT_NODE_ID = "base_core";
export const BASE_FIREPLACE_NODE_ID = "aquec_lareira";
export const BASE_FRIDGE_NODE_IDS = [
  "sobr_geladeira_1",
  "sobr_geladeira_2",
] as const;
export const BASE_WATER_FILTER_NODE_IDS = [
  "sobr_filtro_1",
  "sobr_filtro_2",
  "sobr_filtro_3",
] as const;

export const BASE_TREE_CANVAS_WIDTH = 1680;
export const BASE_TREE_CANVAS_HEIGHT = 1120;
export const MAX_BASE_RESOURCE_AMOUNT = 99999;
export const BASE_FIREPLACE_WOOD_INTERVAL_MINUTES = 60; // 1 madeira por hora
export const BASE_WATER_FILTER_INTERVAL_MINUTES = 180; // 3 horas por ciclo
export const BASE_REGULATED_TEMPERATURE_C = 21;
const MAX_RECENT_ACTIVITY = 18;

export const BASE_BRANCH_LABELS: Record<BaseSkillBranchId, string> = {
  infraestrutura: "Infraestrutura",
  aquecimento: "Aquecimento",
  conforto: "Conforto",
  seguranca: "Segurança",
  sobrevivencia: "Sobrevivência",
};

/**
 * Árvore de aprimoramentos da Base (Carnamal II) com os 5 blocos oficiais e suas subcategorias:
 * - Infraestrutura (Núcleo)
 * - Aquecimento: Lareira (única subcategoria)
 * - Segurança: Reforço da Parede, Armadilhas
 * - Conforto: Dormitórios, Sala de Convívio, Enfermaria Improvisada
 * - Sobrevivência: Geladeira, Filtro de Barro
 */
export const BASE_SKILL_TREE_NODES: readonly BaseSkillNodeDefinition[] = [
  // Núcleo — Infraestrutura
  {
    id: BASE_ROOT_NODE_ID,
    code: "N-00",
    title: "Infraestrutura (Núcleo)",
    branch: "infraestrutura",
    branchLabel: "Infraestrutura",
    subcategory: "nucleo",
    subcategoryLabel: "Núcleo",
    tier: 0,
    description:
      "Núcleo central da Base. Sustenta todos os setores e permite expandir a própria Infraestrutura e os demais blocos usando Madeira e Sucata.",
    effectSummary: "Origem ativa da Base",
    x: 840,
    y: 560,
    parentId: null,
    cost: { wood: 0, scrap: 0 },
    isRoot: true,
  },
  {
    id: "infra_1",
    code: "IN-01",
    title: "Infraestrutura · Nível I",
    branch: "infraestrutura",
    branchLabel: "Infraestrutura",
    subcategory: "nucleo",
    subcategoryLabel: "Núcleo",
    tier: 1,
    description:
      "Reforço estrutural inicial do núcleo da Base, estabilizando vigas, telhado e área comum.",
    effectSummary: "Ampliação estrutural Nível I",
    x: 840,
    y: 380,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 3, scrap: 2 },
  },
  {
    id: "infra_2",
    code: "IN-02",
    title: "Infraestrutura · Nível II",
    branch: "infraestrutura",
    branchLabel: "Infraestrutura",
    subcategory: "nucleo",
    subcategoryLabel: "Núcleo",
    tier: 2,
    description:
      "Expansão avançada do núcleo com vedação completa e sustentação pesada para toda a instalação.",
    effectSummary: "Ampliação estrutural Nível II",
    x: 840,
    y: 210,
    parentId: "infra_1",
    cost: { wood: 6, scrap: 4 },
  },

  // Setor Noroeste — Aquecimento (apenas Lareira)
  {
    id: BASE_FIREPLACE_NODE_ID,
    code: "AQ-01",
    title: "Lareira",
    branch: "aquecimento",
    branchLabel: "Aquecimento",
    subcategory: "lareira",
    subcategoryLabel: "Lareira",
    tier: 1,
    description:
      "Único sistema de aquecimento da Base. Enquanto acesa, consome 1 Madeira por hora do estoque da Base e mantém a temperatura regulada para agentes com a tag \"está na base\".",
    effectSummary: "1 Madeira/hora · Regula temperatura na Base",
    x: 520,
    y: 415,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 2, scrap: 1 },
  },

  // Setor Nordeste — Segurança (Reforço da Parede & Armadilhas)
  {
    id: "seg_parede_1",
    code: "RP-01",
    title: "Reforço da Parede · I",
    branch: "seguranca",
    branchLabel: "Segurança",
    subcategory: "reforco_parede",
    subcategoryLabel: "Reforço da Parede",
    tier: 1,
    description:
      "Tábuas pregadas, trancas improvisadas e escoras em portas e janelas vulneráveis contra invasões.",
    effectSummary: "Barricadas e vedação básica",
    x: 1140,
    y: 355,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 3, scrap: 1 },
  },
  {
    id: "seg_parede_2",
    code: "RP-02",
    title: "Reforço da Parede · II",
    branch: "seguranca",
    branchLabel: "Segurança",
    subcategory: "reforco_parede",
    subcategoryLabel: "Reforço da Parede",
    tier: 2,
    description:
      "Chapas metálicas rebitadas e vigas internas que transformam as paredes em contenção reforçada.",
    effectSummary: "Blindagem metálica das entradas",
    x: 1390,
    y: 265,
    parentId: "seg_parede_1",
    cost: { wood: 5, scrap: 4 },
  },
  {
    id: "seg_armadilha_1",
    code: "AR-01",
    title: "Armadilhas · I",
    branch: "seguranca",
    branchLabel: "Segurança",
    subcategory: "armadilhas",
    subcategoryLabel: "Armadilhas",
    tier: 1,
    description:
      "Fios de alerta com latas, estacas e travas mecânicas simples ao redor dos acessos externos.",
    effectSummary: "Alertas e armadilhas de perímetro",
    x: 1140,
    y: 495,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 1, scrap: 2 },
  },
  {
    id: "seg_armadilha_2",
    code: "AR-02",
    title: "Armadilhas · II",
    branch: "seguranca",
    branchLabel: "Segurança",
    subcategory: "armadilhas",
    subcategoryLabel: "Armadilhas",
    tier: 2,
    description:
      "Mecanismos de contenção pesados e alarmes sonoros mecânicos distribuídos nos corredores de entrada.",
    effectSummary: "Contenção letal e alarme perimetral",
    x: 1390,
    y: 495,
    parentId: "seg_armadilha_1",
    cost: { wood: 2, scrap: 4 },
  },

  // Setor Sudoeste — Conforto (Dormitórios, Sala de Convívio, Enfermaria Improvisada)
  {
    id: "conf_dorm_1",
    code: "DM-01",
    title: "Dormitórios · I",
    branch: "conforto",
    branchLabel: "Conforto",
    subcategory: "dormitorios",
    subcategoryLabel: "Dormitórios",
    tier: 1,
    description:
      "Beliches improvisados e colchonetes secos afastados da umidade para repouso seguro da equipe.",
    effectSummary: "Leitos básicos para descanso",
    x: 520,
    y: 685,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 2, scrap: 1 },
  },
  {
    id: "conf_dorm_2",
    code: "DM-02",
    title: "Dormitórios · II",
    branch: "conforto",
    branchLabel: "Conforto",
    subcategory: "dormitorios",
    subcategoryLabel: "Dormitórios",
    tier: 2,
    description:
      "Alojamento vedado com divisórias de madeira e isolamento acústico para noites restauradoras.",
    effectSummary: "Alojamento isolado e restaurador",
    x: 265,
    y: 620,
    parentId: "conf_dorm_1",
    cost: { wood: 4, scrap: 2 },
  },
  {
    id: "conf_enfermaria_1",
    code: "EN-01",
    title: "Enfermaria Improvisada",
    branch: "conforto",
    branchLabel: "Conforto",
    subcategory: "enfermaria",
    subcategoryLabel: "Enfermaria Improvisada",
    tier: 2,
    description:
      "Maca limpa, suporte de curativos e iluminação focada para estabilizar ferimentos e exaustão pós-missão.",
    effectSummary: "Área clínica para cuidados na Base",
    x: 265,
    y: 765,
    parentId: "conf_dorm_1",
    cost: { wood: 3, scrap: 3 },
  },
  {
    id: "conf_convivio_1",
    code: "CV-01",
    title: "Sala de Convívio",
    branch: "conforto",
    branchLabel: "Conforto",
    subcategory: "convivio",
    subcategoryLabel: "Sala de Convívio",
    tier: 1,
    description:
      "Mesa coletiva, rádio de ondas curtas e espaço iluminado para descompressão psicológica entre investigações.",
    effectSummary: "Alívio psicológico e área comum",
    x: 520,
    y: 840,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 2, scrap: 2 },
  },

  // Setor Sudeste — Sobrevivência (Geladeira & Filtro de Barro)
  {
    id: "sobr_geladeira_1",
    code: "GL-01",
    title: "Geladeira · I",
    branch: "sobrevivencia",
    branchLabel: "Sobrevivência",
    subcategory: "geladeira",
    subcategoryLabel: "Geladeira",
    tier: 1,
    description:
      "Armazenamento compartilhado para comidas e rações da equipe, liberando espaço nas maletas individuais.",
    effectSummary: "Armazena até 6 comidas na Base",
    x: 1140,
    y: 695,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 2, scrap: 2 },
  },
  {
    id: "sobr_geladeira_2",
    code: "GL-02",
    title: "Geladeira · II",
    branch: "sobrevivencia",
    branchLabel: "Sobrevivência",
    subcategory: "geladeira",
    subcategoryLabel: "Geladeira",
    tier: 2,
    description:
      "Expansão da câmara fria da Base, dobrando a capacidade de conservação de alimentos do grupo.",
    effectSummary: "Armazena até 12 comidas na Base",
    x: 1390,
    y: 695,
    parentId: "sobr_geladeira_1",
    cost: { wood: 3, scrap: 4 },
  },
  {
    id: "sobr_filtro_1",
    code: "FB-01",
    title: "Filtro de Barro · I",
    branch: "sobrevivencia",
    branchLabel: "Sobrevivência",
    subcategory: "filtro_barro",
    subcategoryLabel: "Filtro de Barro",
    tier: 1,
    description:
      "Filtro cerâmico com vela de purificação. Concede 1 garrafa de Água Purificada a cada 3 horas de jogo.",
    effectSummary: "+1 garrafa de água a cada 3h (máx. 3)",
    x: 1140,
    y: 855,
    parentId: BASE_ROOT_NODE_ID,
    cost: { wood: 1, scrap: 2 },
  },
  {
    id: "sobr_filtro_2",
    code: "FB-02",
    title: "Filtro de Barro · II",
    branch: "sobrevivencia",
    branchLabel: "Sobrevivência",
    subcategory: "filtro_barro",
    subcategoryLabel: "Filtro de Barro",
    tier: 2,
    description:
      "Sistema duplo de filtragem e reserva. Concede 2 garrafas de Água Purificada a cada 3 horas de jogo.",
    effectSummary: "+2 garrafas de água a cada 3h (máx. 6)",
    x: 1390,
    y: 855,
    parentId: "sobr_filtro_1",
    cost: { wood: 2, scrap: 3 },
  },
  {
    id: "sobr_filtro_3",
    code: "FB-03",
    title: "Filtro de Barro · III",
    branch: "sobrevivencia",
    branchLabel: "Sobrevivência",
    subcategory: "filtro_barro",
    subcategoryLabel: "Filtro de Barro",
    tier: 3,
    description:
      "Bateria completa de filtros cerâmicos e reservatório coletivo. Concede 3 garrafas de Água Purificada a cada 3 horas.",
    effectSummary: "+3 garrafas de água a cada 3h (máx. 9)",
    x: 1390,
    y: 995,
    parentId: "sobr_filtro_2",
    cost: { wood: 3, scrap: 5 },
  },
];

const VALID_NODE_IDS = new Set(BASE_SKILL_TREE_NODES.map((n) => n.id));
const NODE_BY_ID = new Map(BASE_SKILL_TREE_NODES.map((n) => [n.id, n]));

export function getBaseSkillNodeById(
  nodeId: string,
): BaseSkillNodeDefinition | undefined {
  return NODE_BY_ID.get(nodeId);
}

export function getBaseStateRecordId(roomId: string): string {
  return `${BASE_STATE_RECORD_PREFIX}${sanitizeRoomKey(roomId)}`;
}

export function getBaseStateLocalKey(roomId: string): string {
  return `carnamal_base_state_${sanitizeRoomKey(roomId)}_v1`;
}

function clampResource(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(MAX_BASE_RESOURCE_AMOUNT, Math.floor(num));
}

function clampNonNegInt(value: unknown, max: number = 999999): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(max, Math.floor(num));
}

export function createDefaultFireplaceState(): BaseFireplaceState {
  return {
    isLit: false,
    accumulatedMinutes: 0,
    lastClockTotalMinutes: null,
  };
}

export function createDefaultWaterFilterState(): BaseWaterFilterState {
  return {
    storedBottles: 0,
    accumulatedMinutes: 0,
    lastClockTotalMinutes: null,
  };
}

function normalizeFireplaceState(raw: unknown): BaseFireplaceState {
  if (!raw || typeof raw !== "object") return createDefaultFireplaceState();
  const obj = raw as Record<string, unknown>;
  const lastClock =
    obj.lastClockTotalMinutes === null || obj.lastClockTotalMinutes === undefined
      ? null
      : Number(obj.lastClockTotalMinutes);
  return {
    isLit: Boolean(obj.isLit),
    accumulatedMinutes: clampNonNegInt(obj.accumulatedMinutes, 600),
    lastClockTotalMinutes:
      lastClock !== null && Number.isFinite(lastClock) && lastClock >= 0
        ? Math.floor(lastClock)
        : null,
  };
}

function normalizeWaterFilterState(raw: unknown): BaseWaterFilterState {
  if (!raw || typeof raw !== "object") return createDefaultWaterFilterState();
  const obj = raw as Record<string, unknown>;
  const lastClock =
    obj.lastClockTotalMinutes === null || obj.lastClockTotalMinutes === undefined
      ? null
      : Number(obj.lastClockTotalMinutes);
  return {
    storedBottles: clampNonNegInt(obj.storedBottles, 99),
    accumulatedMinutes: clampNonNegInt(obj.accumulatedMinutes, 600),
    lastClockTotalMinutes:
      lastClock !== null && Number.isFinite(lastClock) && lastClock >= 0
        ? Math.floor(lastClock)
        : null,
  };
}

function normalizeFridgeItems(raw: unknown): BaseFridgeItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: BaseFridgeItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const name = typeof obj.name === "string" ? obj.name.trim().slice(0, 64) : "";
    if (!name) continue;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 80)
        : `fridge_${out.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const storedAt = Number(obj.storedAt);
    out.push({
      id,
      catalogId:
        typeof obj.catalogId === "string" && obj.catalogId.trim()
          ? obj.catalogId.trim().slice(0, 48)
          : undefined,
      name,
      description:
        typeof obj.description === "string"
          ? obj.description.trim().slice(0, 320)
          : "",
      category: VALID_ITEM_CATEGORIES.includes(
        obj.category as SurvivalItemCategory,
      )
        ? (obj.category as SurvivalItemCategory)
        : "consumable",
      iconId: VALID_ITEM_ICON_IDS.includes(obj.iconId as SurvivalItemIconId)
        ? (obj.iconId as SurvivalItemIconId)
        : "canned_food",
      baseWidth: Math.max(1, Math.min(6, Math.floor(Number(obj.baseWidth) || 1))),
      baseHeight: Math.max(1, Math.min(6, Math.floor(Number(obj.baseHeight) || 1))),
      quantity: Math.max(1, Math.min(999, Math.floor(Number(obj.quantity) || 1))),
      effect: normalizeSurvivalItemEffect(obj.effect),
      consumableOnUse: obj.consumableOnUse !== false,
      storedBy:
        typeof obj.storedBy === "string" && obj.storedBy.trim()
          ? obj.storedBy.trim().slice(0, 64)
          : "Agente",
      storedAt:
        Number.isFinite(storedAt) && storedAt > 0 ? Math.floor(storedAt) : 0,
    });
    if (out.length >= 24) break;
  }
  return out;
}

function normalizeUnlockedNodeIds(raw: unknown): string[] {
  const set = new Set<string>([BASE_ROOT_NODE_ID]);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      if (typeof id === "string" && VALID_NODE_IDS.has(id)) {
        set.add(id);
      }
    }
  }
  return Array.from(set);
}

function normalizeActivityList(raw: unknown): BaseActivityEntry[] {
  if (!Array.isArray(raw)) return [];
  const validTypes = new Set([
    "deposit",
    "unlock",
    "adjust",
    "reset",
    "fireplace",
    "fridge",
    "water",
  ]);
  const out: BaseActivityEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const summary =
      typeof obj.summary === "string" ? obj.summary.trim().slice(0, 160) : "";
    if (!summary) continue;
    const timestamp = Number(obj.timestamp);
    out.push({
      id:
        typeof obj.id === "string" && obj.id.trim()
          ? obj.id.trim().slice(0, 80)
          : `act_${out.length}`,
      type: validTypes.has(String(obj.type))
        ? (obj.type as BaseActivityEntry["type"])
        : "deposit",
      actorName:
        typeof obj.actorName === "string" && obj.actorName.trim()
          ? obj.actorName.trim().slice(0, 64)
          : "Agente",
      summary,
      timestamp:
        Number.isFinite(timestamp) && timestamp > 0 ? Math.floor(timestamp) : 0,
    });
    if (out.length >= MAX_RECENT_ACTIVITY) break;
  }
  return out;
}

export function createDefaultBaseSharedState(
  roomId: string,
  now: number = 0,
  resetEpoch: number = 0,
): BaseSharedState {
  return {
    roomId: sanitizeRoomKey(roomId),
    resources: { wood: 0, scrap: 0 },
    unlockedNodeIds: [BASE_ROOT_NODE_ID],
    fireplace: createDefaultFireplaceState(),
    waterFilter: createDefaultWaterFilterState(),
    fridgeItems: [],
    recentActivity: [],
    resetEpoch:
      Number.isFinite(resetEpoch) && resetEpoch >= 0 ? Math.floor(resetEpoch) : 0,
    updatedAt: Number.isFinite(now) && now >= 0 ? Math.floor(now) : 0,
  };
}

export function normalizeBaseSharedState(
  raw: unknown,
  roomId: string,
): BaseSharedState {
  const safeRoom = sanitizeRoomKey(roomId);
  if (!raw || typeof raw !== "object") {
    return createDefaultBaseSharedState(safeRoom, 0, 0);
  }
  const obj = raw as Record<string, unknown>;
  const rawRes =
    obj.resources && typeof obj.resources === "object"
      ? (obj.resources as Record<string, unknown>)
      : {};
  const resetEpoch = Number(obj.resetEpoch);
  const updatedAt = Number(obj.updatedAt);

  return {
    roomId: safeRoom,
    resources: {
      wood: clampResource(rawRes.wood),
      scrap: clampResource(rawRes.scrap),
    },
    unlockedNodeIds: normalizeUnlockedNodeIds(obj.unlockedNodeIds),
    fireplace: normalizeFireplaceState(obj.fireplace),
    waterFilter: normalizeWaterFilterState(obj.waterFilter),
    fridgeItems: normalizeFridgeItems(obj.fridgeItems),
    recentActivity: normalizeActivityList(obj.recentActivity),
    resetEpoch:
      Number.isFinite(resetEpoch) && resetEpoch >= 0 ? Math.floor(resetEpoch) : 0,
    updatedAt:
      Number.isFinite(updatedAt) && updatedAt >= 0 ? Math.floor(updatedAt) : 0,
  };
}

export function mergeBaseSharedStates(
  current: BaseSharedState,
  incoming: BaseSharedState,
): BaseSharedState {
  if (incoming.resetEpoch > current.resetEpoch) {
    return { ...incoming, roomId: current.roomId };
  }
  if (incoming.resetEpoch < current.resetEpoch) {
    return current;
  }

  if (incoming.updatedAt > current.updatedAt) {
    return { ...incoming, roomId: current.roomId };
  }
  if (incoming.updatedAt < current.updatedAt) {
    return current;
  }

  const unlocked = Array.from(
    new Set([...current.unlockedNodeIds, ...incoming.unlockedNodeIds]),
  );
  return {
    ...current,
    unlockedNodeIds: unlocked,
  };
}

export function areBaseSharedStatesEqual(
  a: BaseSharedState,
  b: BaseSharedState,
): boolean {
  if (
    a.roomId !== b.roomId ||
    a.resetEpoch !== b.resetEpoch ||
    a.resources.wood !== b.resources.wood ||
    a.resources.scrap !== b.resources.scrap ||
    a.fireplace.isLit !== b.fireplace.isLit ||
    a.fireplace.accumulatedMinutes !== b.fireplace.accumulatedMinutes ||
    a.fireplace.lastClockTotalMinutes !== b.fireplace.lastClockTotalMinutes ||
    a.waterFilter.storedBottles !== b.waterFilter.storedBottles ||
    a.waterFilter.accumulatedMinutes !== b.waterFilter.accumulatedMinutes ||
    a.waterFilter.lastClockTotalMinutes !== b.waterFilter.lastClockTotalMinutes ||
    a.fridgeItems.length !== b.fridgeItems.length
  ) {
    return false;
  }
  if (a.unlockedNodeIds.length !== b.unlockedNodeIds.length) return false;
  const setA = new Set(a.unlockedNodeIds);
  for (const id of b.unlockedNodeIds) {
    if (!setA.has(id)) return false;
  }
  for (let i = 0; i < a.fridgeItems.length; i++) {
    if (
      a.fridgeItems[i].id !== b.fridgeItems[i].id ||
      a.fridgeItems[i].quantity !== b.fridgeItems[i].quantity
    ) {
      return false;
    }
  }
  return (
    a.recentActivity.length === b.recentActivity.length &&
    (a.recentActivity[0]?.id ?? "") === (b.recentActivity[0]?.id ?? "")
  );
}

function appendActivity(
  list: BaseActivityEntry[],
  entry: Omit<BaseActivityEntry, "id">,
): BaseActivityEntry[] {
  const next: BaseActivityEntry = {
    ...entry,
    id: `base_act_${entry.timestamp}_${Math.random().toString(36).slice(2, 7)}`,
  };
  return [next, ...list].slice(0, MAX_RECENT_ACTIVITY);
}

// ============================================================================
// DERIVED LEVELS & THERMAL REGULATION (LAREIRA / GELADEIRA / FILTRO DE BARRO)
// ============================================================================

export function isBaseFireplaceUnlocked(state: BaseSharedState): boolean {
  return state.unlockedNodeIds.includes(BASE_FIREPLACE_NODE_ID);
}

/**
 * A Base está aquecida quando a Lareira está desbloqueada, acesa e há Madeira disponível.
 */
export function isBaseHeated(state: BaseSharedState): boolean {
  return (
    isBaseFireplaceUnlocked(state) &&
    state.fireplace.isLit &&
    state.resources.wood > 0
  );
}

/**
 * Um agente está com temperatura regulada pela Base quando possui a tag "está na base"
 * e a Lareira da Base está ativa com Madeira disponível.
 */
export function isPlayerTemperatureRegulatedByBase(
  state: BaseSharedState,
  playerHasBaseTag: boolean,
): boolean {
  return playerHasBaseTag && isBaseHeated(state);
}

export function getBaseFridgeLevel(state: BaseSharedState): number {
  const set = new Set(state.unlockedNodeIds);
  let level = 0;
  for (const id of BASE_FRIDGE_NODE_IDS) {
    if (set.has(id)) level += 1;
  }
  return level;
}

export function getBaseFridgeCapacity(state: BaseSharedState): number {
  const level = getBaseFridgeLevel(state);
  if (level <= 0) return 0;
  return level === 1 ? 6 : 12;
}

export function getBaseWaterFilterLevel(state: BaseSharedState): number {
  const set = new Set(state.unlockedNodeIds);
  let level = 0;
  for (const id of BASE_WATER_FILTER_NODE_IDS) {
    if (set.has(id)) level += 1;
  }
  return level;
}

export function getBaseWaterFilterMaxBottles(state: BaseSharedState): number {
  const level = getBaseWaterFilterLevel(state);
  if (level <= 0) return 0;
  return level * 3;
}

export function getMinutesUntilNextWaterBatch(state: BaseSharedState): number {
  const level = getBaseWaterFilterLevel(state);
  if (level <= 0) return BASE_WATER_FILTER_INTERVAL_MINUTES;
  const maxBottles = getBaseWaterFilterMaxBottles(state);
  if (state.waterFilter.storedBottles >= maxBottles) return 0;
  return Math.max(
    1,
    BASE_WATER_FILTER_INTERVAL_MINUTES -
      (state.waterFilter.accumulatedMinutes % BASE_WATER_FILTER_INTERVAL_MINUTES),
  );
}

/**
 * Aplica a passagem do relógio interno do jogo (`dayCycle`) sobre:
 * 1) Lareira: consome 1 Madeira por hora (60 min) enquanto acesa; apaga se acabar a Madeira.
 * 2) Filtro de Barro: produz `nível` garrafas de água a cada 3 horas (180 min), até o limite.
 */
export function applyDayCycleToBaseState(
  state: BaseSharedState,
  currentTotalMinutes: number,
  now: number = Date.now(),
): { changed: boolean; next: BaseSharedState } {
  const safeClock = Math.max(0, Math.floor(Number(currentTotalMinutes) || 0));
  const fireplaceUnlocked = isBaseFireplaceUnlocked(state);
  const filterLevel = getBaseWaterFilterLevel(state);

  let wood = state.resources.wood;
  let fireplace = { ...state.fireplace };
  let waterFilter = { ...state.waterFilter };
  let recentActivity = state.recentActivity;
  let changed = false;

  // 1) Lareira (1 Madeira / hora)
  if (fireplaceUnlocked) {
    if (fireplace.isLit && wood <= 0) {
      fireplace = {
        isLit: false,
        accumulatedMinutes: 0,
        lastClockTotalMinutes: safeClock,
      };
      recentActivity = appendActivity(recentActivity, {
        type: "fireplace",
        actorName: "Base",
        summary: "Lareira apagou por falta de Madeira",
        timestamp: now,
      });
      changed = true;
    } else if (fireplace.lastClockTotalMinutes === null) {
      if (fireplace.isLit) {
        fireplace.lastClockTotalMinutes = safeClock;
        changed = true;
      }
    } else if (safeClock < fireplace.lastClockTotalMinutes) {
      fireplace.lastClockTotalMinutes = safeClock;
      fireplace.accumulatedMinutes = 0;
      changed = true;
    } else if (safeClock > fireplace.lastClockTotalMinutes) {
      const delta = safeClock - fireplace.lastClockTotalMinutes;
      fireplace.lastClockTotalMinutes = safeClock;
      if (fireplace.isLit) {
        const totalMin = fireplace.accumulatedMinutes + delta;
        const hoursNeeded = Math.floor(
          totalMin / BASE_FIREPLACE_WOOD_INTERVAL_MINUTES,
        );
        const remainder = totalMin % BASE_FIREPLACE_WOOD_INTERVAL_MINUTES;

        if (hoursNeeded > 0) {
          if (wood >= hoursNeeded) {
            wood -= hoursNeeded;
            fireplace.accumulatedMinutes = remainder;
            if (wood === 0) {
              fireplace.isLit = false;
              fireplace.accumulatedMinutes = 0;
              recentActivity = appendActivity(recentActivity, {
                type: "fireplace",
                actorName: "Base",
                summary: `Lareira consumiu ${hoursNeeded} Madeira e apagou (estoque zerado)`,
                timestamp: now,
              });
            }
          } else {
            const burned = wood;
            wood = 0;
            fireplace.isLit = false;
            fireplace.accumulatedMinutes = 0;
            recentActivity = appendActivity(recentActivity, {
              type: "fireplace",
              actorName: "Base",
              summary: `Lareira consumiu ${burned} Madeira restante e apagou`,
              timestamp: now,
            });
          }
        } else {
          fireplace.accumulatedMinutes = remainder;
        }
        changed = true;
      } else {
        changed = true;
      }
    }
  }

  // 2) Filtro de Barro (nível garrafas a cada 3 horas)
  if (filterLevel > 0) {
    const maxBottles = getBaseWaterFilterMaxBottles(state);
    if (waterFilter.lastClockTotalMinutes === null) {
      waterFilter.lastClockTotalMinutes = safeClock;
      changed = true;
    } else if (safeClock < waterFilter.lastClockTotalMinutes) {
      waterFilter.lastClockTotalMinutes = safeClock;
      waterFilter.accumulatedMinutes = 0;
      changed = true;
    } else if (safeClock > waterFilter.lastClockTotalMinutes) {
      const delta = safeClock - waterFilter.lastClockTotalMinutes;
      waterFilter.lastClockTotalMinutes = safeClock;

      if (waterFilter.storedBottles < maxBottles) {
        const totalMin = waterFilter.accumulatedMinutes + delta;
        const cycles = Math.floor(
          totalMin / BASE_WATER_FILTER_INTERVAL_MINUTES,
        );
        const remainder = totalMin % BASE_WATER_FILTER_INTERVAL_MINUTES;

        if (cycles > 0) {
          const produced = cycles * filterLevel;
          const nextStored = Math.min(
            maxBottles,
            waterFilter.storedBottles + produced,
          );
          const actualAdded = nextStored - waterFilter.storedBottles;
          waterFilter.storedBottles = nextStored;
          waterFilter.accumulatedMinutes =
            nextStored >= maxBottles ? 0 : remainder;
          if (actualAdded > 0) {
            recentActivity = appendActivity(recentActivity, {
              type: "water",
              actorName: "Filtro de Barro",
              summary: `Filtrou +${actualAdded} garrafa${actualAdded === 1 ? "" : "s"} de Água Purificada`,
              timestamp: now,
            });
          }
        } else {
          waterFilter.accumulatedMinutes = remainder;
        }
      } else {
        waterFilter.accumulatedMinutes = 0;
      }
      changed = true;
    }
  }

  if (!changed) {
    return { changed: false, next: state };
  }

  return {
    changed: true,
    next: {
      ...state,
      resources: {
        ...state.resources,
        wood,
      },
      fireplace,
      waterFilter,
      recentActivity,
      updatedAt: Math.max(state.updatedAt + 1, now),
    },
  };
}

// ============================================================================
// MUTAÇÕES DA BASE (DEPÓSITO, DESBLOQUEIO, LAREIRA, GELADEIRA, FILTRO, RESET)
// ============================================================================

export function depositBaseResources(
  state: BaseSharedState,
  params: {
    wood: number;
    scrap: number;
    actorName?: string;
    now?: number;
  },
): BaseSharedState {
  const addWood = clampResource(params.wood);
  const addScrap = clampResource(params.scrap);
  if (addWood === 0 && addScrap === 0) return state;

  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Agente";
  const parts: string[] = [];
  if (addWood > 0) parts.push(`+${addWood} Madeira`);
  if (addScrap > 0) parts.push(`+${addScrap} Sucata`);

  return {
    ...state,
    resources: {
      wood: clampResource(state.resources.wood + addWood),
      scrap: clampResource(state.resources.scrap + addScrap),
    },
    recentActivity: appendActivity(state.recentActivity, {
      type: "deposit",
      actorName,
      summary: `Depositou ${parts.join(" e ")} na Base`,
      timestamp: now,
    }),
    updatedAt: now,
  };
}

export function adjustBaseResourcesMaster(
  state: BaseSharedState,
  params: {
    woodDelta: number;
    scrapDelta: number;
    actorName?: string;
    now?: number;
  },
): BaseSharedState {
  const woodDelta = Math.trunc(Number(params.woodDelta) || 0);
  const scrapDelta = Math.trunc(Number(params.scrapDelta) || 0);
  const nextWood = clampResource(state.resources.wood + woodDelta);
  const nextScrap = clampResource(state.resources.scrap + scrapDelta);
  if (nextWood === state.resources.wood && nextScrap === state.resources.scrap) {
    return state;
  }

  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Mestre";
  const parts: string[] = [];
  const appliedWood = nextWood - state.resources.wood;
  const appliedScrap = nextScrap - state.resources.scrap;
  if (appliedWood !== 0) {
    parts.push(`${appliedWood > 0 ? "+" : ""}${appliedWood} Madeira`);
  }
  if (appliedScrap !== 0) {
    parts.push(`${appliedScrap > 0 ? "+" : ""}${appliedScrap} Sucata`);
  }

  const nextFireplace =
    nextWood === 0 && state.fireplace.isLit
      ? { ...state.fireplace, isLit: false, accumulatedMinutes: 0 }
      : state.fireplace;

  return {
    ...state,
    resources: {
      wood: nextWood,
      scrap: nextScrap,
    },
    fireplace: nextFireplace,
    recentActivity: appendActivity(state.recentActivity, {
      type: "adjust",
      actorName,
      summary: `Ajuste do Mestre: ${parts.join(" · ")}`,
      timestamp: now,
    }),
    updatedAt: now,
  };
}

export function toggleBaseFireplace(
  state: BaseSharedState,
  params: {
    lit: boolean;
    currentClockTotalMinutes: number;
    actorName?: string;
    now?: number;
  },
): { ok: true; next: BaseSharedState } | { ok: false; error: string } {
  if (!isBaseFireplaceUnlocked(state)) {
    return {
      ok: false,
      error: "Desbloqueie a Lareira no bloco de Aquecimento antes de acendê-la.",
    };
  }

  const safeClock = Math.max(
    0,
    Math.floor(Number(params.currentClockTotalMinutes) || 0),
  );
  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Agente";

  if (params.lit && state.resources.wood <= 0) {
    return {
      ok: false,
      error:
        "Sem Madeira no estoque da Base. Deposite ao menos 1 Madeira para acender a Lareira.",
    };
  }

  return {
    ok: true,
    next: {
      ...state,
      fireplace: {
        isLit: params.lit,
        accumulatedMinutes: params.lit ? state.fireplace.accumulatedMinutes : 0,
        lastClockTotalMinutes: safeClock,
      },
      recentActivity: appendActivity(state.recentActivity, {
        type: "fireplace",
        actorName,
        summary: params.lit
          ? "Acendeu a Lareira da Base (1 Madeira/hora)"
          : "Apagou a Lareira da Base",
        timestamp: now,
      }),
      updatedAt: now,
    },
  };
}

export function collectWaterFromFilter(
  state: BaseSharedState,
  params: {
    count?: number;
    actorName?: string;
    now?: number;
  },
): { ok: true; next: BaseSharedState; collected: number } | { ok: false; error: string } {
  const level = getBaseWaterFilterLevel(state);
  if (level <= 0) {
    return {
      ok: false,
      error: "Desbloqueie o Filtro de Barro no bloco de Sobrevivência primeiro.",
    };
  }

  const requested = Math.max(1, Math.floor(Number(params.count) || 1));
  if (state.waterFilter.storedBottles < requested) {
    return {
      ok: false,
      error: "Nenhuma garrafa de água filtrada pronta no momento.",
    };
  }

  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Agente";

  return {
    ok: true,
    collected: requested,
    next: {
      ...state,
      waterFilter: {
        ...state.waterFilter,
        storedBottles: state.waterFilter.storedBottles - requested,
      },
      recentActivity: appendActivity(state.recentActivity, {
        type: "water",
        actorName,
        summary: `Coletou ${requested} garrafa${requested === 1 ? "" : "s"} de Água Purificada do Filtro de Barro`,
        timestamp: now,
      }),
      updatedAt: now,
    },
  };
}

/**
 * Identifica se um item da maleta de sobrevivência é comida elegível para a Geladeira.
 */
export function isFoodInventoryItem(
  item: Pick<SurvivalInventoryItem, "category" | "effect" | "catalogId" | "iconId" | "name">,
): boolean {
  if (
    item.effect.type === "restore_hunger" ||
    item.effect.type === "restore_hunger_thirst"
  ) {
    return true;
  }
  if (
    item.iconId === "canned_food" ||
    item.iconId === "ration_bar" ||
    item.iconId === "hot_meal"
  ) {
    return true;
  }
  const normalized = (item.name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  return (
    item.category === "consumable" &&
    (normalized.includes("racao") ||
      normalized.includes("comida") ||
      normalized.includes("carne") ||
      normalized.includes("ensopado") ||
      normalized.includes("alimento") ||
      normalized.includes("pao") ||
      normalized.includes("fruta") ||
      normalized.includes("lata"))
  );
}

export function storeFoodInBaseFridge(
  state: BaseSharedState,
  params: {
    item: SurvivalInventoryItem;
    quantity?: number;
    actorName?: string;
    now?: number;
  },
): { ok: true; next: BaseSharedState; storedItem: BaseFridgeItem } | { ok: false; error: string } {
  const capacity = getBaseFridgeCapacity(state);
  if (capacity <= 0) {
    return {
      ok: false,
      error: "Desbloqueie a Geladeira no bloco de Sobrevivência para guardar comidas.",
    };
  }
  if (!isFoodInventoryItem(params.item)) {
    return {
      ok: false,
      error: "A Geladeira armazena apenas comidas e refeições.",
    };
  }
  if (state.fridgeItems.length >= capacity) {
    return {
      ok: false,
      error: `Geladeira cheia (${capacity}/${capacity} espaços). Evolua a Geladeira ou retire um alimento.`,
    };
  }

  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Agente";
  const qty = Math.max(
    1,
    Math.min(params.item.quantity, Math.floor(Number(params.quantity) || 1)),
  );

  const storedItem: BaseFridgeItem = {
    id: `fridge_${now}_${Math.random().toString(36).slice(2, 7)}`,
    catalogId: params.item.catalogId,
    name: params.item.name,
    description: params.item.description,
    category: params.item.category,
    iconId: params.item.iconId,
    baseWidth: params.item.baseWidth,
    baseHeight: params.item.baseHeight,
    quantity: qty,
    effect: normalizeSurvivalItemEffect(params.item.effect),
    consumableOnUse: params.item.consumableOnUse !== false,
    storedBy: actorName,
    storedAt: now,
  };

  return {
    ok: true,
    storedItem,
    next: {
      ...state,
      fridgeItems: [storedItem, ...state.fridgeItems],
      recentActivity: appendActivity(state.recentActivity, {
        type: "fridge",
        actorName,
        summary: `Guardou ${qty}× ${params.item.name} na Geladeira`,
        timestamp: now,
      }),
      updatedAt: now,
    },
  };
}

export function withdrawFoodFromBaseFridge(
  state: BaseSharedState,
  params: {
    fridgeItemId: string;
    actorName?: string;
    now?: number;
  },
): { ok: true; next: BaseSharedState; withdrawnItem: BaseFridgeItem } | { ok: false; error: string } {
  const target = state.fridgeItems.find((it) => it.id === params.fridgeItemId);
  if (!target) {
    return {
      ok: false,
      error: "Alimento não encontrado na Geladeira (pode já ter sido retirado).",
    };
  }

  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Agente";

  return {
    ok: true,
    withdrawnItem: target,
    next: {
      ...state,
      fridgeItems: state.fridgeItems.filter((it) => it.id !== target.id),
      recentActivity: appendActivity(state.recentActivity, {
        type: "fridge",
        actorName,
        summary: `Retirou ${target.quantity}× ${target.name} da Geladeira`,
        timestamp: now,
      }),
      updatedAt: now,
    },
  };
}

export function getWaterBottleCatalogTemplate() {
  const found = SURVIVAL_ITEM_CATALOG.find(
    (entry) => entry.catalogId === "water_bottle",
  );
  if (found) return found;
  return {
    catalogId: "water_bottle",
    name: "Água Purificada",
    description:
      "Garrafa de água potável filtrada no Filtro de Barro da Base.",
    category: "consumable" as const,
    iconId: "water_bottle" as const,
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "restore_thirst" as const, amount: 2 },
  };
}

export interface BaseNodeEligibility {
  node: BaseSkillNodeDefinition | null;
  isUnlocked: boolean;
  parentUnlocked: boolean;
  hasEnoughWood: boolean;
  hasEnoughScrap: boolean;
  canUnlock: boolean;
  reason?: string;
}

export function evaluateBaseNodeEligibility(
  state: BaseSharedState,
  nodeId: string,
): BaseNodeEligibility {
  const node = NODE_BY_ID.get(nodeId) ?? null;
  if (!node) {
    return {
      node: null,
      isUnlocked: false,
      parentUnlocked: false,
      hasEnoughWood: false,
      hasEnoughScrap: false,
      canUnlock: false,
      reason: "Módulo não encontrado na árvore da Base.",
    };
  }

  const unlockedSet = new Set(state.unlockedNodeIds);
  const isUnlocked = unlockedSet.has(node.id);
  const parentUnlocked = !node.parentId || unlockedSet.has(node.parentId);
  const hasEnoughWood = state.resources.wood >= node.cost.wood;
  const hasEnoughScrap = state.resources.scrap >= node.cost.scrap;

  if (isUnlocked) {
    return {
      node,
      isUnlocked: true,
      parentUnlocked: true,
      hasEnoughWood,
      hasEnoughScrap,
      canUnlock: false,
      reason: "Aprimoramento já desbloqueado.",
    };
  }

  if (!parentUnlocked) {
    const parentNode = node.parentId ? NODE_BY_ID.get(node.parentId) : null;
    return {
      node,
      isUnlocked: false,
      parentUnlocked: false,
      hasEnoughWood,
      hasEnoughScrap,
      canUnlock: false,
      reason: parentNode
        ? `Requer "${parentNode.title}" desbloqueado primeiro.`
        : "Requer o módulo anterior desbloqueado.",
    };
  }

  if (!hasEnoughWood || !hasEnoughScrap) {
    const missing: string[] = [];
    if (!hasEnoughWood) {
      missing.push(`${node.cost.wood - state.resources.wood} Madeira`);
    }
    if (!hasEnoughScrap) {
      missing.push(`${node.cost.scrap - state.resources.scrap} Sucata`);
    }
    return {
      node,
      isUnlocked: false,
      parentUnlocked: true,
      hasEnoughWood,
      hasEnoughScrap,
      canUnlock: false,
      reason: `Recursos insuficientes na Base (faltam ${missing.join(" e ")}).`,
    };
  }

  return {
    node,
    isUnlocked: false,
    parentUnlocked: true,
    hasEnoughWood: true,
    hasEnoughScrap: true,
    canUnlock: true,
  };
}

export function unlockBaseSkillNode(
  state: BaseSharedState,
  params: {
    nodeId: string;
    actorName?: string;
    currentClockTotalMinutes?: number;
    now?: number;
  },
): { ok: true; next: BaseSharedState } | { ok: false; error: string } {
  const check = evaluateBaseNodeEligibility(state, params.nodeId);
  if (!check.canUnlock || !check.node) {
    return {
      ok: false,
      error: check.reason || "Não é possível desbloquear este aprimoramento.",
    };
  }

  const now = params.now ?? Date.now();
  const actorName = params.actorName?.trim().slice(0, 64) || "Agente";
  const node = check.node;
  const nextWood = clampResource(state.resources.wood - node.cost.wood);

  let nextFireplace = state.fireplace;
  if (nextWood === 0 && nextFireplace.isLit) {
    nextFireplace = { ...nextFireplace, isLit: false, accumulatedMinutes: 0 };
  }

  let nextWaterFilter = state.waterFilter;
  if (
    node.id === "sobr_filtro_1" &&
    typeof params.currentClockTotalMinutes === "number" &&
    nextWaterFilter.lastClockTotalMinutes === null
  ) {
    nextWaterFilter = {
      ...nextWaterFilter,
      lastClockTotalMinutes: Math.max(
        0,
        Math.floor(params.currentClockTotalMinutes),
      ),
    };
  }

  return {
    ok: true,
    next: {
      ...state,
      resources: {
        wood: nextWood,
        scrap: clampResource(state.resources.scrap - node.cost.scrap),
      },
      unlockedNodeIds: [...state.unlockedNodeIds, node.id],
      fireplace: nextFireplace,
      waterFilter: nextWaterFilter,
      recentActivity: appendActivity(state.recentActivity, {
        type: "unlock",
        actorName,
        summary: `Desbloqueou ${node.title} (${node.cost.wood} Madeira, ${node.cost.scrap} Sucata)`,
        timestamp: now,
      }),
      updatedAt: now,
    },
  };
}

export function resetBaseSharedState(
  state: BaseSharedState,
  now: number = Date.now(),
): BaseSharedState {
  return {
    roomId: state.roomId,
    resources: { wood: 0, scrap: 0 },
    unlockedNodeIds: [BASE_ROOT_NODE_ID],
    fireplace: createDefaultFireplaceState(),
    waterFilter: createDefaultWaterFilterState(),
    fridgeItems: [],
    recentActivity: [],
    resetEpoch: state.resetEpoch + 1,
    updatedAt: Number.isFinite(now) && now > 0 ? Math.floor(now) : Date.now(),
  };
}

export function detectBaseResourceKind(
  item: Pick<SurvivalInventoryItem, "catalogId" | "iconId" | "name">,
): BaseResourceKind | null {
  if (item.catalogId === "wood" || item.iconId === "wood") return "wood";
  if (item.catalogId === "scrap" || item.iconId === "scrap") return "scrap";

  const normalizedName = (item.name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

  if (normalizedName === "madeira" || normalizedName.startsWith("madeira ")) {
    return "wood";
  }
  if (normalizedName === "sucata" || normalizedName.startsWith("sucata ")) {
    return "scrap";
  }

  return null;
}

export function countInventoryBaseResources(
  inventory: SurvivalInventoryState | null | undefined,
): BaseResources {
  if (!inventory || !Array.isArray(inventory.items)) {
    return { wood: 0, scrap: 0 };
  }
  let wood = 0;
  let scrap = 0;
  for (const item of inventory.items) {
    const kind = detectBaseResourceKind(item);
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (kind === "wood") wood += qty;
    else if (kind === "scrap") scrap += qty;
  }
  return { wood, scrap };
}

export function consumeInventoryBaseResources(
  inventory: SurvivalInventoryState,
  toConsume: BaseResources,
): { ok: true; next: SurvivalInventoryState } | { ok: false; error: string } {
  const reqWood = clampResource(toConsume.wood);
  const reqScrap = clampResource(toConsume.scrap);

  const available = countInventoryBaseResources(inventory);
  if (reqWood > available.wood || reqScrap > available.scrap) {
    return {
      ok: false,
      error: "Quantidade insuficiente de Madeira ou Sucata na maleta.",
    };
  }

  let remWood = reqWood;
  let remScrap = reqScrap;
  const nextItems: SurvivalInventoryItem[] = [];

  for (const item of inventory.items) {
    const kind = detectBaseResourceKind(item);
    if (kind === "wood" && remWood > 0) {
      const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
      const deduct = Math.min(qty, remWood);
      remWood -= deduct;
      const leftover = qty - deduct;
      if (leftover > 0) {
        nextItems.push({ ...item, quantity: leftover });
      }
      continue;
    }
    if (kind === "scrap" && remScrap > 0) {
      const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
      const deduct = Math.min(qty, remScrap);
      remScrap -= deduct;
      const leftover = qty - deduct;
      if (leftover > 0) {
        nextItems.push({ ...item, quantity: leftover });
      }
      continue;
    }
    nextItems.push(item);
  }

  return {
    ok: true,
    next: {
      ...inventory,
      items: nextItems,
    },
  };
}
