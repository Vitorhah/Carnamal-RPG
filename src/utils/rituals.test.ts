import test from "node:test";
import assert from "node:assert/strict";
import {
  RITUAL_AFFILIATIONS,
  RITUAL_AFFILIATION_LIST,
  RITUAL_TEST_FORMULA,
  createDefaultRitual,
  evaluateRitualTestOutcome,
  extractIntAttribute,
  extractSanAttribute,
  getRitualCapacityState,
  getRitualLimit,
  normalizeRitualLevel,
  normalizeRituals,
  toggleRitualAffiliation,
} from "./rituals";

test("RITUAL_AFFILIATION_LIST includes all 9 official affiliations with expected dual splits", () => {
  assert.equal(RITUAL_AFFILIATION_LIST.length, 9);
  const labels = RITUAL_AFFILIATION_LIST.map((a) => a.label);
  assert.deepEqual(labels, [
    "Dor",
    "Nirvana",
    "Alma",
    "Corpo",
    "Cura",
    "Medo",
    "Membrana",
    "Intenção",
    "Caos",
  ]);
  assert.equal(RITUAL_AFFILIATIONS.intencao.isDualSplit, true);
  assert.equal(RITUAL_AFFILIATIONS.caos.isDualSplit, true);
  assert.match(RITUAL_AFFILIATIONS.intencao.background, /linear-gradient/i);
  assert.match(RITUAL_AFFILIATIONS.caos.background, /linear-gradient/i);
  assert.equal(RITUAL_TEST_FORMULA, "2d6+OCU");
});

test("getRitualLimit calculates SAN + Math.ceil(SAN / 2) (always rounding half up)", () => {
  assert.equal(getRitualLimit({ SAN: 0 }, "executivo"), 0);
  assert.equal(getRitualLimit({ SAN: 1 }, "executivo"), 2);
  assert.equal(getRitualLimit({ SAN: 2 }, "pensativo"), 3);
  assert.equal(getRitualLimit({ SAN: 3 }, "oculto"), 5);
  assert.equal(getRitualLimit({ SAN: 4 }, "executivo"), 6);
  assert.equal(getRitualLimit({ SAN: 4 }, "oculto"), 6);
  assert.equal(getRitualLimit({ SAN: 5 }, "oculto"), 8);
  assert.equal(getRitualLimit({ SAN: 6 }, "executivo"), 9);
  assert.equal(getRitualLimit({ san: 4 }, "executivo"), 6);
  assert.equal(getRitualLimit({ SAN: -2 }, "oculto"), 0);
  assert.equal(extractSanAttribute({ SAN: -2 }), 0);
  assert.equal(extractSanAttribute({ san: 3.8 }), 3);
  assert.equal(extractIntAttribute({ INT: -2 }), 0);
});

test("getRitualCapacityState blocks adding at/over SAN limit without deleting existing rituals", () => {
  const fourRituals = [1, 2, 3, 4].map((id) => createDefaultRitual(id));

  // SAN 4 => 4 + ceil(4/2) = 6, 4 stored => canAdd true
  const underLimit = getRitualCapacityState(fourRituals, { SAN: 4 }, "executivo");
  assert.equal(underLimit.sanValue, 4);
  assert.equal(underLimit.halfSan, 2);
  assert.equal(underLimit.count, 4);
  assert.equal(underLimit.limit, 6);
  assert.equal(underLimit.canAdd, true);
  assert.equal(underLimit.isAtLimit, false);
  assert.equal(underLimit.isOverLimit, false);

  // Drop SAN to 2 => 2 + ceil(2/2) = 3, 4 stored => over limit, cannot add, count preserved
  const overAfterSanDrop = getRitualCapacityState(
    fourRituals,
    { SAN: 2 },
    "oculto"
  );
  assert.equal(overAfterSanDrop.sanValue, 2);
  assert.equal(overAfterSanDrop.halfSan, 1);
  assert.equal(overAfterSanDrop.count, 4);
  assert.equal(overAfterSanDrop.limit, 3);
  assert.equal(overAfterSanDrop.canAdd, false);
  assert.equal(overAfterSanDrop.isOverLimit, true);

  // SAN 3 => 3 + ceil(3/2) = 5, 5 stored => at limit, cannot add
  const fiveRituals = [1, 2, 3, 4, 5].map((id) => createDefaultRitual(id));
  const atLimit = getRitualCapacityState(fiveRituals, { SAN: 3 }, "oculto");
  assert.equal(atLimit.sanValue, 3);
  assert.equal(atLimit.halfSan, 2);
  assert.equal(atLimit.count, 5);
  assert.equal(atLimit.limit, 5);
  assert.equal(atLimit.canAdd, false);
  assert.equal(atLimit.isAtLimit, true);
  assert.equal(atLimit.isOverLimit, false);
});

test("evaluateRitualTestOutcome requires roll result strictly greater than difficulty", () => {
  assert.deepEqual(evaluateRitualTestOutcome(11, 8), {
    success: true,
    result: 11,
    difficulty: 8,
    margin: 3,
  });
  // Tie must fail ("tem que ser maior que o parâmetro dificuldade")
  assert.equal(evaluateRitualTestOutcome(8, 8).success, false);
  assert.equal(evaluateRitualTestOutcome(7, 8).success, false);
  assert.equal(evaluateRitualTestOutcome(9, 8).success, true);
});

test("normalizeRituals handles legacy undefined, clamps level 1..4, and deduplicates affiliations", () => {
  assert.deepEqual(normalizeRituals(undefined), []);
  assert.equal(normalizeRitualLevel(0), 1);
  assert.equal(normalizeRitualLevel(2), 2);
  assert.equal(normalizeRitualLevel(4), 4);
  assert.equal(normalizeRitualLevel(9), 4);

  const normalized = normalizeRituals([
    {
      id: 10,
      name: "Eco da Membrana",
      level: 7,
      difficulty: 10,
      cost: 3,
      desc: "Abre uma fenda breve.",
      affiliations: ["membrana", "caos", "membrana", "invalida"],
      damage: "2d6",
      needsTest: true,
    },
  ]);

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].level, 4);
  assert.equal(normalized[0].difficulty, 10);
  assert.deepEqual(normalized[0].affiliations, ["membrana", "caos"]);

  const toggledOn = toggleRitualAffiliation(["dor"], "intencao");
  assert.deepEqual(toggledOn, ["dor", "intencao"]);
  const toggledOff = toggleRitualAffiliation(toggledOn, "dor");
  assert.deepEqual(toggledOff, ["intencao"]);
});

test("getRitualCapacityState calculates SAN limit on Carnamal sheets and supports unlimited override", () => {
  const carnamalVars = { VIT: 2, SAN: 2, FS: "1d6", MT: "1d8" };
  const withoutUnlimited = getRitualCapacityState([], carnamalVars, "executivo");
  assert.equal(withoutUnlimited.sanValue, 2);
  assert.equal(withoutUnlimited.halfSan, 1);
  assert.equal(withoutUnlimited.limit, 3);
  assert.equal(withoutUnlimited.canAdd, true);

  const rituals = [1, 2, 3, 4].map((id) => createDefaultRitual(id));
  const withUnlimited = getRitualCapacityState(rituals, carnamalVars, "executivo", {
    unlimited: true,
  });
  assert.equal(withUnlimited.count, 4);
  assert.equal(withUnlimited.canAdd, true);
  assert.equal(withUnlimited.isAtLimit, false);
  assert.equal(withUnlimited.isOverLimit, false);
  assert.equal(withUnlimited.unlimited, true);
});


