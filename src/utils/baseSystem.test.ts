import test from "node:test";
import assert from "node:assert/strict";
import {
  BASE_FIREPLACE_NODE_ID,
  BASE_ROOT_NODE_ID,
  BASE_SKILL_TREE_NODES,
  adjustBaseResourcesMaster,
  applyDayCycleToBaseState,
  collectWaterFromFilter,
  consumeInventoryBaseResources,
  countInventoryBaseResources,
  createDefaultBaseSharedState,
  depositBaseResources,
  detectBaseResourceKind,
  evaluateBaseNodeEligibility,
  getBaseFridgeCapacity,
  getBaseFridgeLevel,
  getBaseStateRecordId,
  getBaseWaterFilterLevel,
  getBaseWaterFilterMaxBottles,
  getMinutesUntilNextWaterBatch,
  isBaseHeated,
  isFoodInventoryItem,
  isPlayerTemperatureRegulatedByBase,
  mergeBaseSharedStates,
  normalizeBaseSharedState,
  resetBaseSharedState,
  storeFoodInBaseFridge,
  toggleBaseFireplace,
  unlockBaseSkillNode,
  withdrawFoodFromBaseFridge,
} from "./baseSystem";
import {
  SURVIVAL_ITEM_CATALOG,
  VALID_ITEM_ICON_IDS,
  addItemToSurvivalInventory,
  createDefaultSurvivalInventoryState,
} from "./survivalInventory";
import {
  IN_BASE_TAG,
  approveBaseAccessRequest,
  createDefaultBaseAccessState,
  hasBaseTag,
  leaveBaseAccess,
  mergeBaseAccessStates,
  resetBaseAccessState,
  upsertBaseAccessRequest,
} from "./baseAccess";
import { isSystemRecordId } from "./handoutsLogic";

test("Madeira e Sucata existem no catálogo padrão de sobrevivência", () => {
  assert.ok(VALID_ITEM_ICON_IDS.includes("wood"));
  assert.ok(VALID_ITEM_ICON_IDS.includes("scrap"));

  const wood = SURVIVAL_ITEM_CATALOG.find((item) => item.catalogId === "wood");
  const scrap = SURVIVAL_ITEM_CATALOG.find((item) => item.catalogId === "scrap");

  assert.ok(wood, "Item padrão Madeira deve existir");
  assert.equal(wood.name, "Madeira");
  assert.equal(wood.category, "resource");
  assert.equal(wood.iconId, "wood");

  assert.ok(scrap, "Item padrão Sucata deve existir");
  assert.equal(scrap.name, "Sucata");
  assert.equal(scrap.category, "resource");
  assert.equal(scrap.iconId, "scrap");
});

test("BASE_STATE_ é reconhecido como registro de sistema", () => {
  const id = getBaseStateRecordId("mesa_carnamal");
  assert.equal(id, "BASE_STATE_mesa_carnamal");
  assert.equal(isSystemRecordId(id), true);
  assert.equal(isSystemRecordId("player_abc123"), false);
});

test("detecta, conta e consome Madeira e Sucata na maleta de sobrevivência", () => {
  let inv = createDefaultSurvivalInventoryState();
  const woodCatalog = SURVIVAL_ITEM_CATALOG.find((i) => i.catalogId === "wood")!;
  const scrapCatalog = SURVIVAL_ITEM_CATALOG.find((i) => i.catalogId === "scrap")!;

  const r1 = addItemToSurvivalInventory(inv, { ...woodCatalog, quantity: 3 });
  assert.equal(r1.ok, true);
  if (r1.ok) inv = r1.next;

  const r2 = addItemToSurvivalInventory(inv, { ...woodCatalog, quantity: 2 });
  assert.equal(r2.ok, true);
  if (r2.ok) inv = r2.next;

  const r3 = addItemToSurvivalInventory(inv, { ...scrapCatalog, quantity: 4 });
  assert.equal(r3.ok, true);
  if (r3.ok) inv = r3.next;

  assert.equal(
    detectBaseResourceKind({
      catalogId: undefined,
      iconId: "generic",
      name: "Madeira tratada",
    }),
    "wood",
  );
  assert.equal(
    detectBaseResourceKind({
      catalogId: undefined,
      iconId: "generic",
      name: "Sucata metálica",
    }),
    "scrap",
  );
  assert.equal(
    detectBaseResourceKind({
      catalogId: "ammo",
      iconId: "ammo",
      name: "Munição",
    }),
    null,
  );

  assert.deepEqual(countInventoryBaseResources(inv), { wood: 5, scrap: 4 });

  // Recusa consumo acima do disponível
  const fail = consumeInventoryBaseResources(inv, { wood: 6, scrap: 0 });
  assert.equal(fail.ok, false);

  // Consome 4 Madeiras (remove pilha de 3 e reduz pilha de 2 para 1) e 4 Sucatas (remove pilha inteira)
  const consumed = consumeInventoryBaseResources(inv, { wood: 4, scrap: 4 });
  assert.equal(consumed.ok, true);
  if (consumed.ok) {
    assert.deepEqual(countInventoryBaseResources(consumed.next), {
      wood: 1,
      scrap: 0,
    });
    assert.equal(consumed.next.items.length, 1);
    assert.equal(consumed.next.items[0].quantity, 1);
  }
});

