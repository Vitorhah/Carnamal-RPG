import test from "node:test";
import assert from "node:assert/strict";
import {
  buildStatFormulaWithPdis,
  DEFAULT_PDIS,
  DEMOLOGIA_STAT_KEYS,
  formatPdiModifierChips,
  getActivePdiBadgesForStat,
  migrateLegacyPericiasToPdis,
  normalizePdis,
  PdiItem,
  protectPlayerPdisOnSave,
  removePdiItem,
  togglePdiActive,
  upsertPdiItem,
} from "./pdi";
import { evaluateDiceFormula } from "./diceFormula";

test("normalizePdis sanitizes valid/invalid dice, flat values, and fallback cleanly", () => {
  assert.equal(DEMOLOGIA_STAT_KEYS.length, 5);
  assert.deepEqual([...DEMOLOGIA_STAT_KEYS], ["VIT", "SAN", "OCU", "FS", "MT"]);
  const fromFallback = normalizePdis(undefined, DEFAULT_PDIS);
  assert.equal(fromFallback.length, 1);
  assert.equal(fromFallback[0].id, "pdi_ladino");

  const sanitized = normalizePdis([
    {
      id: "p1",
      name: "  Transe Ritualístico  ",
      desc: "  Em presença paranormal forte ",
      active: true,
      modifiers: {
        MT: { buffDice: "+1D6", buffFlat: 2 },
        SAN: { debuffDice: "-1d4", debuffFlat: 1 },
        FS: { buffDice: "99d100", buffFlat: -5 }, // invalid -> dropped
        FAKE_STAT: { buffDice: "1d6" }, // unknown stat -> ignored
      },
    },
  ]);

  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].name, "Transe Ritualístico");
  assert.equal(sanitized[0].modifiers.MT?.buffDice, "1d6");
  assert.equal(sanitized[0].modifiers.MT?.buffFlat, 2);
  assert.equal(sanitized[0].modifiers.SAN?.debuffDice, "1d4");
  assert.equal(sanitized[0].modifiers.SAN?.debuffFlat, 1);
  assert.equal(sanitized[0].modifiers.FS, undefined);
});

test("migrateLegacyPericiasToPdis converts legacy Carnamal pericias into PDI modifiers", () => {
  const migrated = migrateLegacyPericiasToPdis([
    {
      id: "per_1",
      name: "Furtivo",
      desc: "Move-se sem barulho",
      active: true,
      fsBuff: "1d6",
      mtDebuff: "1d4",
    },
  ]);

  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].name, "Furtivo");
  assert.equal(migrated[0].active, true);
  assert.equal(migrated[0].modifiers.FS?.buffDice, "1d6");
  assert.equal(migrated[0].modifiers.MT?.debuffDice, "1d4");
});

test("buildStatFormulaWithPdis and getActivePdiBadgesForStat only reflect active PDIs", () => {
  const pdis: PdiItem[] = [
    {
      id: "pdi_transe",
      name: "Transe Ritualístico",
      desc: "Presença forte",
      active: true,
      modifiers: {
        MT: { buffDice: "1d6", buffFlat: 1 },
        SAN: { debuffDice: "1d4" },
      },
    },
    {
      id: "pdi_off",
      name: "Desligado",
      desc: "Inativo",
      active: false,
      modifiers: {
        MT: { buffDice: "1d20" },
      },
    },
  ];

  assert.equal(buildStatFormulaWithPdis("MT", "1d8", pdis), "(1d8+1+1D6)");
  assert.equal(buildStatFormulaWithPdis("SAN", 2, pdis), "(2-1D4)");
  assert.equal(buildStatFormulaWithPdis("VIT", 4, pdis), "4");

  const mtBadges = getActivePdiBadgesForStat("MT", pdis);
  assert.equal(mtBadges.length, 2);
  assert.equal(mtBadges[0].label, "+1");
  assert.equal(mtBadges[1].label, "+1D6");

  const chips = formatPdiModifierChips(pdis[0].modifiers);
  assert.equal(chips.length, 3);
});

