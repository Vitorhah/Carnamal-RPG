import type {
  SurvivalItemCategory,
  SurvivalItemEffect,
  SurvivalItemIconId,
} from "./survivalInventory";

export type BaseResourceKind = "wood" | "scrap";

export interface BaseResources {
  wood: number;
  scrap: number;
}

export type BaseSkillBranchId =
  | "infraestrutura"
  | "aquecimento"
  | "conforto"
  | "seguranca"
  | "sobrevivencia";

export type BaseSkillSubcategoryId =
  | "nucleo"
  | "lareira"
  | "geladeira"
  | "filtro_barro"
  | "dormitorios"
  | "convivio"
  | "enfermaria"
  | "reforco_parede"
  | "armadilhas";

export interface BaseSkillNodeDefinition {
  id: string;
  code: string;
  title: string;
  branch: BaseSkillBranchId;
  branchLabel: string;
  subcategory: BaseSkillSubcategoryId;
  subcategoryLabel: string;
  tier: number;
  description: string;
  effectSummary?: string;
  x: number;
  y: number;
  parentId: string | null;
  cost: BaseResources;
  isRoot?: boolean;
}

export interface BaseFireplaceState {
  isLit: boolean;
  accumulatedMinutes: number;
  lastClockTotalMinutes: number | null;
}

export interface BaseWaterFilterState {
  storedBottles: number;
  accumulatedMinutes: number;
  lastClockTotalMinutes: number | null;
}

export interface BaseFridgeItem {
  id: string;
  catalogId?: string;
  name: string;
  description: string;
  category: SurvivalItemCategory;
  iconId: SurvivalItemIconId;
  baseWidth: number;
  baseHeight: number;
  quantity: number;
  effect: SurvivalItemEffect;
  consumableOnUse: boolean;
  storedBy: string;
  storedAt: number;
}

export interface BaseActivityEntry {
  id: string;
  type: "deposit" | "unlock" | "adjust" | "reset" | "fireplace" | "fridge" | "water";
  actorName: string;
  summary: string;
  timestamp: number;
}

export interface BaseSharedState {
  roomId: string;
  resources: BaseResources;
  unlockedNodeIds: string[];
  fireplace: BaseFireplaceState;
  waterFilter: BaseWaterFilterState;
  fridgeItems: BaseFridgeItem[];
  recentActivity: BaseActivityEntry[];
  resetEpoch: number;
  updatedAt: number;
}

export interface BaseStateActionResult {
  ok: boolean;
  error?: string;
}
