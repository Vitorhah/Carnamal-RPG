import type {
  MasterSurvivalCatalogState,
  SurvivalChestDispatch,
  SurvivalChestItemEntry,
  SurvivalItemCatalogEntry,
  SurvivalItemCategory,
  SurvivalItemEffect,
  SurvivalItemIconId,
} from "../types/survivalInventory";
import {
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
  SURVIVAL_ITEM_CATALOG,
  VALID_ITEM_CATEGORIES,
  VALID_ITEM_ICON_IDS,
  normalizeSurvivalItemEffect,
} from "./survivalInventory";
import { sanitizeRoomKey } from "./tabletopCustomization";

export function getSurvivalCatalogRecordId(roomId: string): string {
  return `SURVIVAL_CATALOG_${sanitizeRoomKey(roomId)}`;
}

export function getSurvivalCatalogLocalKey(roomId: string): string {
  return `demologia_survival_catalog_v1_${sanitizeRoomKey(roomId)}`;
}

export function getSurvivalChestPlayerRecordId(
  roomId: string,
  playerId: string,
): string {
  const safePlayer = String(playerId || "local")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  return `SURVIVAL_CHEST_${sanitizeRoomKey(roomId)}_${safePlayer || "local"}`;
}

export function getSurvivalChestLocalKey(
  roomId: string,
  playerId: string,
): string {
  const safePlayer = String(playerId || "local")
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, "_");
  return `demologia_survival_chests_v1_${sanitizeRoomKey(roomId)}_${safePlayer || "local"}`;
}

export function getSeenChestsLocalKey(playerId: string | null): string {
  return `demologia_survival_chests_dismissed_${playerId || "local"}`;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export const CURRENT_SURVIVAL_CATALOG_VERSION = 2;

const BUILT_IN_CATALOG_MIGRATIONS: ReadonlyArray<{
  version: number;
  catalogIds: readonly string[];
}> = [
  {
    version: 2,
    catalogIds: ["wood", "scrap"],
  },
];

const BUILT_IN_CATALOG_ID_SET = new Set(
  SURVIVAL_ITEM_CATALOG.map((entry) => entry.catalogId),
);

export function isBuiltInCatalogId(catalogId: string): boolean {
  return BUILT_IN_CATALOG_ID_SET.has(catalogId);
}

export function createDefaultMasterCatalog(): SurvivalItemCatalogEntry[] {
  return SURVIVAL_ITEM_CATALOG.map((entry) => ({
    ...entry,
    effect: { ...entry.effect },
  }));
}

export function createDefaultMasterCatalogState(
  now: number = Date.now(),
): MasterSurvivalCatalogState {
  return {
    items: createDefaultMasterCatalog(),
    updatedAt: now,
    catalogVersion: CURRENT_SURVIVAL_CATALOG_VERSION,
    deletedDefaultIds: [],
  };
}

export function normalizeCatalogEntry(
  raw: unknown,
  fallbackIndex: number = 0,
): SurvivalItemCatalogEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim().slice(0, 64) : "";
  if (!name) return null;

  const rawId =
    typeof r.catalogId === "string" && r.catalogId.trim()
      ? r.catalogId.trim().slice(0, 64)
      : `item_${Date.now().toString(36)}_${fallbackIndex}`;

  const category = VALID_ITEM_CATEGORIES.includes(
    r.category as SurvivalItemCategory,
  )
    ? (r.category as SurvivalItemCategory)
    : "resource";

  const iconId = VALID_ITEM_ICON_IDS.includes(r.iconId as SurvivalItemIconId)
    ? (r.iconId as SurvivalItemIconId)
    : "generic";

  const baseWidth = clampInt(r.baseWidth, 1, DEFAULT_GRID_COLS, 1);
  const baseHeight = clampInt(r.baseHeight, 1, DEFAULT_GRID_ROWS, 1);
  const defaultQuantity = clampInt(r.defaultQuantity, 1, 99, 1);
  const effect = normalizeSurvivalItemEffect(r.effect);

  return {
    catalogId: rawId,
    name,
    description:
      typeof r.description === "string" ? r.description.trim().slice(0, 320) : "",
    category,
    iconId,
    baseWidth,
    baseHeight,
    defaultQuantity,
    consumableOnUse: Boolean(r.consumableOnUse),
    effect,
  };
}

