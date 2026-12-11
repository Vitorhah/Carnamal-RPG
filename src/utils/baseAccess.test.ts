import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  IN_BASE_TAG,
  approveBaseAccessRequest,
  createDefaultBaseAccessState,
  denyBaseAccessRequest,
  ensureBaseTag,
  getBaseAccessRecordId,
  getPendingBaseAccessRequests,
  hasBaseTag,
  mergeBaseAccessStates,
  normalizeBaseAccessState,
  removeBaseTag,
  upsertBaseAccessRequest,
} from "./baseAccess";
import { isSystemRecordId } from "./handoutsLogic";

describe("baseAccess (Aba Base + Notificação ao Mestre + Tag 'está na base')", () => {
  it("registers BASE_ACCESS_* as a system record excluded from player cards", () => {
    const id = getBaseAccessRecordId("default-table");
    assert.equal(id.startsWith("BASE_ACCESS_"), true);
    assert.equal(isSystemRecordId(id), true);
  });

  it("handles player request -> Master approval -> unlocks Base and assigns 'está na base' tag", () => {
    let state = createDefaultBaseAccessState("mesa_1", 1000);
    state = upsertBaseAccessRequest(state, {
      playerId: "player_1",
      playerName: "Arthur",
      now: 2000,
    });

    const pending = getPendingBaseAccessRequests(state);
    assert.equal(pending.length, 1);
    assert.equal(pending[0].playerId, "player_1");
    assert.equal(pending[0].playerName, "Arthur");
    assert.equal(pending[0].status, "pending");

    const approved = approveBaseAccessRequest(state, {
      playerId: "player_1",
      approvedBy: "master_uid",
      now: 3000,
    });

    assert.equal(getPendingBaseAccessRequests(approved).length, 0);
    assert.equal(approved.requests.player_1.status, "approved");
    assert.equal(approved.members.player_1.unlocked, true);
    assert.equal(approved.members.player_1.inBase, true);
    assert.equal(approved.members.player_1.tag, IN_BASE_TAG);
    assert.equal(IN_BASE_TAG, "está na base");
    assert.equal(hasBaseTag(approved.members.player_1.tags), true);
  });

  it("handles Master denial cleanly without granting access or base tag", () => {
    let state = createDefaultBaseAccessState("mesa_1", 1000);
    state = upsertBaseAccessRequest(state, {
      playerId: "player_2",
      playerName: "Beatriz",
      now: 2000,
    });

    const denied = denyBaseAccessRequest(state, {
      playerId: "player_2",
      resolvedBy: "master_uid",
      now: 2500,
    });

    assert.equal(getPendingBaseAccessRequests(denied).length, 0);
    assert.equal(denied.requests.player_2.status, "denied");
    assert.equal(denied.members.player_2, undefined);
  });

  it("merges concurrent requests from different players non-destructively", () => {
    const base = upsertBaseAccessRequest(
      createDefaultBaseAccessState("mesa_1", 1000),
      { playerId: "p1", playerName: "Agente 1", now: 2000 },
    );
    const other = upsertBaseAccessRequest(
      createDefaultBaseAccessState("mesa_1", 1000),
      { playerId: "p2", playerName: "Agente 2", now: 2100 },
    );

    const merged = mergeBaseAccessStates(base, other);
    const pending = getPendingBaseAccessRequests(merged);
    assert.equal(pending.length, 2);
    assert.deepEqual(
      pending.map((r) => r.playerId),
      ["p1", "p2"],
    );

    const normalized = normalizeBaseAccessState(merged, "mesa_1");
    assert.equal(getPendingBaseAccessRequests(normalized).length, 2);
  });

  it("manages player character code tags safely without duplicates", () => {
    assert.equal(hasBaseTag([]), false);
    const added = ensureBaseTag(["investigador"]);
    assert.deepEqual(added, ["investigador", "está na base"]);
    assert.deepEqual(ensureBaseTag(added), ["investigador", "está na base"]);
    assert.equal(hasBaseTag(added), true);
    assert.deepEqual(removeBaseTag(added), ["investigador"]);
  });
});