test("Skill Tree da Base possui os 5 blocos e todas as subcategorias esperadas", () => {
  assert.equal(BASE_SKILL_TREE_NODES.length, 17);

  const branches = new Set(BASE_SKILL_TREE_NODES.map((n) => n.branch));
  assert.deepEqual(
    branches,
    new Set([
      "infraestrutura",
      "aquecimento",
      "conforto",
      "seguranca",
      "sobrevivencia",
    ]),
  );

  // Aquecimento possui apenas a Lareira
  const aquecNodes = BASE_SKILL_TREE_NODES.filter(
    (n) => n.branch === "aquecimento",
  );
  assert.equal(aquecNodes.length, 1);
  assert.equal(aquecNodes[0].id, BASE_FIREPLACE_NODE_ID);
  assert.equal(aquecNodes[0].subcategory, "lareira");

  // Sobrevivência possui Geladeira e Filtro de Barro
  const sobrSubs = new Set(
    BASE_SKILL_TREE_NODES.filter((n) => n.branch === "sobrevivencia").map(
      (n) => n.subcategory,
    ),
  );
  assert.deepEqual(sobrSubs, new Set(["geladeira", "filtro_barro"]));

  // Segurança possui Reforço da Parede e Armadilhas
  const segSubs = new Set(
    BASE_SKILL_TREE_NODES.filter((n) => n.branch === "seguranca").map(
      (n) => n.subcategory,
    ),
  );
  assert.deepEqual(segSubs, new Set(["reforco_parede", "armadilhas"]));

  // Conforto possui Dormitórios + ideias adicionais (Sala de Convívio, Enfermaria Improvisada)
  const confSubs = new Set(
    BASE_SKILL_TREE_NODES.filter((n) => n.branch === "conforto").map(
      (n) => n.subcategory,
    ),
  );
  assert.deepEqual(confSubs, new Set(["dormitorios", "convivio", "enfermaria"]));
});

test("depositar recursos, desbloquear nós e ajustar estoque do Mestre", () => {
  let base = createDefaultBaseSharedState("sala_1", 100);
  assert.deepEqual(base.unlockedNodeIds, [BASE_ROOT_NODE_ID]);

  // Não pode comprar tier 2 de Reforço da Parede antes do tier 1
  const blockedTier2 = unlockBaseSkillNode(base, {
    nodeId: "seg_parede_2",
    actorName: "Helena",
    now: 200,
  });
  assert.equal(blockedTier2.ok, false);

  // Deposita 6 Madeiras e 4 Sucatas
  base = depositBaseResources(base, {
    wood: 6,
    scrap: 4,
    actorName: "Helena",
    now: 300,
  });
  assert.deepEqual(base.resources, { wood: 6, scrap: 4 });

  // Infraestrutura (Núcleo) pode ser aprimorada diretamente
  const infraCheck = evaluateBaseNodeEligibility(base, "infra_1");
  assert.equal(infraCheck.canUnlock, true);

  const infraUnlocked = unlockBaseSkillNode(base, {
    nodeId: "infra_1",
    actorName: "Helena",
    now: 350,
  });
  assert.equal(infraUnlocked.ok, true);
  if (infraUnlocked.ok) {
    base = infraUnlocked.next;
    assert.ok(base.unlockedNodeIds.includes("infra_1"));
    // infra_1 custa 3 Madeira e 2 Sucata
    assert.deepEqual(base.resources, { wood: 3, scrap: 2 });
  }

  const unlocked = unlockBaseSkillNode(base, {
    nodeId: BASE_FIREPLACE_NODE_ID,
    actorName: "Helena",
    now: 400,
  });
  assert.equal(unlocked.ok, true);
  if (unlocked.ok) {
    base = unlocked.next;
    assert.ok(base.unlockedNodeIds.includes(BASE_FIREPLACE_NODE_ID));
    // aquec_lareira custa 2 Madeira e 1 Sucata
    assert.deepEqual(base.resources, { wood: 1, scrap: 1 });
  }

  // Não pode comprar o mesmo nó duas vezes
  const dup = unlockBaseSkillNode(base, {
    nodeId: BASE_FIREPLACE_NODE_ID,
    actorName: "Helena",
    now: 500,
  });
  assert.equal(dup.ok, false);

  // Ajuste do Mestre não deixa ficar negativo
  const adjusted = adjustBaseResourcesMaster(base, {
    woodDelta: -10,
    scrapDelta: 5,
    actorName: "Mestre",
    now: 600,
  });
  assert.deepEqual(adjusted.resources, { wood: 0, scrap: 6 });
});

