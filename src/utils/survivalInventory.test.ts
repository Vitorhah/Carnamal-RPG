import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_GRID_COLS,
  DEFAULT_GRID_ROWS,
  addItemToSurvivalInventory,
  canPlaceItemInGrid,
  computeOccupiedCellCount,
  createDefaultSurvivalInventoryState,
  getEffectiveDimensions,
  moveOrRotateItemInInventory,
  normalizeSurvivalInventoryState,
  removeItemFromSurvivalInventory,
  rotateItemInPlace,
} from "./survivalInventory";

describe("survivalInventory spatial grid engine", () => {
  it("adds items of varying dimensions (1x1, 2x1, 3x2) and enforces grid capacity", () => {
    let inv = createDefaultSurvivalInventoryState();
    assert.equal(inv.grid.cols, DEFAULT_GRID_COLS); // 8
    assert.equal(inv.grid.rows, DEFAULT_GRID_ROWS); // 5 (40 cells)

    const shotgunRes = addItemToSurvivalInventory(inv, {
      name: "Espingarda Serrada",
      description: "Arma pesada",
      category: "weapon",
      iconId: "shotgun",
      baseWidth: 3,
      baseHeight: 2,
      quantity: 1,
      effect: { type: "roll_formula", formula: "2d8+AGL" },
    });
    assert.equal(shotgunRes.ok, true);
    if (!shotgunRes.ok) return;
    inv = shotgunRes.next;
    assert.equal(shotgunRes.addedItem.x, 0);
    assert.equal(shotgunRes.addedItem.y, 0);
    assert.equal(computeOccupiedCellCount(inv.items), 6);

    // Fill remaining space completely with 1x1 items (34 more)
    for (let i = 0; i < 34; i++) {
      const r = addItemToSurvivalInventory(inv, {
        name: `Munição ${i}`,
        description: "",
        category: "resource",
        iconId: "ammo",
        baseWidth: 1,
        baseHeight: 1,
        quantity: 1,
        effect: { type: "none" },
      });
      assert.equal(r.ok, true);
      if (r.ok) inv = r.next;
    }
    assert.equal(computeOccupiedCellCount(inv.items), 40);

    // Next item must be rejected cleanly due to lack of grid space
    const overflow = addItemToSurvivalInventory(inv, {
      name: "Item Extra",
      description: "",
      category: "tool",
      iconId: "lighter",
      baseWidth: 1,
      baseHeight: 1,
      quantity: 1,
      effect: { type: "none" },
    });
    assert.equal(overflow.ok, false);
  });

  it("detects bounds overflow and item-to-item collisions accurately", () => {
    let inv = createDefaultSurvivalInventoryState();
    const a = addItemToSurvivalInventory(inv, {
      id: "item_a",
      name: "Kit Médico",
      description: "",
      category: "consumable",
      iconId: "medkit",
      baseWidth: 2,
      baseHeight: 2,
      quantity: 1,
      preferredX: 2,
      preferredY: 1,
      effect: { type: "heal_hp", amount: 12 },
    });
    assert.equal(a.ok, true);
    if (a.ok) inv = a.next;

    const b = addItemToSurvivalInventory(inv, {
      id: "item_b",
      name: "Ração Enlatada",
      description: "",
      category: "consumable",
      iconId: "canned_food",
      baseWidth: 2,
      baseHeight: 1,
      quantity: 1,
      preferredX: 5,
      preferredY: 1,
      effect: { type: "restore_hunger", amount: 3 },
    });
    assert.equal(b.ok, true);
    if (b.ok) inv = b.next;

    // Out of bounds: 2-wide item at x=7 in 8-wide grid
    const oob = canPlaceItemInGrid(inv.grid, inv.items, { x: 7, y: 0, width: 2, height: 1 }, "item_b");
    assert.equal(oob.valid, false);
    assert.equal(oob.reason, "out_of_bounds");

    // Collision: overlapping item_a (2,1 -> 3,2)
    const hit = moveOrRotateItemInInventory(inv, "item_b", 3, 2, 0);
    assert.equal(hit.ok, false);
    if (!hit.ok) {
      assert.equal(hit.validation.reason, "collision");
      assert.deepEqual(hit.validation.collidingIds, ["item_a"]);
    }

    // Valid move adjacent to item_a
    const validMove = moveOrRotateItemInInventory(inv, "item_b", 4, 1, 0);
    assert.equal(validMove.ok, true);
  });

  it("rotates items 90 degrees, swaps dimensions, and rejects invalid rotations on edges or collisions", () => {
    let inv = createDefaultSurvivalInventoryState();
    const f = addItemToSurvivalInventory(inv, {
      id: "knife_1",
      name: "Faca",
      description: "",
      category: "weapon",
      iconId: "knife",
      baseWidth: 2,
      baseHeight: 1,
      quantity: 1,
      preferredX: 0,
      preferredY: 4, // bottom row!
      effect: { type: "roll_formula", formula: "1d4+FOR" },
    });
    assert.equal(f.ok, true);
    if (f.ok) inv = f.next;

    // Cannot rotate to 1x2 at y=4 (would exceed row 5)
    const badRotate = rotateItemInPlace(inv, "knife_1", true);
    assert.equal(badRotate.ok, false);
    if (!badRotate.ok) {
      assert.equal(badRotate.validation.reason, "out_of_bounds");
    }

    // Move to y=2, then rotate 90deg -> 1x2 succeeds
    const moved = moveOrRotateItemInInventory(inv, "knife_1", 0, 2, 0);
    assert.equal(moved.ok, true);
    if (!moved.ok) return;
    inv = moved.next;

    const rotated = rotateItemInPlace(inv, "knife_1", true);
    assert.equal(rotated.ok, true);
    if (!rotated.ok) return;
    inv = rotated.next;

    const item = inv.items[0];
    assert.equal(item.rotation, 90);
    assert.deepEqual(getEffectiveDimensions(item), { width: 1, height: 2 });

    // Remove item cleans inventory
    inv = removeItemFromSurvivalInventory(inv, "knife_1");
    assert.equal(inv.items.length, 0);
  });

  it("migrates legacy text inventory slots cleanly and prevents corrupt overlaps during normalization", () => {
    const migrated = normalizeSurvivalInventoryState(undefined, [
      "Faca Tática 1d4+FOR",
      "",
      "Chave do Porão",
      "",
      "",
      "",
    ]);
    assert.equal(migrated.items.length, 2);
    assert.equal(migrated.items[0].name, "Faca Tática 1d4+FOR");
    assert.equal(migrated.items[0].baseWidth, 2);
    assert.equal(migrated.items[0].category, "weapon");
    assert.equal(migrated.items[1].name, "Chave do Porão");
    assert.equal(migrated.items[1].baseWidth, 1);

    // Overlapping raw data gets resolved safely to a free cell without crashing
    const repaired = normalizeSurvivalInventoryState({
      grid: { cols: 8, rows: 5 },
      items: [
        { id: "a", name: "A", baseWidth: 2, baseHeight: 2, rotation: 0, x: 0, y: 0, category: "tool", iconId: "generic", quantity: 1 },
        { id: "b", name: "B", baseWidth: 2, baseHeight: 1, rotation: 0, x: 0, y: 0, category: "tool", iconId: "generic", quantity: 1 },
      ],
    });
    assert.equal(repaired.items.length, 2);
    assert.notDeepEqual(
      { x: repaired.items[1].x, y: repaired.items[1].y },
      { x: 0, y: 0 },
    );
  });
});