export function normalizeMasterCatalogState(
  raw: unknown,
): MasterSurvivalCatalogState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createDefaultMasterCatalogState(0);
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) {
    return createDefaultMasterCatalogState(0);
  }
  const seen = new Set<string>();
  const items: SurvivalItemCatalogEntry[] = [];
  obj.items.forEach((entry, idx) => {
    const normalized = normalizeCatalogEntry(entry, idx);
    if (!normalized || seen.has(normalized.catalogId)) return;
    seen.add(normalized.catalogId);
    items.push(normalized);
  });

  const rawVersion = Number(obj.catalogVersion);
  const previousVersion =
    Number.isFinite(rawVersion) && rawVersion >= 1 ? Math.floor(rawVersion) : 1;

  const deletedDefaultIds = Array.isArray(obj.deletedDefaultIds)
    ? Array.from(
        new Set(
          obj.deletedDefaultIds.filter(
            (id): id is string => typeof id === "string" && id.trim().length > 0,
          ),
        ),
      )
    : [];
  const deletedSet = new Set(deletedDefaultIds);

  // Migra catálogos salvos antes da introdução de novos itens padrão (ex.: Madeira e Sucata),
  // sem reintroduzir itens numa lista explicitamente esvaziada ou deletados após a migração.
  if (items.length > 0 && previousVersion < CURRENT_SURVIVAL_CATALOG_VERSION) {
    for (const migration of BUILT_IN_CATALOG_MIGRATIONS) {
      if (previousVersion >= migration.version) continue;
      for (const catalogId of migration.catalogIds) {
        if (seen.has(catalogId) || deletedSet.has(catalogId)) continue;
        const builtIn = SURVIVAL_ITEM_CATALOG.find(
          (entry) => entry.catalogId === catalogId,
        );
        if (!builtIn) continue;
        seen.add(builtIn.catalogId);
        items.push({
          ...builtIn,
          effect: { ...builtIn.effect },
        });
      }
    }
  }

  const updatedAt = Number(obj.updatedAt);
  return {
    items,
    updatedAt: Number.isFinite(updatedAt) && updatedAt > 0 ? updatedAt : 0,
    catalogVersion: Math.max(previousVersion, CURRENT_SURVIVAL_CATALOG_VERSION),
    deletedDefaultIds,
  };
}

export interface CatalogItemDraft {
  catalogId?: string;
  name: string;
  description: string;
  category: SurvivalItemCategory;
  iconId: SurvivalItemIconId;
  baseWidth: number;
  baseHeight: number;
  defaultQuantity: number;
  consumableOnUse: boolean;
  effect: SurvivalItemEffect;
}

export function upsertMasterCatalogItem(
  items: readonly SurvivalItemCatalogEntry[],
  draft: CatalogItemDraft,
): { ok: true; next: SurvivalItemCatalogEntry[]; savedItem: SurvivalItemCatalogEntry } | { ok: false; error: string } {
  const cleanName = draft.name.trim().slice(0, 64);
  if (!cleanName) {
    return { ok: false, error: "Informe o nome do item." };
  }

  const catalogId =
    typeof draft.catalogId === "string" && draft.catalogId.trim()
      ? draft.catalogId.trim().slice(0, 64)
      : `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

  const savedItem: SurvivalItemCatalogEntry = {
    catalogId,
    name: cleanName,
    description: draft.description.trim().slice(0, 320),
    category: VALID_ITEM_CATEGORIES.includes(draft.category)
      ? draft.category
      : "resource",
    iconId: VALID_ITEM_ICON_IDS.includes(draft.iconId)
      ? draft.iconId
      : "generic",
    baseWidth: clampInt(draft.baseWidth, 1, DEFAULT_GRID_COLS, 1),
    baseHeight: clampInt(draft.baseHeight, 1, DEFAULT_GRID_ROWS, 1),
    defaultQuantity: clampInt(draft.defaultQuantity, 1, 99, 1),
    consumableOnUse: Boolean(draft.consumableOnUse),
    effect: normalizeSurvivalItemEffect(draft.effect),
  };

  const exists = items.some((it) => it.catalogId === catalogId);
  const next = exists
    ? items.map((it) => (it.catalogId === catalogId ? savedItem : it))
    : [savedItem, ...items];

  return { ok: true, next, savedItem };
}

export function deleteMasterCatalogItem(
  items: readonly SurvivalItemCatalogEntry[],
  catalogId: string,
): SurvivalItemCatalogEntry[] {
  return items.filter((it) => it.catalogId !== catalogId);
}

export function createChestItemEntryFromCatalog(
  entry: SurvivalItemCatalogEntry,
  quantityOverride?: number,
): SurvivalChestItemEntry {
  return {
    chestItemId: `ci_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    catalogId: entry.catalogId,
    name: entry.name,
    description: entry.description,
    category: entry.category,
    iconId: entry.iconId,
    baseWidth: clampInt(entry.baseWidth, 1, DEFAULT_GRID_COLS, 1),
    baseHeight: clampInt(entry.baseHeight, 1, DEFAULT_GRID_ROWS, 1),
    quantity: clampInt(
      quantityOverride ?? entry.defaultQuantity,
      1,
      99,
      entry.defaultQuantity,
    ),
    consumableOnUse: Boolean(entry.consumableOnUse),
    effect: normalizeSurvivalItemEffect(entry.effect),
  };
}

