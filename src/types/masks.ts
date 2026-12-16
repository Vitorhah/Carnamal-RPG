import type { RitualItem } from "../utils/rituals";
import type { MasterLibrarySkillData } from "./masterLibrary";
import type { DemologiaStatKey, PdiStatModifier } from "../utils/pdi";

export type MaskIconId =
  | "hockey_mutilador"
  | "sorriso_fendido"
  | "bico_praga"
  | "cranio_cerimonial"
  | "chifres_abismo"
  | "olho_cego"
  | "palhaco_macabro"
  | "costura_pele"
  | "espelho_vazio"
  | "presa_noturna";

export interface MaskIconMeta {
  id: MaskIconId;
  label: string;
  archetype: string;
}

export const MASK_ICON_LIST: readonly MaskIconMeta[] = [
  { id: "hockey_mutilador", label: "Mutilador", archetype: "Hóquei Marcado" },
  { id: "sorriso_fendido", label: "Sorriso Fendido", archetype: "Porcelana Rachada" },
  { id: "bico_praga", label: "Bico da Praga", archetype: "Médico Sombrio" },
  { id: "cranio_cerimonial", label: "Crânio Ritual", archetype: "Osso e Sangue" },
  { id: "chifres_abismo", label: "Chifres do Abismo", archetype: "Entidade Cornífera" },
  { id: "olho_cego", label: "Olho Cego", archetype: "Atadura Carmesim" },
  { id: "palhaco_macabro", label: "Riso do Carnamal", archetype: "Bufão Quebrado" },
  { id: "costura_pele", label: "Costura", archetype: "Pele e Sutura" },
  { id: "espelho_vazio", label: "Sem Rosto", archetype: "Vazio Fendido" },
  { id: "presa_noturna", label: "Presa Noturna", archetype: "Mandíbula de Caça" },
];

export interface MaskExclusiveSkill {
  id: string;
  name: string;
  cost: number; // Custo em SM
  desc: string;
  test: string;
  damage: string;
  needsTest: boolean;
  testVar: string;
  damageVar: string;
  testPostVar: string;
  testPostFormula: string;
  damagePostVar: string;
  damagePostFormula: string;
}

export type MaskAvailabilityMode = "all" | "assigned";

export interface MaskDefinition {
  id: string;
  name: string;
  description: string;
  killerIntent: string;
  iconId: MaskIconId;
  hpModifier: number;
  smModifier: number;
  /** Buffs/debuffs de atributos iguais às Perícias/PDIs (dados e valores fixos em VIT, SAN, OCU, FS, MT). */
  statModifiers: Partial<Record<DemologiaStatKey, PdiStatModifier>>;
  /** IDs de rituais referenciados da Biblioteca do Mestre (sem duplicar no banco). */
  ritualLibraryIds: string[];
  /** Rituais padrões cadastrados diretamente na máscara. */
  customRituals: RitualItem[];
  /** IDs de skills referenciadas da Biblioteca do Mestre (sem duplicar no banco). */
  skillLibraryIds: string[];
  /** Skills exclusivas da máscara (sempre com custo em SM). */
  exclusiveSkills: MaskExclusiveSkill[];
  /** Overrides opcionais de custo SM para skills referenciadas da Biblioteca. */
  librarySkillSmCosts: Record<string, number>;
  /** Overrides opcionais de custo SM para rituais referenciados da Biblioteca. */
  libraryRitualSmCosts: Record<string, number>;
  availabilityMode: MaskAvailabilityMode;
  assignedPlayerIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface ResolvedMaskLibraryRefs {
  rituals: Record<string, RitualItem>;
  skills: Record<string, MasterLibrarySkillData>;
}

export interface MasksCatalogRecordData {
  type: "masks_catalog_v1";
  masks: MaskDefinition[];
  libraryRefs: ResolvedMaskLibraryRefs;
  updatedAt: number;
}

/**
 * Estado persistido na ficha do personagem para rastrear a máscara ativa
 * e os deltas exatos de HP/SM aplicados, prevenindo duplicação em recarregamentos
 * ou alternâncias rápidas.
 */
export interface CharacterMaskState {
  activeMaskId: string | null;
  appliedHpDelta: number;
  appliedSmDelta: number;
}

export interface ResolvedMaskSkill extends MaskExclusiveSkill {
  numericId: number;
  source: "mask_exclusive" | "mask_library_ref";
  maskId: string;
  maskName: string;
  libraryItemId?: string;
}

export interface ResolvedMaskRitual extends RitualItem {
  source: "mask_custom" | "mask_library_ref";
  maskId: string;
  maskName: string;
  libraryItemId?: string;
}