test("Lareira consome 1 Madeira/hora, apaga sem madeira e regula temperatura apenas com tag 'está na base'", () => {
  let base = createDefaultBaseSharedState("sala_heat", 100);
  base = depositBaseResources(base, {
    wood: 4,
    scrap: 1,
    actorName: "Helena",
    now: 120,
  });

  // Desbloqueia Lareira (custa 2 Madeira, 1 Sucata -> restam 2 Madeiras)
  const unlock = unlockBaseSkillNode(base, {
    nodeId: BASE_FIREPLACE_NODE_ID,
    actorName: "Helena",
    currentClockTotalMinutes: 600,
    now: 150,
  });
  assert.equal(unlock.ok, true);
  if (unlock.ok) base = unlock.next;
  assert.equal(base.resources.wood, 2);

  // Ainda apagada -> não regula temperatura
  assert.equal(isBaseHeated(base), false);
  assert.equal(
    isPlayerTemperatureRegulatedByBase(base, hasBaseTag([IN_BASE_TAG])),
    false,
  );

  // Acende Lareira às 10:00 (600 min)
  const litRes = toggleBaseFireplace(base, {
    lit: true,
    currentClockTotalMinutes: 600,
    actorName: "Helena",
    now: 200,
  });
  assert.equal(litRes.ok, true);
  if (litRes.ok) base = litRes.next;

  assert.equal(isBaseHeated(base), true);
  // Jogador COM tag "está na base" fica com temperatura regulada
  assert.equal(
    isPlayerTemperatureRegulatedByBase(base, hasBaseTag([IN_BASE_TAG])),
    true,
  );
  // Jogador SEM tag não tem temperatura regulada
  assert.equal(isPlayerTemperatureRegulatedByBase(base, hasBaseTag([])), false);

  // Avança 1h (660 min) -> consome 1 Madeira (resta 1) e continua acesa
  const after1h = applyDayCycleToBaseState(base, 660, 300);
  assert.equal(after1h.changed, true);
  base = after1h.next;
  assert.equal(base.resources.wood, 1);
  assert.equal(base.fireplace.isLit, true);
  assert.equal(
    isPlayerTemperatureRegulatedByBase(base, hasBaseTag([IN_BASE_TAG])),
    true,
  );

  // Avança mais 1h (720 min) -> consome a última Madeira (0) e apaga automaticamente
  const after2h = applyDayCycleToBaseState(base, 720, 400);
  assert.equal(after2h.changed, true);
  base = after2h.next;
  assert.equal(base.resources.wood, 0);
  assert.equal(base.fireplace.isLit, false);
  assert.equal(isBaseHeated(base), false);
  assert.equal(
    isPlayerTemperatureRegulatedByBase(base, hasBaseTag([IN_BASE_TAG])),
    false,
  );

  // Sem madeira não permite acender
  const cantRelight = toggleBaseFireplace(base, {
    lit: true,
    currentClockTotalMinutes: 720,
    actorName: "Helena",
    now: 450,
  });
  assert.equal(cantRelight.ok, false);
});

