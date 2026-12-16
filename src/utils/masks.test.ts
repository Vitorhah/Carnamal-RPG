import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isSystemRecordId } from "./handoutsLogic";
import {
  MASKS_CATALOG_RECORD_ID,
  applyMaskTransitionToSheetState,
  buildActiveMaskAsPdiItem,
  buildResolvedMaskLibraryRefs,
  createDefaultMaskState,
  createEmptyMaskDraft,
  getAvailableMasksForSheet,
  reconcileSheetMaskWithCatalog,
  resolveActiveMaskRituals,
  resolveActiveMaskSkills,
  sanitizeMaskStatModifiers,
} from "./masks";
import { buildStatFormulaWithPdis, getActivePdiBadgesForStat } from "./pdi";
import { evaluateDiceFormula } from "./diceFormula";
import type { MaskDefinition } from "../types/masks";
import type { MasterLibraryItem } from "../types/masterLibrary";

function makeMask(overrides: Partial<MaskDefinition> = {}): MaskDefinition {
  return {
    ...createEmptyMaskDraft(1700000000000),
    id: "mask_mutilador",
    name: "Mutilador",
    description: "Máscara ensanguentada de hóquei.",
    killerIntent: "Caçar sem piedade quem tentar fugir.",
    iconId: "hockey_mutilador",
    hpModifier: 15,
    smModifier: -6,
    ...overrides,
  };
}

function makeBaseSheet() {
  return {
    name: "Arthur Cervero",
    hp: { current: 44, max: 44 },
    pe: { current: 25, max: 25 },
    sm: { current: 42, max: 42 },
    ultimoSuspiro: { status: "alive", failures: 0, maxFailures: 3 },
    maskState: createDefaultMaskState(),
  };
}