test("evaluateDiceFormula rolls Carnamal dice stats (FS/MT) with active PDI buffs without false crit", () => {
  const activeLadino: PdiItem[] = [
    {
      id: "pdi_ladino",
      name: "Ladino",
      desc: "Nas sombras",
      active: true,
      modifiers: {
        FS: { buffDice: "1d4", buffFlat: 1 },
      },
    },
  ];

  // Sequence: first rng call is FS base 1d8 (rolls 5 -> 0.5*8 = 4 + 1 = 5),
  // second rng call is PDI 1d4 (rolls 4 -> max on 1d4, should not trigger crit on base 1d8).
  const seq = [0.5, 0.99];
  let idx = 0;
  const res = evaluateDiceFormula("FS", { FS: "1d8" }, () => seq[idx++], activeLadino);
  assert.ok(res);
  // Base 1d8 (5) + flat(1) + PDI 1d4(4) = 10
  assert.equal(res.result, 10);
  assert.equal(res.critical, "normal");
  assert.equal(res.critBonus, 0);
  assert.match(res.details, /FS\(1D8\[5\]\+1\+1D4\)/);
  assert.match(res.details, /PDI\(Ladino\) \+1D4\[4\]/);
});

test("evaluateDiceFormula subtracts active PDI debuff dice and flat penalties accurately", () => {
  const debuffPdi: PdiItem[] = [
    {
      id: "pdi_transe",
      name: "Transe",
      desc: "Debuff em SAN",
      active: true,
      modifiers: {
        SAN: { debuffDice: "1d4", debuffFlat: 1 },
      },
    },
  ];

  // PDI 1d4 rolls 3 (0.6 -> floor(2.4)+1 = 3), base 1d20 rolls 15 (0.7 -> floor(14)+1 = 15)
  const seq = [0.6, 0.7];
  let idx = 0;
  const res = evaluateDiceFormula("1d20+SAN", { SAN: 4 }, () => seq[idx++], debuffPdi);
  assert.ok(res);
  // 15 + (4 - 1 - 3) = 15
  assert.equal(res.result, 15);
  assert.match(res.details, /SAN\(4-1-1D4\)/);
  assert.match(res.details, /PDI\(Transe\) -1D4\[3\]/);
});

test("protectPlayerPdisOnSave lets players toggle active but blocks non-Master structural tampering", () => {
  const auth: PdiItem[] = [
    {
      id: "pdi_1",
      name: "Ladino",
      desc: "Nas sombras",
      active: false,
      modifiers: { FS: { buffDice: "1d4" } },
    },
  ];

  // Player toggles active=true AND tries to tamper with buffDice & add a fake PDI
  const tamperedCandidate = {
    name: "Agente",
    pdis: [
      {
        id: "pdi_1",
        name: "Hacker",
        desc: "Alterado",
        active: true,
        modifiers: { FS: { buffDice: "1d20", buffFlat: 50 } },
      },
      {
        id: "pdi_fake",
        name: "Deus",
        desc: "Fake",
        active: true,
        modifiers: { VIT: { buffFlat: 99 } },
      },
    ],
  };

  const protectedForPlayer = protectPlayerPdisOnSave(tamperedCandidate, auth, false);
  assert.equal(protectedForPlayer.pdis.length, 1);
  assert.equal(protectedForPlayer.pdis[0].name, "Ladino");
  assert.equal(protectedForPlayer.pdis[0].modifiers.FS?.buffDice, "1d4");
  assert.equal(protectedForPlayer.pdis[0].modifiers.FS?.buffFlat, undefined);
  // Player's active toggle IS preserved!
  assert.equal(protectedForPlayer.pdis[0].active, true);

  // Master edits are allowed through cleanly
  const masterSaved = protectPlayerPdisOnSave(tamperedCandidate, auth, true);
  assert.equal(masterSaved.pdis.length, 2);
  assert.equal(masterSaved.pdis[0].modifiers.FS?.buffDice, "1d20");
});

test("togglePdiActive, upsertPdiItem, and removePdiItem update PDI lists immutably", () => {
  const toggled = togglePdiActive(DEFAULT_PDIS, "pdi_ladino");
  assert.equal(toggled[0].active, true);
  assert.equal(DEFAULT_PDIS[0].active, false);

  const added = upsertPdiItem(toggled, {
    id: "pdi_foco",
    name: "Foco Investigativo",
    desc: "Examinando pistas",
    active: false,
    modifiers: { MT: { buffDice: "1d6" }, FS: { debuffDice: "1d4" } },
  });
  assert.equal(added.length, 2);

  const removed = removePdiItem(added, "pdi_ladino");
  assert.equal(removed.length, 1);
  assert.equal(removed[0].id, "pdi_foco");
});