test("Filtro de Barro produz garrafas por nível a cada 3 horas e permite coleta", () => {
  let base = createDefaultBaseSharedState("sala_water", 100);
  base = depositBaseResources(base, {
    wood: 10,
    scrap: 15,
    actorName: "Marcos",
    now: 110,
  });

  assert.equal(getBaseWaterFilterLevel(base), 0);
  assert.equal(getBaseWaterFilterMaxBottles(base), 0);

  // Desbloqueia Filtro de Barro Nível I no minuto 360 (06:00)
  const f1 = unlockBaseSkillNode(base, {
    nodeId: "sobr_filtro_1",
    actorName: "Marcos",
    currentClockTotalMinutes: 360,
    now: 120,
  });
  assert.equal(f1.ok, true);
  if (f1.ok) base = f1.next;

  assert.equal(getBaseWaterFilterLevel(base), 1);
  assert.equal(getBaseWaterFilterMaxBottles(base), 3);
  assert.equal(getMinutesUntilNextWaterBatch(base), 180);

  // Avança 2h (480 min) -> ainda não completou 3h
  const after2h = applyDayCycleToBaseState(base, 480, 150);
  assert.equal(after2h.changed, true);
  base = after2h.next;
  assert.equal(base.waterFilter.storedBottles, 0);
  assert.equal(getMinutesUntilNextWaterBatch(base), 60);

  // Avança mais 1h (540 min) -> completa 3h -> +1 garrafa
  const after3h = applyDayCycleToBaseState(base, 540, 200);
  assert.equal(after3h.changed, true);
  base = after3h.next;
  assert.equal(base.waterFilter.storedBottles, 1);

  // Evolui para Nível II (produz 2 por 3h, cap 6)
  const f2 = unlockBaseSkillNode(base, {
    nodeId: "sobr_filtro_2",
    actorName: "Marcos",
    currentClockTotalMinutes: 540,
    now: 220,
  });
  assert.equal(f2.ok, true);
  if (f2.ok) base = f2.next;
  assert.equal(getBaseWaterFilterLevel(base), 2);
  assert.equal(getBaseWaterFilterMaxBottles(base), 6);

  // Avança 6h (900 min) -> 2 ciclos * 2 garrafas = +4 garrafas (total 5)
  const after6h = applyDayCycleToBaseState(base, 900, 300);
  assert.equal(after6h.changed, true);
  base = after6h.next;
  assert.equal(base.waterFilter.storedBottles, 5);

  // Coleta 1 garrafa -> restam 4
  const collected = collectWaterFromFilter(base, {
    count: 1,
    actorName: "Marcos",
    now: 350,
  });
  assert.equal(collected.ok, true);
  if (collected.ok) {
    assert.equal(collected.collected, 1);
    base = collected.next;
    assert.equal(base.waterFilter.storedBottles, 4);
  }
});

test("Geladeira armazena apenas comidas, respeita capacidade por nível e permite retirar", () => {
  let base = createDefaultBaseSharedState("sala_fridge", 100);
  base = depositBaseResources(base, {
    wood: 10,
    scrap: 10,
    actorName: "Clara",
    now: 110,
  });

  const ration = SURVIVAL_ITEM_CATALOG.find((i) => i.catalogId === "hot_meal")!;
  const ammo = SURVIVAL_ITEM_CATALOG.find((i) => i.catalogId === "knife")!;

  const rationItem = {
    id: "inv_ration_1",
    catalogId: ration.catalogId,
    name: ration.name,
    description: ration.description,
    category: ration.category,
    iconId: ration.iconId,
    baseWidth: ration.baseWidth,
    baseHeight: ration.baseHeight,
    rotation: 0 as const,
    x: 0,
    y: 0,
    quantity: 3,
    effect: ration.effect,
    consumableOnUse: ration.consumableOnUse,
  };
  const ammoItem = {
    id: "inv_ammo_1",
    catalogId: ammo.catalogId,
    name: ammo.name,
    description: ammo.description,
    category: ammo.category,
    iconId: ammo.iconId,
    baseWidth: ammo.baseWidth,
    baseHeight: ammo.baseHeight,
    rotation: 0 as const,
    x: 2,
    y: 0,
    quantity: 6,
    effect: ammo.effect,
    consumableOnUse: ammo.consumableOnUse,
  };

  assert.equal(isFoodInventoryItem(rationItem), true);
  assert.equal(isFoodInventoryItem(ammoItem), false);

  // Bloqueado antes de desbloquear Geladeira
  const lockedStore = storeFoodInBaseFridge(base, {
    item: rationItem,
    quantity: 1,
    actorName: "Clara",
    now: 120,
  });
  assert.equal(lockedStore.ok, false);

  // Desbloqueia Geladeira I (capacidade 6)
  const g1 = unlockBaseSkillNode(base, {
    nodeId: "sobr_geladeira_1",
    actorName: "Clara",
    now: 130,
  });
  assert.equal(g1.ok, true);
  if (g1.ok) base = g1.next;
  assert.equal(getBaseFridgeLevel(base), 1);
  assert.equal(getBaseFridgeCapacity(base), 6);

  // Recusa item que não é comida
  const nonFood = storeFoodInBaseFridge(base, {
    item: ammoItem,
    quantity: 1,
    actorName: "Clara",
    now: 140,
  });
  assert.equal(nonFood.ok, false);

  // Guarda 2 rações
  const stored = storeFoodInBaseFridge(base, {
    item: rationItem,
    quantity: 2,
    actorName: "Clara",
    now: 150,
  });
  assert.equal(stored.ok, true);
  if (stored.ok) base = stored.next;
  assert.equal(base.fridgeItems.length, 1);
  assert.equal(base.fridgeItems[0].quantity, 2);

  // Evolui para Geladeira II (capacidade 12)
  const g2 = unlockBaseSkillNode(base, {
    nodeId: "sobr_geladeira_2",
    actorName: "Clara",
    now: 160,
  });
  assert.equal(g2.ok, true);
  if (g2.ok) base = g2.next;
  assert.equal(getBaseFridgeLevel(base), 2);
  assert.equal(getBaseFridgeCapacity(base), 12);

  // Retira alimento da Geladeira
  const storedId = base.fridgeItems[0].id;
  const withdrawn = withdrawFoodFromBaseFridge(base, {
    fridgeItemId: storedId,
    actorName: "Clara",
    now: 170,
  });
  assert.equal(withdrawn.ok, true);
  if (withdrawn.ok) {
    assert.equal(withdrawn.withdrawnItem.name, ration.name);
    assert.equal(withdrawn.withdrawnItem.quantity, 2);
    base = withdrawn.next;
    assert.equal(base.fridgeItems.length, 0);
  }
});