describe("Sistema de Máscaras — integridade e idempotência", () => {
  it("marca MASKS_CATALOG_SHARED como registro de sistema para não vazar nas Iniciativas", () => {
    assert.equal(isSystemRecordId(MASKS_CATALOG_RECORD_ID), true);
    assert.equal(isSystemRecordId("MASKS_CUSTOM_TEST"), true);
    assert.equal(isSystemRecordId("player_12345"), false);
  });

  it("aplica modificadores de HP e SM sem sobrescrever o nome original do personagem", () => {
    const base = makeBaseSheet();
    const maskA = makeMask({ id: "mask_a", name: "Mutilador", hpModifier: 15, smModifier: -6 });

    const active = applyMaskTransitionToSheetState(base, maskA);

    assert.equal(active.name, "Arthur Cervero");
    assert.deepEqual(active.hp, { current: 59, max: 59 });
    assert.deepEqual(active.sm, { current: 36, max: 36 });
    assert.deepEqual(active.maskState, {
      activeMaskId: "mask_a",
      appliedHpDelta: 15,
      appliedSmDelta: -6,
    });
  });

  it("é 100% idempotente ao reativar a mesma máscara ou recarregar a ficha", () => {
    const base = makeBaseSheet();
    const maskA = makeMask({ id: "mask_a", hpModifier: 12, smModifier: -4 });

    const once = applyMaskTransitionToSheetState(base, maskA);
    const twice = applyMaskTransitionToSheetState(once, maskA);
    const reconciled = reconcileSheetMaskWithCatalog(once, [maskA], true);

    assert.equal(twice, once);
    assert.equal(reconciled, once);
    assert.deepEqual(reconciled.hp, { current: 56, max: 56 });
    assert.deepEqual(reconciled.sm, { current: 38, max: 38 });
  });

  it("reverte exatamente os modificadores ao desativar e alterna atomicamente entre máscaras", () => {
    const base = makeBaseSheet();
    const maskA = makeMask({ id: "mask_a", name: "Mutilador", hpModifier: 20, smModifier: -8 });
    const maskB = makeMask({ id: "mask_b", name: "Bico da Praga", hpModifier: -5, smModifier: 10 });

    const withA = applyMaskTransitionToSheetState(base, maskA);
    assert.deepEqual(withA.hp, { current: 64, max: 64 });
    assert.deepEqual(withA.sm, { current: 34, max: 34 });

    // Alterna direto de A para B
    const withB = applyMaskTransitionToSheetState(withA, maskB);
    assert.equal(withB.maskState.activeMaskId, "mask_b");
    assert.deepEqual(withB.hp, { current: 39, max: 39 });
    assert.deepEqual(withB.sm, { current: 52, max: 52 });

    // Desativa B e restaura valores exatos originais
    const restored = applyMaskTransitionToSheetState(withB, null);
    assert.equal(restored.maskState.activeMaskId, null);
    assert.equal(restored.maskState.appliedHpDelta, 0);
    assert.equal(restored.maskState.appliedSmDelta, 0);
    assert.deepEqual(restored.hp, { current: 44, max: 44 });
    assert.deepEqual(restored.sm, { current: 42, max: 42 });
  });

  it("não revive personagem em morte definitiva ao ativar máscara com bônus de HP", () => {
    const deadSheet = {
      ...makeBaseSheet(),
      hp: { current: 0, max: 44 },
      ultimoSuspiro: { status: "dead", failures: 3, maxFailures: 3 },
    };
    const maskA = makeMask({ hpModifier: 20, smModifier: 0 });
    const next = applyMaskTransitionToSheetState(deadSheet, maskA);

    assert.equal(next.hp.max, 64);
    assert.equal(next.hp.current, 0);
  });

  it("reconcilia edição de modificadores pelo Mestre e exclusão da máscara ativa", () => {
    const base = makeBaseSheet();
    const maskV1 = makeMask({ id: "mask_edit", hpModifier: 10, smModifier: -5 });
    const maskV2 = makeMask({ id: "mask_edit", hpModifier: 18, smModifier: -2 });

    const active = applyMaskTransitionToSheetState(base, maskV1);
    assert.deepEqual(active.hp, { current: 54, max: 54 });
    assert.deepEqual(active.sm, { current: 37, max: 37 });

    // Mestre editou a máscara
    const afterEdit = reconcileSheetMaskWithCatalog(active, [maskV2], true);
    assert.deepEqual(afterEdit.hp, { current: 62, max: 62 });
    assert.deepEqual(afterEdit.sm, { current: 40, max: 40 });
    assert.equal(afterEdit.maskState.appliedHpDelta, 18);
    assert.equal(afterEdit.maskState.appliedSmDelta, -2);

    // Mestre excluiu a máscara
    const afterDelete = reconcileSheetMaskWithCatalog(afterEdit, [], true);
    assert.equal(afterDelete.maskState.activeMaskId, null);
    assert.deepEqual(afterDelete.hp, { current: 44, max: 44 });
    assert.deepEqual(afterDelete.sm, { current: 42, max: 42 });
  });

  it("resolve rituais e skills referenciados da Biblioteca sem duplicar e aplicando override de SM", () => {
    const libItems: MasterLibraryItem[] = [
      {
        id: "lib_rit_1",
        type: "ritual",
        folderId: null,
        createdAt: 1,
        updatedAt: 1,
        data: {
          id: 501,
          name: "Eco Carmesim",
          level: 2,
          difficulty: 12,
          cost: 3,
          affiliations: ["sangue"],
          desc: "Sussurro de sangue.",
          damage: "2d6",
          needsTest: true,
        },
      },
      {
        id: "lib_sk_1",
        type: "skill",
        folderId: null,
        createdAt: 1,
        updatedAt: 1,
        data: {
          id: 701,
          name: "Corte Profundo",
          cost: 2,
          desc: "Golpe brutal.",
          test: "1d20+FOR",
          damage: "2d8+FOR",
          needsTest: true,
          testVar: "",
          damageVar: "",
          testPostVar: "",
          testPostFormula: "",
          damagePostVar: "",
          damagePostFormula: "",
        },
      },
    ];

    const mask = makeMask({
      ritualLibraryIds: ["lib_rit_1"],
      libraryRitualSmCosts: { lib_rit_1: 7 },
      skillLibraryIds: ["lib_sk_1"],
      librarySkillSmCosts: { lib_sk_1: 5 },
      exclusiveSkills: [
        {
          id: "excl_1",
          name: "Olhar do Carniceiro",
          cost: 4,
          desc: "Intimidação sobrenatural.",
          test: "1d20+OCU",
          damage: "",
          needsTest: false,
          testVar: "",
          damageVar: "",
          testPostVar: "",
          testPostFormula: "",
          damagePostVar: "",
          damagePostFormula: "",
        },
      ],
    });

    const refs = buildResolvedMaskLibraryRefs([mask], libItems);
    const rituals = resolveActiveMaskRituals(mask, refs);
    const skills = resolveActiveMaskSkills(mask, refs);

    assert.equal(rituals.length, 1);
    assert.equal(rituals[0].name, "Eco Carmesim");
    assert.equal(rituals[0].cost, 7);
    assert.ok(rituals[0].id < 0, "IDs de rituais da máscara devem ser negativos");

    assert.equal(skills.length, 2);
    assert.equal(skills[0].name, "Corte Profundo");
    assert.equal(skills[0].cost, 5);
    assert.equal(skills[1].name, "Olhar do Carniceiro");
    assert.equal(skills[1].cost, 4);
    assert.ok(skills[0].numericId < 0);
    assert.ok(skills[1].numericId < 0);
    assert.notEqual(skills[0].numericId, skills[1].numericId);
  });

  it("filtra disponibilidade por todos os jogadores vs atribuídos", () => {
    const publicMask = makeMask({ id: "m_pub", availabilityMode: "all" });
    const privateMask = makeMask({
      id: "m_priv",
      availabilityMode: "assigned",
      assignedPlayerIds: ["player_1"],
    });

    const forPlayer1 = getAvailableMasksForSheet([publicMask, privateMask], "player_1");
    const forPlayer2 = getAvailableMasksForSheet([publicMask, privateMask], "player_2");
    const forMaster = getAvailableMasksForSheet([publicMask, privateMask], "player_2", {
      isMasterViewing: true,
    });

    assert.deepEqual(
      forPlayer1.map((m) => m.id),
      ["m_pub", "m_priv"],
    );
    assert.deepEqual(
      forPlayer2.map((m) => m.id),
      ["m_pub"],
    );
    assert.deepEqual(
      forMaster.map((m) => m.id),
      ["m_pub", "m_priv"],
    );
  });

  it("aplica buffs e debuffs de atributos (estilo Perícias/PDI) apenas quando a máscara está ativa", () => {
    const sanitized = sanitizeMaskStatModifiers({
      FS: { buffDice: "1d6", buffFlat: 2 },
      SAN: { debuffDice: "1d4", debuffFlat: 1 },
      VIT: { buffFlat: 0 },
    });
    assert.deepEqual(sanitized, {
      FS: { buffDice: "1d6", buffFlat: 2 },
      SAN: { debuffDice: "1d4", debuffFlat: 1 },
    });

    const maskWithBuffs = makeMask({
      id: "mask_buffed",
      name: "Mutilador",
      statModifiers: sanitized,
    });

    const virtualPdi = buildActiveMaskAsPdiItem(maskWithBuffs);
    assert.ok(virtualPdi);
    assert.equal(virtualPdi.active, true);

    const pdisWhenActive = [virtualPdi];
    assert.equal(buildStatFormulaWithPdis("FS", "1d8", pdisWhenActive), "(1d8+2+1D6)");
    assert.equal(buildStatFormulaWithPdis("SAN", 4, pdisWhenActive), "(4-1-1D4)");
    assert.equal(buildStatFormulaWithPdis("OCU", 3, pdisWhenActive), "3");

    const fsBadges = getActivePdiBadgesForStat("FS", pdisWhenActive);
    assert.deepEqual(
      fsBadges.map((b) => b.label),
      ["+2", "+1D6"],
    );

    // Avalia rolagem real com evaluateDiceFormula usando o buff da máscara
    const rolls = [0.5, 0.5]; // 1d8 -> 5, 1d6 -> 4 => 5 + 2 + 4 = 11
    let idx = 0;
    const result = evaluateDiceFormula("FS", { FS: "1d8" }, () => rolls[idx++] ?? 0.5, pdisWhenActive);
    assert.ok(result);
    assert.equal(result.result, 11);

    // Máscara sem statModifiers ou desativada (null) não injeta modificador
    assert.equal(buildActiveMaskAsPdiItem(null), null);
    assert.equal(buildActiveMaskAsPdiItem(makeMask({ statModifiers: {} })), null);
  });
});

