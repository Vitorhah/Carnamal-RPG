import test from "node:test";
import assert from "node:assert/strict";
import { isSystemRecordId } from "./handoutsLogic";
import {
  createChestItemEntryFromCatalog,
  createDefaultMasterCatalog,
  createSurvivalChestDispatch,
  deleteMasterCatalogItem,
  dismissChestFromQueue,
  getSurvivalCatalogRecordId,
  getSurvivalChestPlayerRecordId,
  normalizeMasterCatalogState,
  normalizePendingChestsQueue,
  removeChestItemFromQueue,
  upsertMasterCatalogItem,
} from "./survivalItemsCatalog";

test("Master survival catalog CRUD, editing defaults, and reset", () => {
  const defaults = createDefaultMasterCatalog();
  assert.ok(defaults.length >= 20);

  // Editar um item padrão existente (canned_food)
  const canned = defaults.find((it) => it.catalogId === "canned_food");
  assert.ok(canned);

  const editRes = upsertMasterCatalogItem(defaults, {
    ...canned!,
    name: "Carne Enlatada Estragada",
    baseWidth: 2,
    baseHeight: 2,
    effect: { type: "restore_hunger", amount: 1 },
  });
  assert.equal(editRes.ok, true);
  if (!editRes.ok) return;

  const updated = editRes.next.find((it) => it.catalogId === "canned_food");
  assert.equal(updated?.name, "Carne Enlatada Estragada");
  assert.equal(updated?.baseHeight, 2);

  // Criar um item novo do Mestre
  const addRes = upsertMasterCatalogItem(editRes.next, {
    name: "Chave Enferrujada do Necrotério",
    description: "Abre a câmara fria -2.",
    category: "key_item",
    iconId: "key",
    baseWidth: 1,
    baseHeight: 1,
    defaultQuantity: 1,
    consumableOnUse: false,
    effect: { type: "none" },
  });
  assert.equal(addRes.ok, true);
  if (!addRes.ok) return;
  assert.equal(addRes.next.length, defaults.length + 1);

  // Excluir item padrão
  const afterDelete = deleteMasterCatalogItem(addRes.next, "canned_food");
  assert.equal(afterDelete.some((it) => it.catalogId === "canned_food"), false);

  // Normalização preserva lista vazia se mestre excluiu tudo explicitamente
  const emptyNorm = normalizeMasterCatalogState({ items: [], updatedAt: 1234 });
  assert.equal(emptyNorm.items.length, 0);
  assert.equal(emptyNorm.updatedAt, 1234);

  // Catálogo legado (sem catalogVersion) recebe automaticamente Madeira e Sucata
  const legacyItems = defaults.filter(
    (it) => it.catalogId !== "wood" && it.catalogId !== "scrap",
  );
  const migrated = normalizeMasterCatalogState({
    items: legacyItems,
    updatedAt: 5000,
  });
  assert.equal(
    migrated.items.some((it) => it.catalogId === "wood"),
    true,
  );
  assert.equal(
    migrated.items.some((it) => it.catalogId === "scrap"),
    true,
  );

  // Exclusão explícita de Madeira/Sucata após v2 é respeitada
  const respectingDelete = normalizeMasterCatalogState({
    items: legacyItems,
    updatedAt: 6000,
    catalogVersion: 2,
    deletedDefaultIds: ["wood", "scrap"],
  });
  assert.equal(
    respectingDelete.items.some((it) => it.catalogId === "wood"),
    false,
  );
  assert.equal(
    respectingDelete.items.some((it) => it.catalogId === "scrap"),
    false,
  );
});

test("Survival Chest dispatch creation, item collection, and system record filtering", () => {
  const defaults = createDefaultMasterCatalog();
  const shotgun = defaults.find((i) => i.catalogId === "shotgun")!;
  const medkit = defaults.find((i) => i.catalogId === "medkit")!;

  const entry1 = createChestItemEntryFromCatalog(shotgun, 1);
  const entry2 = createChestItemEntryFromCatalog(medkit, 2);

  const chest = createSurvivalChestDispatch({
    roomId: "mesa-01",
    title: "Baú da Capela",
    description: "Encontrado atrás do altar.",
    items: [entry1, entry2],
    targetPlayerIds: ["player_a", "player_b"],
    now: 5000,
  });

  assert.ok(chest);
  assert.equal(chest!.items.length, 2);
  assert.deepEqual(chest!.targetPlayerIds, ["player_a", "player_b"]);

  const normalizedQueue = normalizePendingChestsQueue({ chests: [chest] }, "mesa-01");
  assert.equal(normalizedQueue.length, 1);

  // Coletar 1 item do baú remove só ele; coletar o último remove o baú inteiro
  const afterFirst = removeChestItemFromQueue(
    normalizedQueue,
    chest!.id,
    entry1.chestItemId,
  );
  assert.equal(afterFirst.length, 1);
  assert.equal(afterFirst[0].items.length, 1);
  assert.equal(afterFirst[0].items[0].chestItemId, entry2.chestItemId);

  const afterSecond = removeChestItemFromQueue(
    afterFirst,
    chest!.id,
    entry2.chestItemId,
  );
  assert.equal(afterSecond.length, 0);

  // Dismiss remove explicitamente
  const afterDismiss = dismissChestFromQueue(normalizedQueue, chest!.id);
  assert.equal(afterDismiss.length, 0);

  // Garantir que registros do sistema nunca apareçam como cards de jogadores
  assert.equal(isSystemRecordId(getSurvivalCatalogRecordId("mesa-01")), true);
  assert.equal(
    isSystemRecordId(getSurvivalChestPlayerRecordId("mesa-01", "player_a")),
    true,
  );
});
