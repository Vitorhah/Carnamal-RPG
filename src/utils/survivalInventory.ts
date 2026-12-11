import type {
  ItemRotationDegrees,
  PlacementValidationResult,
  SurvivalInventoryGridConfig,
  SurvivalInventoryItem,
  SurvivalInventoryState,
  SurvivalItemCatalogEntry,
  SurvivalItemCategory,
  SurvivalItemEffect,
  SurvivalItemIconId,
} from "../types/survivalInventory";

export const DEFAULT_GRID_COLS = 8;
export const DEFAULT_GRID_ROWS = 5;
export const MIN_GRID_COLS = 6;
export const MAX_GRID_COLS = 10;
export const MIN_GRID_ROWS = 4;
export const MAX_GRID_ROWS = 8;

export const SURVIVAL_CATEGORY_META: Record<
  SurvivalItemCategory,
  {
    label: string;
    shortLabel: string;
    accentColor: string;
    borderColor: string;
    tileBg: string;
  }
> = {
  consumable: {
    label: "Consumível",
    shortLabel: "CONS",
    accentColor: "#fb923c",
    borderColor: "rgba(249, 115, 22, 0.5)",
    tileBg: "linear-gradient(145deg, rgba(42, 22, 14, 0.92) 0%, rgba(20, 12, 10, 0.96) 100%)",
  },
  weapon: {
    label: "Armamento",
    shortLabel: "ARMA",
    accentColor: "#f87171",
    borderColor: "rgba(181, 42, 48, 0.6)",
    tileBg: "linear-gradient(145deg, rgba(46, 15, 19, 0.92) 0%, rgba(20, 9, 12, 0.96) 100%)",
  },
  equipment: {
    label: "Equipamento",
    shortLabel: "EQUIP",
    accentColor: "#93c5fd",
    borderColor: "rgba(96, 165, 250, 0.45)",
    tileBg: "linear-gradient(145deg, rgba(19, 27, 42, 0.92) 0%, rgba(11, 15, 24, 0.96) 100%)",
  },
  tool: {
    label: "Ferramenta",
    shortLabel: "FERR",
    accentColor: "#fbbf24",
    borderColor: "rgba(245, 158, 11, 0.48)",
    tileBg: "linear-gradient(145deg, rgba(38, 28, 14, 0.92) 0%, rgba(18, 14, 9, 0.96) 100%)",
  },
  resource: {
    label: "Recurso",
    shortLabel: "REC",
    accentColor: "#6ee7b7",
    borderColor: "rgba(52, 211, 153, 0.45)",
    tileBg: "linear-gradient(145deg, rgba(16, 34, 28, 0.92) 0%, rgba(10, 18, 16, 0.96) 100%)",
  },
  key_item: {
    label: "Chave / Evidência",
    shortLabel: "CHAVE",
    accentColor: "#d8b4fe",
    borderColor: "rgba(168, 85, 247, 0.5)",
    tileBg: "linear-gradient(145deg, rgba(32, 18, 44, 0.92) 0%, rgba(16, 10, 22, 0.96) 100%)",
  },
};

export const VALID_ITEM_CATEGORIES: readonly SurvivalItemCategory[] = [
  "consumable",
  "weapon",
  "equipment",
  "tool",
  "resource",
  "key_item",
];

export const VALID_ITEM_ICON_IDS: readonly SurvivalItemIconId[] = [
  "knife",
  "pistol",
  "shotgun",
  "axe",
  "crowbar",
  "canned_food",
  "ration_bar",
  "canteen",
  "water_bottle",
  "hot_meal",
  "medkit",
  "bandage",
  "pills",
  "herb",
  "flashlight",
  "lighter",
  "lockpick",
  "radio",
  "ammo",
  "battery",
  "candle",
  "wood",
  "scrap",
  "key",
  "cassette",
  "document",
  "generic",
];

/**
 * Catálogo extensível de itens de sobrevivência para o modo Carnamal / Demologia.
 * Novos itens podem ser adicionados diretamente nesta lista sem reescrever a grade.
 */
