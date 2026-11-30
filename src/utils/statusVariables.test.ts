import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STATUS_KEYS,
  DICE_STATUS_KEYS,
  isDefaultStatusKey,
  isDiceStatusKey,
  normalizeCarnamalDie,
  sanitizeCarnamalVariables,
  canRemoveStatusVariable,
  canRenameStatusVariable,
} from "./statusVariables";

test("DEFAULT_STATUS_KEYS protects all 5 core attributes (VIT, SAN, OCU, FS, MT) from deletion or rename", () => {
  assert.deepEqual([...DEFAULT_STATUS_KEYS], ["VIT", "SAN", "OCU", "FS", "MT"]);
  assert.deepEqual([...DICE_STATUS_KEYS], ["FS", "MT"]);

  for (const key of DEFAULT_STATUS_KEYS) {
    assert.equal(isDefaultStatusKey(key), true);
    assert.equal(isDefaultStatusKey(key.toLowerCase()), true);
    assert.equal(canRemoveStatusVariable(key), false);
    assert.equal(canRenameStatusVariable(key), false);
  }

  assert.equal(isDiceStatusKey("FS"), true);
  assert.equal(isDiceStatusKey("mt"), true);
  assert.equal(isDiceStatusKey("VIT"), false);
  assert.equal(isDiceStatusKey("SAN"), false);
  assert.equal(isDiceStatusKey("OCU"), false);
});

test("normalizeCarnamalDie and sanitizeCarnamalVariables enforce Carnamal status rules including OCU", () => {
  assert.equal(normalizeCarnamalDie("1D12"), "1d12");
  assert.equal(normalizeCarnamalDie("d8"), "1d8");
  assert.equal(normalizeCarnamalDie("invalido"), "1d4");

  const sanitized = sanitizeCarnamalVariables({
    VIT: 3,
    SAN: 2,
    AGL: 5,
    FOR: 4,
    OCU: 6,
    INT: 2,
    FS: "1D10",
    MT: "bad",
    SORTE: 7,
  });

  assert.equal(sanitized.VIT, 3);
  assert.equal(sanitized.SAN, 2);
  assert.equal(sanitized.OCU, 6);
  assert.equal(sanitized.FS, "1d10");
  assert.equal(sanitized.MT, "1d4");
  assert.equal(sanitized.SORTE, 7);
  assert.equal("AGL" in sanitized, false);
  assert.equal("FOR" in sanitized, false);
  assert.equal("INT" in sanitized, false);

  const defaults = sanitizeCarnamalVariables({});
  assert.equal(defaults.OCU, 1);
});

test("custom status variables remain removable and renameable", () => {
  for (const customKey of ["VAR1", "SORTE", "DEFESA", ""]) {
    assert.equal(isDefaultStatusKey(customKey), false);
    assert.equal(canRemoveStatusVariable(customKey), true);
    assert.equal(canRenameStatusVariable(customKey), true);
  }
});