export function normalizeChestItemEntry(
  raw: unknown,
  idx: number = 0,
): SurvivalChestItemEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === "string" ? r.name.trim().slice(0, 64) : "";
  if (!name) return null;

  return {
    chestItemId:
      typeof r.chestItemId === "string" && r.chestItemId.trim()
        ? r.chestItemId.trim().slice(0, 64)
        : `ci_${Date.now().toString(36)}_${idx}`,
    catalogId:
      typeof r.catalogId === "string" && r.catalogId.trim()
        ? r.catalogId.trim().slice(0, 64)
        : undefined,
    name,
    description:
      typeof r.description === "string" ? r.description.trim().slice(0, 320) : "",
    category: VALID_ITEM_CATEGORIES.includes(
      r.category as SurvivalItemCategory,
    )
      ? (r.category as SurvivalItemCategory)
      : "resource",
    iconId: VALID_ITEM_ICON_IDS.includes(r.iconId as SurvivalItemIconId)
      ? (r.iconId as SurvivalItemIconId)
      : "generic",
    baseWidth: clampInt(r.baseWidth, 1, DEFAULT_GRID_COLS, 1),
    baseHeight: clampInt(r.baseHeight, 1, DEFAULT_GRID_ROWS, 1),
    quantity: clampInt(r.quantity, 1, 99, 1),
    consumableOnUse: Boolean(r.consumableOnUse),
    effect: normalizeSurvivalItemEffect(r.effect),
  };
}

export function createSurvivalChestDispatch(params: {
  roomId: string;
  title: string;
  description?: string;
  items: SurvivalChestItemEntry[];
  targetPlayerIds: string[];
  createdBy?: string;
  now?: number;
}): SurvivalChestDispatch | null {
  const cleanTargets = Array.from(
    new Set(
      params.targetPlayerIds.filter(
        (id) => typeof id === "string" && id.trim().length > 0,
      ),
    ),
  );
  const cleanItems = params.items
    .map((it, idx) => normalizeChestItemEntry(it, idx))
    .filter((it): it is SurvivalChestItemEntry => Boolean(it));

  if (cleanTargets.length === 0 || cleanItems.length === 0) {
    return null;
  }

  const now = params.now ?? Date.now();
  return {
    id: `chest_${now}_${Math.random().toString(36).slice(2, 7)}`,
    roomId: sanitizeRoomKey(params.roomId),
    title: params.title.trim().slice(0, 64) || "Baú de Suprimentos",
    description: (params.description || "").trim().slice(0, 280),
    items: cleanItems,
    targetPlayerIds: cleanTargets,
    createdAt: now,
    createdBy: params.createdBy?.trim().slice(0, 48) || undefined,
  };
}

export function normalizeSurvivalChestDispatch(
  raw: unknown,
  fallbackRoomId: string = "default",
): SurvivalChestDispatch | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id.trim() : "";
  if (!id || !Array.isArray(r.items)) return null;

  const items = r.items
    .map((it, idx) => normalizeChestItemEntry(it, idx))
    .filter((it): it is SurvivalChestItemEntry => Boolean(it));

  if (items.length === 0) return null;

  const targetPlayerIds = Array.isArray(r.targetPlayerIds)
    ? Array.from(
        new Set(
          r.targetPlayerIds.filter(
            (pid): pid is string => typeof pid === "string" && pid.trim().length > 0,
          ),
        ),
      )
    : [];

  return {
    id,
    roomId: sanitizeRoomKey(
      typeof r.roomId === "string" ? r.roomId : fallbackRoomId,
    ),
    title:
      typeof r.title === "string" && r.title.trim()
        ? r.title.trim().slice(0, 64)
        : "Baú de Suprimentos",
    description:
      typeof r.description === "string" ? r.description.trim().slice(0, 280) : "",
    items,
    targetPlayerIds,
    createdAt: Number(r.createdAt) || Date.now(),
    createdBy:
      typeof r.createdBy === "string" && r.createdBy.trim()
        ? r.createdBy.trim().slice(0, 48)
        : undefined,
  };
}

export function normalizePendingChestsQueue(
  raw: unknown,
  fallbackRoomId: string = "default",
): SurvivalChestDispatch[] {
  const rawList = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as any).chests)
      ? (raw as any).chests
      : [];

  const seen = new Set<string>();
  const out: SurvivalChestDispatch[] = [];
  for (const entry of rawList) {
    const chest = normalizeSurvivalChestDispatch(entry, fallbackRoomId);
    if (!chest || seen.has(chest.id)) continue;
    seen.add(chest.id);
    out.push(chest);
  }
  return out.slice(-12);
}

export function removeChestItemFromQueue(
  queue: readonly SurvivalChestDispatch[],
  chestId: string,
  chestItemId: string,
): SurvivalChestDispatch[] {
  const next: SurvivalChestDispatch[] = [];
  for (const chest of queue) {
    if (chest.id !== chestId) {
      next.push(chest);
      continue;
    }
    const remaining = chest.items.filter((it) => it.chestItemId !== chestItemId);
    if (remaining.length > 0) {
      next.push({ ...chest, items: remaining });
    }
  }
  return next;
}

export function dismissChestFromQueue(
  queue: readonly SurvivalChestDispatch[],
  chestId: string,
): SurvivalChestDispatch[] {
  return queue.filter((chest) => chest.id !== chestId);
}