export const SURVIVAL_ITEM_CATALOG: readonly SurvivalItemCatalogEntry[] = [
  {
    catalogId: "canned_food",
    name: "Ração Enlatada",
    description: "Carne e legumes preservados em lata metálica. Sacia boa parte da fome diária.",
    category: "consumable",
    iconId: "canned_food",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "restore_hunger", amount: 3 },
  },
  {
    catalogId: "ration_bar",
    name: "Carne Seca / Ração Seca",
    description: "Porção compacta de emergência. Ocupa apenas 1 célula e reduz a fome.",
    category: "consumable",
    iconId: "ration_bar",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 2,
    consumableOnUse: true,
    effect: { type: "restore_hunger", amount: 1 },
  },
  {
    catalogId: "canteen",
    name: "Cantil de Água",
    description: "Cantil metálico isolado com água potável para combater a desidratação.",
    category: "consumable",
    iconId: "canteen",
    baseWidth: 1,
    baseHeight: 2,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "restore_thirst", amount: 3 },
  },
  {
    catalogId: "water_bottle",
    name: "Água Purificada",
    description: "Frasco lacrado de água limpa. Fácil de encaixar nos cantos da maleta.",
    category: "consumable",
    iconId: "water_bottle",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "restore_thirst", amount: 2 },
  },
  {
    catalogId: "hot_meal",
    name: "Ensopado de Campanha",
    description: "Refeição completa e hidratante. Ocupa bastante espaço, mas restaura Fome e Sede.",
    category: "consumable",
    iconId: "hot_meal",
    baseWidth: 2,
    baseHeight: 2,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "restore_hunger_thirst", hunger: 4, thirst: 2 },
  },
  {
    catalogId: "medkit",
    name: "Kit Médico de Emergência",
    description: "Caixa clínica com antisséptico, sutura e gaze compressiva para ferimentos graves.",
    category: "consumable",
    iconId: "medkit",
    baseWidth: 2,
    baseHeight: 2,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "heal_hp", amount: 12 },
  },
  {
    catalogId: "bandage",
    name: "Bandagem Estéril",
    description: "Faixa cirúrgica para estancar sangramentos e recuperar HP rapidamente.",
    category: "consumable",
    iconId: "bandage",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "heal_hp", amount: 5 },
  },
  {
    catalogId: "pills",
    name: "Calmante Clínico",
    description: "Sedativo leve que estabiliza tremores e recupera Sanidade Mental (SM).",
    category: "consumable",
    iconId: "pills",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 2,
    consumableOnUse: true,
    effect: { type: "restore_sm", amount: 6 },
  },
  {
    catalogId: "herb",
    name: "Erva Medicinal",
    description: "Planta amarga usada em infusões rústicas para aliviar dores leves.",
    category: "resource",
    iconId: "herb",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: true,
    effect: { type: "heal_hp", amount: 3 },
  },
  {
    catalogId: "knife",
    name: "Faca de Caça",
    description: "Lâmina firme de aço escuro. Útil para combate próximo e corte de cordas.",
    category: "weapon",
    iconId: "knife",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "roll_formula", formula: "1d4+FOR", label: "Golpe de Faca" },
  },
  {
    catalogId: "pistol",
    name: "Revólver .38",
    description: "Arma curta confiável de tambor duplo. Exige munição .38.",
    category: "weapon",
    iconId: "pistol",
    baseWidth: 2,
    baseHeight: 2,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "roll_formula", formula: "1d10+AGL", label: "Disparo .38" },
  },
  {
    catalogId: "shotgun",
    name: "Espingarda Serrada",
    description: "Armamento pesado de alto impacto em curta distância. Consome 6 células.",
    category: "weapon",
    iconId: "shotgun",
    baseWidth: 3,
    baseHeight: 2,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "roll_formula", formula: "2d8+AGL", label: "Disparo de Espingarda" },
  },
  {
    catalogId: "axe",
    name: "Machado de Incêndio",
    description: "Ferramenta pesada capaz de arrombar portas travadas ou conter ameaças.",
    category: "weapon",
    iconId: "axe",
    baseWidth: 3,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "roll_formula", formula: "1d10+FOR", label: "Golpe de Machado" },
  },
  {
    catalogId: "crowbar",
    name: "Pé de Cabra",
    description: "Barra de ferro forjado para abrir caixas seladas e frestas.",
    category: "tool",
    iconId: "crowbar",
    baseWidth: 3,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "roll_formula", formula: "1d6+FOR", label: "Forçar / Golpear" },
  },
  {
    catalogId: "flashlight",
    name: "Lanterna Tática",
    description: "Lanterna metálica de feixe estreito indispensável na escuridão.",
    category: "equipment",
    iconId: "flashlight",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "radio",
    name: "Rádio Comunicador",
    description: "Transceptor portátil de curto alcance sintonizado na frequência da equipe.",
    category: "equipment",
    iconId: "radio",
    baseWidth: 1,
    baseHeight: 2,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "lockpick",
    name: "Kit de Arrombamento",
    description: "Estojo fino com gazuas e tensionadores de aço.",
    category: "tool",
    iconId: "lockpick",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "roll_formula", formula: "2d6+AGL", label: "Teste de Gazua" },
  },
  {
    catalogId: "lighter",
    name: "Isqueiro de Metal",
    description: "Chama baixa resistente ao vento frio. Ajuda a iluminar e acender velas.",
    category: "tool",
    iconId: "lighter",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "ammo",
    name: "Caixa de Munição",
    description: "Cartuchos embalados para recarga em situações críticas.",
    category: "resource",
    iconId: "ammo",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 6,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "battery",
    name: "Pilhas / Bateria",
    description: "Células de energia para lanterna tática e rádio.",
    category: "resource",
    iconId: "battery",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 2,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "candle",
    name: "Vela de Sebo",
    description: "Vela vermelha densa usada em vigílias noturnas ou rituais improvisados.",
    category: "resource",
    iconId: "candle",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 3,
    consumableOnUse: true,
    effect: { type: "restore_sm", amount: 2 },
  },
  {
    catalogId: "wood",
    name: "Madeira",
    description: "Tábuas e vigas aproveitáveis para reforçar estruturas e construir melhorias na Base.",
    category: "resource",
    iconId: "wood",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "scrap",
    name: "Sucata",
    description: "Chapas metálicas, parafusos e peças recuperadas usadas em oficinas e aprimoramentos da Base.",
    category: "resource",
    iconId: "scrap",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "key",
    name: "Chave Enferrujada",
    description: "Chave antiga marcada com iniciais gastas.",
    category: "key_item",
    iconId: "key",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "cassette",
    name: "Fita Cassete Marcada",
    description: "Registro magnético encontrado no local do incidente.",
    category: "key_item",
    iconId: "cassette",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
  {
    catalogId: "document",
    name: "Dossiê Confidencial",
    description: "Pasta selada contendo anotações de campo e recortes rasgados.",
    category: "key_item",
    iconId: "document",
    baseWidth: 2,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  },
];

