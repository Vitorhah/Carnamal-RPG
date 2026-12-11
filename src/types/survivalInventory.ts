export type SurvivalItemCategory =
  | "consumable"
  | "weapon"
  | "equipment"
  | "tool"
  | "resource"
  | "key_item";

export type SurvivalItemIconId =
  | "knife"
  | "pistol"
  | "shotgun"
  | "axe"
  | "crowbar"
  | "canned_food"
  | "ration_bar"
  | "canteen"
  | "water_bottle"
  | "hot_meal"
  | "medkit"
  | "bandage"
  | "pills"
  | "herb"
  | "flashlight"
  | "lighter"
  | "lockpick"
  | "radio"
  | "ammo"
  | "battery"
  | "candle"
  | "wood"
  | "scrap"
  | "key"
  | "cassette"
  | "document"
  | "generic";

export type ItemRotationDegrees = 0 | 90 | 180 | 270;

export type SurvivalItemEffect =
  | { type: "restore_hunger"; amount: number }
  | { type: "restore_thirst"; amount: number }
  | { type: "restore_hunger_thirst"; hunger: number; thirst: number }
  | { type: "heal_hp"; amount: number }
  | { type: "restore_sm"; amount: number }
  | { type: "roll_formula"; formula: string; label?: string }
  | { type: "none" };

export interface SurvivalInventoryGridConfig {
  cols: number;
  rows: number;
}

export interface SurvivalInventoryItem {
  id: string;
  catalogId?: string;
  name: string;
  description: string;
  category: SurvivalItemCategory;
  iconId: SurvivalItemIconId;
  baseWidth: number;
  baseHeight: number;
  rotation: ItemRotationDegrees;
  x: number;
  y: number;
  quantity: number;
  effect: SurvivalItemEffect;
  consumableOnUse?: boolean;
}

export interface SurvivalInventoryState {
  grid: SurvivalInventoryGridConfig;
  items: SurvivalInventoryItem[];
  migratedLegacy?: boolean;
}

export interface SurvivalItemCatalogEntry {
  catalogId: string;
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

export interface PlacementValidationResult {
  valid: boolean;
  reason?: "out_of_bounds" | "collision";
  collidingIds: string[];
}

export interface MasterSurvivalCatalogState {
  items: SurvivalItemCatalogEntry[];
  updatedAt: number;
  catalogVersion?: number;
  deletedDefaultIds?: string[];
}

export interface SurvivalChestItemEntry {
  chestItemId: string;
  catalogId?: string;
  name: string;
  description: string;
  category: SurvivalItemCategory;
  iconId: SurvivalItemIconId;
  baseWidth: number;
  baseHeight: number;
  quantity: number;
  consumableOnUse: boolean;
  effect: SurvivalItemEffect;
}

export interface SurvivalChestDispatch {
  id: string;
  roomId: string;
  title: string;
  description: string;
  items: SurvivalChestItemEntry[];
  targetPlayerIds: string[];
  createdAt: number;
  createdBy?: string;
}