test("reset da Base limpa instalações/itens e Sair da Base revoga acesso e tag de forma sincronizada", () => {
  let base = createDefaultBaseSharedState("sala_reset", 100);
  base = depositBaseResources(base, {
    wood: 10,
    scrap: 10,
    actorName: "Marcos",
    now: 200,
  });
  const unlockRes = unlockBaseSkillNode(base, {
    nodeId: "seg_parede_1",
    actorName: "Marcos",
    now: 300,
  });
  assert.equal(unlockRes.ok, true);
  const preReset = unlockRes.ok ? unlockRes.next : base;

  const afterReset = resetBaseSharedState(preReset, 400);
  assert.equal(afterReset.resetEpoch, 1);
  assert.deepEqual(afterReset.resources, { wood: 0, scrap: 0 });
  assert.deepEqual(afterReset.unlockedNodeIds, [BASE_ROOT_NODE_ID]);
  assert.equal(afterReset.fireplace.isLit, false);
  assert.equal(afterReset.waterFilter.storedBottles, 0);
  assert.deepEqual(afterReset.fridgeItems, []);

  // Snapshot antigo (resetEpoch 0) mesmo com timestamp artificial maior não sobrescreve o reset
  const stale = normalizeBaseSharedState(
    { ...preReset, updatedAt: 99999 },
    "sala_reset",
  );
  const merged = mergeBaseSharedStates(afterReset, stale);
  assert.equal(merged.resetEpoch, 1);
  assert.deepEqual(merged.resources, { wood: 0, scrap: 0 });
  assert.deepEqual(merged.unlockedNodeIds, [BASE_ROOT_NODE_ID]);

  // Fluxo Sair da Base remove tag "está na base" e vence snapshot anterior de aprovação no merge
  let access = createDefaultBaseAccessState("sala_reset", 100);
  access = upsertBaseAccessRequest(access, {
    playerId: "p1",
    playerName: "Marcos",
    now: 200,
  });
  access = approveBaseAccessRequest(access, {
    playerId: "p1",
    now: 300,
  });
  assert.equal(access.members.p1.inBase, true);

  const afterLeave = leaveBaseAccess(access, {
    playerId: "p1",
    playerName: "Marcos",
    now: 350,
  });
  assert.equal(afterLeave.members.p1.inBase, false);
  assert.equal(afterLeave.members.p1.unlocked, false);
  assert.equal(afterLeave.members.p1.tag, null);
  assert.deepEqual(afterLeave.members.p1.tags, []);

  const mergedLeave = mergeBaseAccessStates(afterLeave, access);
  assert.equal(mergedLeave.members.p1.inBase, false);
  assert.equal(mergedLeave.members.p1.unlocked, false);

  // Reset de acessos também limpa membros e vence snapshots antigos
  const resetAccess = resetBaseAccessState(access, 400);
  assert.equal(resetAccess.resetEpoch, 1);
  assert.deepEqual(resetAccess.members, {});
  assert.deepEqual(resetAccess.requests, {});

  const mergedAccess = mergeBaseAccessStates(resetAccess, access);
  assert.equal(mergedAccess.resetEpoch, 1);
  assert.deepEqual(mergedAccess.members, {});
});