export function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeRotation(raw: unknown): ItemRotationDegrees {
  const num = Number(raw);
  if (num === 90 || num === 180 || num === 270) return num;
  return 0;
}

export function getNextRotation(
  current: ItemRotationDegrees,
  clockwise: boolean = true,
): ItemRotationDegrees {
  const delta = clockwise ? 90 : 270;
  return (((current + delta) % 360) as ItemRotationDegrees) || 0;
}

export function getEffectiveDimensions(
  item: Pick<SurvivalInventoryItem, "baseWidth" | "baseHeight" | "rotation">,
): { width: number; height: number } {
  const rotated = item.rotation === 90 || item.rotation === 270;
  return rotated
    ? { width: item.baseHeight, height: item.baseWidth }
    : { width: item.baseWidth, height: item.baseHeight };
}

export function createDefaultGridConfig(): SurvivalInventoryGridConfig {
  return {
    cols: DEFAULT_GRID_COLS,
    rows: DEFAULT_GRID_ROWS,
  };
}

export function createDefaultSurvivalInventoryState(): SurvivalInventoryState {
  return {
    grid: createDefaultGridConfig(),
    items: [],
    migratedLegacy: false,
  };
}

export function generateSurvivalItemId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `inv_${crypto.randomUUID()}`;
  }
  return `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeSurvivalItemEffect(raw: unknown): SurvivalItemEffect {
  if (!raw || typeof raw !== "object") return { type: "none" };
  const obj = raw as Record<string, unknown>;
  switch (obj.type) {
    case "restore_hunger":
      return { type: "restore_hunger", amount: clampInt(obj.amount, 1, 12, 1) };
    case "restore_thirst":
      return { type: "restore_thirst", amount: clampInt(obj.amount, 1, 12, 1) };
    case "restore_hunger_thirst":
      return {
        type: "restore_hunger_thirst",
        hunger: clampInt(obj.hunger, 0, 12, 1),
        thirst: clampInt(obj.thirst, 0, 12, 1),
      };
    case "heal_hp":
      return { type: "heal_hp", amount: clampInt(obj.amount, 1, 200, 5) };
    case "restore_sm":
      return { type: "restore_sm", amount: clampInt(obj.amount, 1, 200, 5) };
    case "roll_formula": {
      const formula = typeof obj.formula === "string" ? obj.formula.trim().slice(0, 48) : "";
      if (!formula) return { type: "none" };
      const label =
        typeof obj.label === "string" && obj.label.trim()
          ? obj.label.trim().slice(0, 48)
          : undefined;
      return { type: "roll_formula", formula, label };
    }
    default:
      return { type: "none" };
  }
}

export function canPlaceItemInGrid(
  grid: SurvivalInventoryGridConfig,
  items: readonly SurvivalInventoryItem[],
  candidate: {
    x: number;
    y: number;
    width: number;
    height: number;
  },
  ignoreItemId?: string,
): PlacementValidationResult {
  if (
    !Number.isInteger(candidate.x) ||
    !Number.isInteger(candidate.y) ||
    !Number.isInteger(candidate.width) ||
    !Number.isInteger(candidate.height) ||
    candidate.width < 1 ||
    candidate.height < 1
  ) {
    return { valid: false, reason: "out_of_bounds", collidingIds: [] };
  }

  if (
    candidate.x < 0 ||
    candidate.y < 0 ||
    candidate.x + candidate.width > grid.cols ||
    candidate.y + candidate.height > grid.rows
  ) {
    return { valid: false, reason: "out_of_bounds", collidingIds: [] };
  }

  const collidingIds: string[] = [];
  for (const other of items) {
    if (ignoreItemId && other.id === ignoreItemId) continue;
    const otherDims = getEffectiveDimensions(other);
    const overlapsX =
      candidate.x < other.x + otherDims.width &&
      candidate.x + candidate.width > other.x;
    const overlapsY =
      candidate.y < other.y + otherDims.height &&
      candidate.y + candidate.height > other.y;
    if (overlapsX && overlapsY) {
      collidingIds.push(other.id);
    }
  }

  if (collidingIds.length > 0) {
    return { valid: false, reason: "collision", collidingIds };
  }

  return { valid: true, collidingIds: [] };
}

export function findFirstAvailableSlot(
  grid: SurvivalInventoryGridConfig,
  items: readonly SurvivalInventoryItem[],
  baseWidth: number,
  baseHeight: number,
  preferredRotation: ItemRotationDegrees = 0,
  allowRotate: boolean = true,
): { x: number; y: number; rotation: ItemRotationDegrees } | null {
  const rotationsToTry: ItemRotationDegrees[] =
    allowRotate && baseWidth !== baseHeight
      ? [preferredRotation, getNextRotation(preferredRotation, true)]
      : [preferredRotation];

  for (const rotation of rotationsToTry) {
    const dims = getEffectiveDimensions({ baseWidth, baseHeight, rotation });
    for (let y = 0; y <= grid.rows - dims.height; y++) {
      for (let x = 0; x <= grid.cols - dims.width; x++) {
        const res = canPlaceItemInGrid(grid, items, {
          x,
          y,
          width: dims.width,
          height: dims.height,
        });
        if (res.valid) {
          return { x, y, rotation };
        }
      }
    }
  }

  return null;
}

export function computeOccupiedCellCount(
  items: readonly SurvivalInventoryItem[],
): number {
  let total = 0;
  for (const item of items) {
    total += item.baseWidth * item.baseHeight;
  }
  return total;
}

export function addItemToSurvivalInventory(
  state: SurvivalInventoryState,
  draft: Omit<SurvivalInventoryItem, "id" | "x" | "y" | "rotation"> & {
    id?: string;
    preferredX?: number;
    preferredY?: number;
    preferredRotation?: ItemRotationDegrees;
  },
): { ok: true; next: SurvivalInventoryState; addedItem: SurvivalInventoryItem } | { ok: false; error: string } {
  const baseWidth = clampInt(draft.baseWidth, 1, 6, 1);
  const baseHeight = clampInt(draft.baseHeight, 1, 6, 1);
  const initialRotation = normalizeRotation(draft.preferredRotation ?? 0);

  let placement: { x: number; y: number; rotation: ItemRotationDegrees } | null =
    null;

  if (
    typeof draft.preferredX === "number" &&
    typeof draft.preferredY === "number"
  ) {
    const dims = getEffectiveDimensions({
      baseWidth,
      baseHeight,
      rotation: initialRotation,
    });
    const check = canPlaceItemInGrid(state.grid, state.items, {
      x: draft.preferredX,
      y: draft.preferredY,
      width: dims.width,
      height: dims.height,
    });
    if (check.valid) {
      placement = {
        x: draft.preferredX,
        y: draft.preferredY,
        rotation: initialRotation,
      };
    }
  }

  if (!placement) {
    placement = findFirstAvailableSlot(
      state.grid,
      state.items,
      baseWidth,
      baseHeight,
      initialRotation,
      true,
    );
  }

  if (!placement) {
    return {
      ok: false,
      error: `Sem espaço na maleta para ${draft.name} (${baseWidth}×${baseHeight}). Reorganize ou descarte algum item.`,
    };
  }

  const addedItem: SurvivalInventoryItem = {
    id: draft.id || generateSurvivalItemId(),
    catalogId: draft.catalogId,
    name: draft.name.trim().slice(0, 64) || "Item",
    description: draft.description.trim().slice(0, 320),
    category: VALID_ITEM_CATEGORIES.includes(draft.category)
      ? draft.category
      : "resource",
    iconId: VALID_ITEM_ICON_IDS.includes(draft.iconId)
      ? draft.iconId
      : "generic",
    baseWidth,
    baseHeight,
    rotation: placement.rotation,
    x: placement.x,
    y: placement.y,
    quantity: clampInt(draft.quantity, 1, 999, 1),
    effect: normalizeSurvivalItemEffect(draft.effect),
    consumableOnUse: Boolean(draft.consumableOnUse),
  };

  return {
    ok: true,
    addedItem,
    next: {
      ...state,
      items: [...state.items, addedItem],
    },
  };
}

export function moveOrRotateItemInInventory(
  state: SurvivalInventoryState,
  itemId: string,
  targetX: number,
  targetY: number,
  targetRotation: ItemRotationDegrees,
): { ok: true; next: SurvivalInventoryState } | { ok: false; validation: PlacementValidationResult } {
  const existing = state.items.find((it) => it.id === itemId);
  if (!existing) {
    return {
      ok: false,
      validation: { valid: false, reason: "out_of_bounds", collidingIds: [] },
    };
  }

  const dims = getEffectiveDimensions({
    baseWidth: existing.baseWidth,
    baseHeight: existing.baseHeight,
    rotation: targetRotation,
  });

  const validation = canPlaceItemInGrid(
    state.grid,
    state.items,
    {
      x: targetX,
      y: targetY,
      width: dims.width,
      height: dims.height,
    },
    itemId,
  );

  if (!validation.valid) {
    return { ok: false, validation };
  }

  return {
    ok: true,
    next: {
      ...state,
      items: state.items.map((it) =>
        it.id === itemId
          ? {
              ...it,
              x: targetX,
              y: targetY,
              rotation: targetRotation,
            }
          : it,
      ),
    },
  };
}

export function rotateItemInPlace(
  state: SurvivalInventoryState,
  itemId: string,
  clockwise: boolean = true,
): { ok: true; next: SurvivalInventoryState } | { ok: false; validation: PlacementValidationResult } {
  const existing = state.items.find((it) => it.id === itemId);
  if (!existing) {
    return {
      ok: false,
      validation: { valid: false, reason: "out_of_bounds", collidingIds: [] },
    };
  }

  const nextRot = getNextRotation(existing.rotation, clockwise);
  return moveOrRotateItemInInventory(
    state,
    itemId,
    existing.x,
    existing.y,
    nextRot,
  );
}

export function removeItemFromSurvivalInventory(
  state: SurvivalInventoryState,
  itemId: string,
): SurvivalInventoryState {
  return {
    ...state,
    items: state.items.filter((it) => it.id !== itemId),
  };
}

export function updateItemQuantityInSurvivalInventory(
  state: SurvivalInventoryState,
  itemId: string,
  nextQuantity: number,
): SurvivalInventoryState {
  const qty = Math.round(nextQuantity);
  if (!Number.isFinite(qty) || qty <= 0) {
    return removeItemFromSurvivalInventory(state, itemId);
  }
  const clamped = Math.min(999, qty);
  return {
    ...state,
    items: state.items.map((it) =>
      it.id === itemId ? { ...it, quantity: clamped } : it,
    ),
  };
}

export function extractDiceFormulaFromText(text: string): string | null {
  if (!text) return null;
  const match = text.match(/\b\d+d\d+(?:\s*[+-]\s*[\w\d]+)?\b/i);
  return match ? match[0].replace(/\s+/g, "") : null;
}

/**
 * Normaliza `survivalInventory` garantindo que nenhum item salvo fora dos limites
 * ou sobreposto corrompa a grade, e migra automaticamente itens legados da lista antiga
 * caso `survivalInventory` ainda não exista na ficha.
 */
export function normalizeSurvivalInventoryState(
  raw: unknown,
  legacySlots?: unknown,
): SurvivalInventoryState {
  const defaultState = createDefaultSurvivalInventoryState();

  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    const rawGrid = (obj.grid ?? {}) as Record<string, unknown>;
    const grid: SurvivalInventoryGridConfig = {
      cols: clampInt(rawGrid.cols, MIN_GRID_COLS, MAX_GRID_COLS, DEFAULT_GRID_COLS),
      rows: clampInt(rawGrid.rows, MIN_GRID_ROWS, MAX_GRID_ROWS, DEFAULT_GRID_ROWS),
    };

    const acceptedItems: SurvivalInventoryItem[] = [];
    const seenIds = new Set<string>();
    const rawItems = Array.isArray(obj.items) ? obj.items : [];

    for (const entry of rawItems) {
      if (!entry || typeof entry !== "object") continue;
      const e = entry as Record<string, unknown>;
      const id =
        typeof e.id === "string" && e.id.trim()
          ? e.id.trim().slice(0, 64)
          : generateSurvivalItemId();
      if (seenIds.has(id)) continue;

      const baseWidth = clampInt(e.baseWidth, 1, 6, 1);
      const baseHeight = clampInt(e.baseHeight, 1, 6, 1);
      const rotation = normalizeRotation(e.rotation);
      const dims = getEffectiveDimensions({ baseWidth, baseHeight, rotation });

      const x = clampInt(e.x, 0, Math.max(0, grid.cols - dims.width), 0);
      const y = clampInt(e.y, 0, Math.max(0, grid.rows - dims.height), 0);

      const candidateCheck = canPlaceItemInGrid(grid, acceptedItems, {
        x,
        y,
        width: dims.width,
        height: dims.height,
      });

      let finalX = x;
      let finalY = y;
      let finalRot = rotation;

      if (!candidateCheck.valid) {
        const fallback = findFirstAvailableSlot(
          grid,
          acceptedItems,
          baseWidth,
          baseHeight,
          rotation,
          true,
        );
        if (!fallback) continue;
        finalX = fallback.x;
        finalY = fallback.y;
        finalRot = fallback.rotation;
      }

      seenIds.add(id);
      acceptedItems.push({
        id,
        catalogId:
          typeof e.catalogId === "string" && e.catalogId.trim()
            ? e.catalogId.trim().slice(0, 48)
            : undefined,
        name:
          typeof e.name === "string" && e.name.trim()
            ? e.name.trim().slice(0, 64)
            : "Item",
        description:
          typeof e.description === "string" ? e.description.trim().slice(0, 320) : "",
        category: VALID_ITEM_CATEGORIES.includes(e.category as SurvivalItemCategory)
          ? (e.category as SurvivalItemCategory)
          : "resource",
        iconId: VALID_ITEM_ICON_IDS.includes(e.iconId as SurvivalItemIconId)
          ? (e.iconId as SurvivalItemIconId)
          : "generic",
        baseWidth,
        baseHeight,
        rotation: finalRot,
        x: finalX,
        y: finalY,
        quantity: clampInt(e.quantity, 1, 999, 1),
        effect: normalizeSurvivalItemEffect(e.effect),
        consumableOnUse: Boolean(e.consumableOnUse),
      });
    }

    return {
      grid,
      items: acceptedItems,
      migratedLegacy: Boolean(obj.migratedLegacy),
    };
  }

  // Migração não-destrutiva de fichas que já possuíam texto nos 6 slots antigos
  if (Array.isArray(legacySlots)) {
    let migrated: SurvivalInventoryState = { ...defaultState, migratedLegacy: true };
    for (let idx = 0; idx < legacySlots.length; idx++) {
      const text = typeof legacySlots[idx] === "string" ? legacySlots[idx].trim() : "";
      if (!text) continue;
      const formula = extractDiceFormulaFromText(text);
      const res = addItemToSurvivalInventory(migrated, {
        name: text.slice(0, 64),
        description: "Item migrado dos registros anteriores da ficha.",
        category: formula ? "weapon" : "resource",
        iconId: formula ? "knife" : "generic",
        baseWidth: formula ? 2 : 1,
        baseHeight: 1,
        quantity: 1,
        consumableOnUse: false,
        effect: formula ? { type: "roll_formula", formula } : { type: "none" },
      });
      if (res.ok) {
        migrated = res.next;
      }
    }
    return migrated;
  }

  return defaultState;
}

export function formatEffectSummary(effect: SurvivalItemEffect): string {
  switch (effect.type) {
    case "restore_hunger":
      return `+${effect.amount} Fome`;
    case "restore_thirst":
      return `+${effect.amount} Sede`;
    case "restore_hunger_thirst": {
      const parts: string[] = [];
      if (effect.hunger > 0) parts.push(`+${effect.hunger} Fome`);
      if (effect.thirst > 0) parts.push(`+${effect.thirst} Sede`);
      return parts.join(" · ");
    }
    case "heal_hp":
      return `+${effect.amount} HP`;
    case "restore_sm":
      return `+${effect.amount} SM`;
    case "roll_formula":
      return `Rolar ${effect.formula}`;
    default:
      return "";
  }
}
