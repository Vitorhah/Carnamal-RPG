export interface RPGCharacter {
  id: string;
  roomId: string;
  ownerId: string;
  name: string;
  isNPC: boolean;
  hp: { current: number; max: number };
  pe: { current: number; max: number };
  sm?: { current: number; max: number }; // Sanidade Mental (SM)
  san: { current: number; max: number }; // PV and PE in rules are PV, PE, Sanidade
  attributes: {
    AGL: number;
    FOR: number;
    INT: number;
    PRE: number;
    VIT: number;
    OCU: number;
    SAN: number; // SAN acts as attribute in rules? "SAN * 2"
  };
  skills: {
    id: number;
    name: string;
    cost: number;
    desc: string;
    test: string;
    damage: string;
  }[];
  tributes: {
    name: string;
    desc: string;
    passivo: string;
    ativo: string;
  };
  inventory: string[];
  status: string[]; // e.g. "SANG", "FRAT", "MED", "CORR", "LOUC"
  initiativeRoll?: number;
}

export interface Room {
  id: string;
  masterId: string;
  name: string;
  createdAt: number;
}

export type GameMode = "demologia" | "rl";

export interface GameModeConfig {
  globalMode: GameMode;
  playerModes?: Record<string, GameMode>;
}

export interface StatusEffectItem {
  name: string;
  color: string;
}

export const STATUS_COLOR_PALETTE: { label: string; value: string }[] = [
  { label: "Sangue / Dano", value: "#ef4444" },
  { label: "Veneno / Ácido", value: "#10b981" },
  { label: "Atordoado / Alerta", value: "#f59e0b" },
  { label: "Mental / Oculto", value: "#a855f7" },
  { label: "Frio / Controle", value: "#3b82f6" },
  { label: "Elétrico / Espectral", value: "#06b6d4" },
  { label: "Ilusão / Carmesim", value: "#ec4899" },
  { label: "Exaustão / Neutro", value: "#9ca3af" },
];

export function normalizeStatusEffects(raw: any): StatusEffectItem[] {
  if (!Array.isArray(raw)) return [];
  const result: StatusEffectItem[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) {
        result.push({ name: trimmed, color: "#ef4444" });
      }
    } else if (item && typeof item === "object" && typeof item.name === "string") {
      const trimmed = item.name.trim();
      if (trimmed) {
        result.push({
          name: trimmed,
          color: typeof item.color === "string" && item.color.trim() ? item.color.trim() : "#ef4444",
        });
      }
    }
  }
  return result;
}

export interface PericiaItem {
  id: string;
  name: string;
  desc: string;
  active: boolean;
  fsBuff: string;
  fsDebuff: string;
  mtBuff: string;
  mtDebuff: string;
}

export const VALID_PERICIA_DICE = ["", "1d4", "1d6", "1d8", "1d10", "1d12", "1d20"] as const;

export const DEFAULT_PERICIAS: PericiaItem[] = [
  {
    id: "pericia_ladino",
    name: "Ladino",
    desc: "Quando nas sombras recebe buffs",
    active: false,
    fsBuff: "1d4",
    fsDebuff: "",
    mtBuff: "",
    mtDebuff: "",
  },
];

export function normalizePericias(raw: any, fallback: PericiaItem[] = DEFAULT_PERICIAS): PericiaItem[] {
  if (!Array.isArray(raw)) {
    return fallback.map((item) => ({ ...item }));
  }
  const validSet = new Set<string>(VALID_PERICIA_DICE);
  const sanitizeDie = (val: any): string => {
    if (typeof val !== "string") return "";
    const clean = val.trim().toLowerCase().replace(/^[+-]/, "");
    return validSet.has(clean) ? clean : "";
  };

  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => ({
      id: typeof item.id === "string" && item.id.trim() ? item.id.trim() : `pericia_${idx}_${Date.now()}`,
      name: typeof item.name === "string" ? item.name : "Nova Perícia",
      desc: typeof item.desc === "string" ? item.desc : "",
      active: Boolean(item.active),
      fsBuff: sanitizeDie(item.fsBuff),
      fsDebuff: sanitizeDie(item.fsDebuff),
      mtBuff: sanitizeDie(item.mtBuff),
      mtDebuff: sanitizeDie(item.mtDebuff),
    }));
}

export * from "./types/events";
