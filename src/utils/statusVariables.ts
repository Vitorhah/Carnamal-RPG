export const DEFAULT_STATUS_KEYS = [
  "VIT",
  "SAN",
  "OCU",
  "FS",
  "MT",
] as const;

export const DICE_STATUS_KEYS = ["FS", "MT"] as const;

export const CARNAMAL_DICE_OPTIONS = [
  "1d4",
  "1d6",
  "1d8",
  "1d10",
  "1d12",
  "1d20",
] as const;

export type CarnamalDiceOption = (typeof CARNAMAL_DICE_OPTIONS)[number];

export const REMOVED_LEGACY_STATUS_KEYS = [
  "AGL",
  "FOR",
  "INT",
] as const;

export function isDefaultStatusKey(key: string): boolean {
  const normalized = String(key || "").trim().toUpperCase();
  return (DEFAULT_STATUS_KEYS as readonly string[]).includes(normalized);
}

export function isDiceStatusKey(key: string): boolean {
  const normalized = String(key || "").trim().toUpperCase();
  return (DICE_STATUS_KEYS as readonly string[]).includes(normalized);
}

export function normalizeCarnamalDie(
  val: unknown,
  fallback: CarnamalDiceOption = "1d4",
): CarnamalDiceOption {
  if (typeof val === "string") {
    let clean = val.trim().toLowerCase();
    if (/^d\d+$/.test(clean)) {
      clean = `1${clean}`;
    }
    if ((CARNAMAL_DICE_OPTIONS as readonly string[]).includes(clean)) {
      return clean as CarnamalDiceOption;
    }
  }
  return fallback;
}

export function canRemoveStatusVariable(key: string): boolean {
  return !isDefaultStatusKey(key);
}

export function canRenameStatusVariable(key: string): boolean {
  return !isDefaultStatusKey(key);
}

/**
 * Garante que uma ficha do Carnamal possua os 5 atributos oficiais (VIT, SAN, OCU, FS, MT),
 * preserva variáveis personalizadas criadas pelo jogador/mestre e remove os atributos
 * legados exclusivos do Demologia (AGL, FOR, INT).
 */
export function sanitizeCarnamalVariables(
  vars?: Record<string, unknown> | null,
): Record<string, number | string> {
  const source = vars && typeof vars === "object" ? vars : {};

  let vitVal = 1;
  let sanVal = 1;
  let ocuVal = 1;
  let fsVal: CarnamalDiceOption = "1d4";
  let mtVal: CarnamalDiceOption = "1d4";

  const customEntries: Array<[string, number | string]> = [];

  for (const [rawKey, rawVal] of Object.entries(source)) {
    const upper = rawKey.trim().toUpperCase();
    if (!upper) continue;
    if ((REMOVED_LEGACY_STATUS_KEYS as readonly string[]).includes(upper)) {
      continue;
    }

    if (upper === "VIT") {
      const parsed = Number(rawVal);
      vitVal = Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 1;
      continue;
    }
    if (upper === "SAN") {
      const parsed = Number(rawVal);
      sanVal = Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 1;
      continue;
    }
    if (upper === "OCU") {
      const parsed = Number(rawVal);
      ocuVal = Number.isFinite(parsed) ? Math.max(0, Math.round(parsed)) : 1;
      continue;
    }
    if (upper === "FS") {
      fsVal = normalizeCarnamalDie(rawVal, "1d4");
      continue;
    }
    if (upper === "MT") {
      mtVal = normalizeCarnamalDie(rawVal, "1d4");
      continue;
    }

    if (typeof rawVal === "string" && /^\d+d\d+$/i.test(rawVal.trim())) {
      customEntries.push([rawKey, rawVal.trim().toLowerCase()]);
    } else {
      const parsed = Number(rawVal);
      customEntries.push([rawKey, Number.isFinite(parsed) ? parsed : 0]);
    }
  }

  const out: Record<string, number | string> = {
    VIT: vitVal,
    SAN: sanVal,
    OCU: ocuVal,
    FS: fsVal,
    MT: mtVal,
  };

  for (const [k, v] of customEntries) {
    out[k] = v;
  }

  return out;
}
