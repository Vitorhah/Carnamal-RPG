import test from "node:test";
import assert from "node:assert/strict";
import {
  CHARACTER_PROFILES,
  CHARACTER_PROFILE_LIST,
  DEFAULT_CHARACTER_PROFILE,
  getProfileBonusEntries,
  getProfileBonusForStat,
  getProfileDefinition,
  normalizeCharacterProfile,
} from "./profiles";
import {
  getAttributeLimitForStat,
  isAttributeOverLimit,
  normalizeLevel,
  protectPlayerLevelOnSave,
  resolveAttributeUpdateWithProfile,
} from "./levelSystem";

test("all 3 official profiles have exact symbols, colors, descriptions, and Carnamal bonuses", () => {
  assert.equal(CHARACTER_PROFILE_LIST.length, 3);

  assert.equal(CHARACTER_PROFILES.executivo.symbol, "sword");
  assert.equal(CHARACTER_PROFILES.executivo.colorName, "red");
  assert.deepEqual(CHARACTER_PROFILES.executivo.bonuses, { VIT: 2 });

  assert.equal(CHARACTER_PROFILES.pensativo.symbol, "brain");
  assert.equal(CHARACTER_PROFILES.pensativo.colorName, "green");
  assert.deepEqual(CHARACTER_PROFILES.pensativo.bonuses, { SAN: 2 });

  assert.equal(CHARACTER_PROFILES.oculto.symbol, "eye");
  assert.equal(CHARACTER_PROFILES.oculto.colorName, "blue");
  assert.deepEqual(CHARACTER_PROFILES.oculto.bonuses, { VIT: 1, SAN: 2 });
});

test("normalizeCharacterProfile assigns default profile for legacy or invalid sheets", () => {
  assert.equal(normalizeCharacterProfile(undefined), DEFAULT_CHARACTER_PROFILE);
  assert.equal(normalizeCharacterProfile(null), DEFAULT_CHARACTER_PROFILE);
  assert.equal(normalizeCharacterProfile("invalido"), DEFAULT_CHARACTER_PROFILE);
  assert.equal(normalizeCharacterProfile("  OCULTO "), "oculto");
  assert.equal(normalizeCharacterProfile("Pensativo"), "pensativo");
  assert.equal(getProfileDefinition("pensativo").name, "Pensativo");
  assert.deepEqual(getProfileBonusEntries("oculto"), [
    { stat: "VIT", bonus: 1 },
    { stat: "SAN", bonus: 2 },
  ]);
});

test("getAttributeLimitForStat applies 3 + ((LV - 1) * 2) + profile bonus accurately", () => {
  // Executivo LV 3 -> base 7, VIT +2 = 9, SAN = 7
  assert.equal(getAttributeLimitForStat(3, "VIT", "executivo"), 9);
  assert.equal(getAttributeLimitForStat(3, "SAN", "executivo"), 7);

  // Pensativo LV 1 -> base 3, SAN +2 = 5, VIT = 3
  assert.equal(getAttributeLimitForStat(1, "SAN", "pensativo"), 5);
  assert.equal(getAttributeLimitForStat(1, "VIT", "pensativo"), 3);

  // Oculto LV 4 (base 9) -> VIT 10, SAN 11
  assert.equal(getAttributeLimitForStat(4, "VIT", "oculto"), 10);
  assert.equal(getAttributeLimitForStat(4, "SAN", "oculto"), 11);

  // Case-insensitive stat key and bonus helper
  assert.equal(getProfileBonusForStat("san", "oculto"), 2);
  assert.equal(getProfileBonusForStat("CUSTOM", "oculto"), 0);
});

test("switching profiles preserves high stats, detects over-limit, and blocks increases without bumping LV", () => {
  // Oculto LV 1 raises SAN to 5 (valid: base 3 + 2 = 5)
  assert.equal(isAttributeOverLimit(5, 1, "SAN", "oculto"), false);
  assert.equal(normalizeLevel(1, { SAN: 5, VIT: 1 }, "oculto"), 1);

  // Switch to Executivo at LV 1 -> SAN limit drops to 3, LV MUST remain 1, SAN stays 5 and is over-limit
  assert.equal(normalizeLevel(1, { SAN: 5, VIT: 1 }, "executivo"), 1);
  assert.equal(isAttributeOverLimit(5, 1, "SAN", "executivo"), true);

  // Attempting to increase SAN (5 -> 6) while over-limit is blocked (stays 5)
  assert.equal(
    resolveAttributeUpdateWithProfile({
      currentVal: 5,
      requestedVal: 6,
      lv: 1,
      statKey: "SAN",
      profile: "executivo",
    }),
    5,
  );

  // Keeping same value on focus/blur (5 -> 5) preserves 5 (non-destructive)
  assert.equal(
    resolveAttributeUpdateWithProfile({
      currentVal: 5,
      requestedVal: 5,
      lv: 1,
      statKey: "SAN",
      profile: "executivo",
    }),
    5,
  );

  // Decreasing an over-limit stat (5 -> 4) is allowed step by step
  assert.equal(
    resolveAttributeUpdateWithProfile({
      currentVal: 5,
      requestedVal: 4,
      lv: 1,
      statKey: "SAN",
      profile: "executivo",
    }),
    4,
  );

  // Normal stat below limit clamps to new profile limit (VIT 1 -> 9 at LV 1 Executivo clamps to 5)
  assert.equal(
    resolveAttributeUpdateWithProfile({
      currentVal: 1,
      requestedVal: 9,
      lv: 1,
      statKey: "VIT",
      profile: "executivo",
    }),
    5,
  );

  // protectPlayerLevelOnSave preserves LV 1 when player has SAN 5 after switching profiles
  const saved = protectPlayerLevelOnSave(
    { lv: 1, profile: "executivo", variables: { SAN: 5, VIT: 1 } },
    1,
    false,
  );
  assert.equal(saved.lv, 1);
  assert.equal(saved.variables.SAN, 5);
});
