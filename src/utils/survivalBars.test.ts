import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DAILY_SURVIVAL_CHECK_MINUTE,
  DEFAULT_SURVIVAL_BAR_MAX,
  HUNGER_DECAY_INTERVAL_MINUTES,
  SURVIVAL_HUNGER_STATUS_ID,
  SURVIVAL_RULES_REFERENCE,
  SURVIVAL_THIRST_STATUS_ID,
  THIRST_DECAY_INTERVAL_MINUTES,
  adjustSurvivalBarValue,
  applyDayCycleElapsedToSurvivalBars,
  createDefaultSurvivalBarsState,
  determineDailySurvivalTestRequirement,
  formatSurvivalDecaySummary,
  getAutomaticOtherSurvivalEffect,
  getSurvivalCheckDayForCycle,
  normalizeSurvivalBarsState,
  reconcileSurvivalRecovery,
  resolveDailySurvivalCheckRoll,
  setSurvivalBarValue,
  switchPendingCheckKind,
  toggleSurvivalBarSquare,
} from "./survivalBars";
import { getDayCycleTotalMinutes } from "./dayCycle";

describe("survivalBars (Fome e Sede)", () => {
  it("creates and normalizes default 6-square bars safely", () => {
    const def = createDefaultSurvivalBarsState();
    assert.equal(def.hunger.current, DEFAULT_SURVIVAL_BAR_MAX);
    assert.equal(def.hunger.max, 6);
    assert.equal(def.thirst.current, DEFAULT_SURVIVAL_BAR_MAX);
    assert.equal(def.thirst.max, 6);
    assert.equal(def.tracking?.lastDayTotalMinutes, null);
    assert.equal(def.conditions?.hungerStage, 0);
    assert.equal(def.conditions?.thirstStage, 0);
    assert.equal(def.pendingCheck, null);

    const clamped = normalizeSurvivalBarsState({
      hunger: { current: -4, max: 6 },
      thirst: { current: 99, max: 6 },
    });
    assert.equal(clamped.hunger.current, 0);
    assert.equal(clamped.thirst.current, 6);
    assert.equal(clamped.tracking?.lastDayTotalMinutes, null);
    assert.equal(clamped.tracking?.hungerElapsedMinutes, 0);
    assert.equal(clamped.tracking?.thirstElapsedMinutes, 0);
  });

  it("toggles individual timer-style squares cleanly and supports stepping to 0 and max", () => {
    let bars = createDefaultSurvivalBarsState();
    bars = toggleSurvivalBarSquare(bars, "hunger", 2);
    assert.equal(bars.hunger.current, 3);
    assert.equal(bars.thirst.current, 6);

    bars = toggleSurvivalBarSquare(bars, "hunger", 2);
    assert.equal(bars.hunger.current, 2);

    bars = toggleSurvivalBarSquare(bars, "hunger", 0);
    assert.equal(bars.hunger.current, 1);
    bars = toggleSurvivalBarSquare(bars, "hunger", 0);
    assert.equal(bars.hunger.current, 0);

    bars = adjustSurvivalBarValue(bars, "thirst", -2);
    assert.equal(bars.thirst.current, 4);
    bars = adjustSurvivalBarValue(bars, "thirst", 10);
    assert.equal(bars.thirst.current, 6);
    bars = setSurvivalBarValue(bars, "thirst", -5);
    assert.equal(bars.thirst.current, 0);
  });

  it("preserves the official difficulty table and attribute mapping accurately", () => {
    assert.equal(DAILY_SURVIVAL_CHECK_MINUTE, 360);
    assert.equal(SURVIVAL_RULES_REFERENCE.hunger.attribute, "SAN");
    assert.deepEqual(
      SURVIVAL_RULES_REFERENCE.hunger.stages.map((s) => s.difficulty),
      [10, 13, 16],
    );

    assert.equal(SURVIVAL_RULES_REFERENCE.thirst.attribute, "VIT");
    assert.deepEqual(
      SURVIVAL_RULES_REFERENCE.thirst.stages.map((s) => s.difficulty),
      [8, 11, 14],
    );
  });

  it("anchors initial DayCycle timestamp without draining bars or triggering retroactive daily check", () => {
    const initial = setSurvivalBarValue(
      createDefaultSurvivalBarsState(),
      "thirst",
      2,
    );
    const day5Noon = getDayCycleTotalMinutes({ day: 5, minuteOfDay: 12 * 60 });
    const anchored = applyDayCycleElapsedToSurvivalBars(initial, day5Noon);

    assert.equal(anchored.changed, true);
    assert.equal(anchored.hungerLost, 0);
    assert.equal(anchored.thirstLost, 0);
    assert.equal(anchored.triggeredDailyCheck, null);
    assert.equal(anchored.next.pendingCheck, null);
    assert.equal(anchored.next.tracking?.lastDayTotalMinutes, day5Noon);
    assert.equal(anchored.next.tracking?.lastCheckedDay, 5);

    const repeat = applyDayCycleElapsedToSurvivalBars(anchored.next, day5Noon);
    assert.equal(repeat.changed, false);
  });

  it("accumulates incremental +1h advances accurately (-1 Fome / 4h, -1 Sede / 2h)", () => {
    assert.equal(HUNGER_DECAY_INTERVAL_MINUTES, 240);
    assert.equal(THIRST_DECAY_INTERVAL_MINUTES, 120);

    let t = getDayCycleTotalMinutes({ day: 1, minuteOfDay: 8 * 60 });
    let bars = applyDayCycleElapsedToSurvivalBars(
      createDefaultSurvivalBarsState(),
      t,
    ).next;

    t += 60;
    let res = applyDayCycleElapsedToSurvivalBars(bars, t);
    bars = res.next;
    assert.equal(res.hungerLost, 0);
    assert.equal(res.thirstLost, 0);
    assert.equal(res.triggeredDailyCheck, null);

    t += 60;
    res = applyDayCycleElapsedToSurvivalBars(bars, t);
    bars = res.next;
    assert.equal(res.hungerLost, 0);
    assert.equal(res.thirstLost, 1);
    assert.equal(bars.thirst.current, 5);

    t += 60;
    res = applyDayCycleElapsedToSurvivalBars(bars, t);
    bars = res.next;
    assert.equal(res.hungerLost, 0);
    assert.equal(res.thirstLost, 0);

    t += 60;
    res = applyDayCycleElapsedToSurvivalBars(bars, t);
    bars = res.next;
    assert.equal(res.hungerLost, 1);
    assert.equal(res.thirstLost, 1);
    assert.equal(bars.hunger.current, 5);
    assert.equal(bars.thirst.current, 4);
    assert.equal(
      formatSurvivalDecaySummary(res.hungerLost, res.thirstLost),
      "-1 Fome · -1 Sede",
    );
  });

  it("triggers daily survival check at 06:00+ based on the smaller bar and skips if both are full", () => {
    assert.equal(getSurvivalCheckDayForCycle(2, 5 * 60 + 59), 1);
    assert.equal(getSurvivalCheckDayForCycle(2, 6 * 60), 2);

    // Case 1: Day 2 05:00 with hunger=3, thirst=5 -> +1h reaches Day 2 06:00 -> triggers Fome (SAN, Dif 10)
    let t = getDayCycleTotalMinutes({ day: 2, minuteOfDay: 5 * 60 });
    let bars = createDefaultSurvivalBarsState();
    bars = setSurvivalBarValue(bars, "hunger", 3);
    bars = setSurvivalBarValue(bars, "thirst", 5);
    bars = applyDayCycleElapsedToSurvivalBars(bars, t).next;
    assert.equal(bars.pendingCheck, null);

    t += 60; // Day 2 06:00
    const res = applyDayCycleElapsedToSurvivalBars(bars, t, 1000);
    assert.ok(res.triggeredDailyCheck);
    assert.equal(res.triggeredDailyCheck?.day, 2);
    assert.equal(res.triggeredDailyCheck?.kind, "hunger");
    assert.equal(res.triggeredDailyCheck?.attribute, "SAN");
    assert.equal(res.triggeredDailyCheck?.difficulty, 10);
    assert.equal(res.triggeredDailyCheck?.targetStage, 1);
    assert.equal(res.triggeredDailyCheck?.tied, false);

    // Case 2: Both bars full at 06:00 -> no check required
    const fullBars = createDefaultSurvivalBarsState();
    assert.equal(determineDailySurvivalTestRequirement(fullBars, 3), null);

    // Case 3: Tie below max (both 4/6) -> tied=true and switchable between Sede (VIT) and Fome (SAN)
    let tiedBars = setSurvivalBarValue(createDefaultSurvivalBarsState(), "hunger", 4);
    tiedBars = setSurvivalBarValue(tiedBars, "thirst", 4);
    const tiedReq = determineDailySurvivalTestRequirement(tiedBars, 3, 2000);
    assert.ok(tiedReq);
    assert.equal(tiedReq?.tied, true);
    assert.equal(tiedReq?.kind, "thirst");
    assert.equal(tiedReq?.difficulty, 8);
    const switched = switchPendingCheckKind(tiedReq!, tiedBars.conditions, "hunger");
    assert.equal(switched.kind, "hunger");
    assert.equal(switched.attribute, "SAN");
    assert.equal(switched.difficulty, 10);
  });

  it("applies exact official Sede & Fome stage penalties, syncs Post-its, and recovers max stats when bar refills", () => {
    // Prepare pending Sede I check (Dif 8)
    let bars = setSurvivalBarValue(createDefaultSurvivalBarsState(), "thirst", 3);
    bars = {
      ...bars,
      pendingCheck: determineDailySurvivalTestRequirement(bars, 2, 100),
    };

    // Pass Sede I with 8 (8 >= 8) -> no penalty
    const passRes = resolveDailySurvivalCheckRoll({
      survival: bars,
      hp: { current: 26, max: 26 },
      sm: { current: 34, max: 34 },
      statusEffects: [],
      rollTotal: 8,
    });
    assert.ok(passRes);
    assert.equal(passRes?.success, true);
    assert.equal(passRes?.nextHp.max, 26);
    assert.equal(passRes?.nextSurvival.conditions?.thirstStage, 0);
    assert.equal(passRes?.nextSurvival.pendingCheck, null);

    // Fail Sede I with 7 (< 8) -> -10 HP Max (26 -> 16), Post-it added
    const fail1 = resolveDailySurvivalCheckRoll({
      survival: bars,
      hp: { current: 26, max: 26 },
      sm: { current: 34, max: 34 },
      statusEffects: [],
      rollTotal: 7,
    });
    assert.ok(fail1);
    assert.equal(fail1?.success, false);
    assert.equal(fail1?.nextHp.max, 16);
    assert.equal(fail1?.nextHp.current, 16);
    assert.equal(fail1?.nextSurvival.conditions?.thirstStage, 1);
    assert.equal(fail1?.nextSurvival.conditions?.appliedHpMaxPenalty, 10);
    assert.ok(fail1?.nextStatusEffects.some((e) => e.id === SURVIVAL_THIRST_STATUS_ID));

    // Advance to Sede 2 (Dif 11) and fail -> another -10 HP Max (16 -> 6)
    const barsStage2 = {
      ...fail1!.nextSurvival,
      pendingCheck: determineDailySurvivalTestRequirement(fail1!.nextSurvival, 3, 200),
    };
    assert.equal(barsStage2.pendingCheck?.targetStage, 2);
    assert.equal(barsStage2.pendingCheck?.difficulty, 11);

    const fail2 = resolveDailySurvivalCheckRoll({
      survival: barsStage2,
      hp: fail1!.nextHp,
      sm: fail1!.nextSm,
      statusEffects: fail1!.nextStatusEffects,
      rollTotal: 10,
    });
    assert.equal(fail2?.nextHp.max, 6);
    assert.equal(fail2?.nextSurvival.conditions?.thirstStage, 2);
    assert.equal(fail2?.nextSurvival.conditions?.appliedHpMaxPenalty, 20);

    // Advance to Sede 3 (Dif 14) and fail -> HP Max clamped at 1 (actual delta 5), HP current -15 -> 0
    const barsStage3 = {
      ...fail2!.nextSurvival,
      pendingCheck: determineDailySurvivalTestRequirement(fail2!.nextSurvival, 4, 300),
    };
    assert.equal(barsStage3.pendingCheck?.targetStage, 3);
    assert.equal(barsStage3.pendingCheck?.difficulty, 14);

    const fail3 = resolveDailySurvivalCheckRoll({
      survival: barsStage3,
      hp: fail2!.nextHp,
      sm: fail2!.nextSm,
      statusEffects: fail2!.nextStatusEffects,
      rollTotal: 12,
    });
    assert.equal(fail3?.nextHp.max, 1);
    assert.equal(fail3?.nextHp.current, 0);
    assert.equal(fail3?.nextSurvival.conditions?.appliedHpMaxPenalty, 25);

    // Refilling thirst to 6/6 recovers exact original HP Max (1 + 25 = 26) and clears Post-it!
    const refilled = setSurvivalBarValue(fail3!.nextSurvival, "thirst", 6);
    const recovered = reconcileSurvivalRecovery({
      survival: refilled,
      hp: fail3!.nextHp,
      sm: fail3!.nextSm,
      statusEffects: fail3!.nextStatusEffects,
    });
    assert.deepEqual(recovered.recoveredKinds, ["thirst"]);
    assert.equal(recovered.hp.max, 26);
    assert.equal(recovered.survival.conditions?.thirstStage, 0);
    assert.equal(recovered.survival.conditions?.appliedHpMaxPenalty, 0);
    assert.equal(
      recovered.statusEffects.some((e) => e.id === SURVIVAL_THIRST_STATUS_ID),
      false,
    );

    // Verify Fome 2 & Fome 3 SM penalties (-10 SM max & -15/-20 SM current)
    let hungerBars = setSurvivalBarValue(createDefaultSurvivalBarsState(), "hunger", 2);
    hungerBars = {
      ...hungerBars,
      conditions: {
        hungerStage: 1,
        thirstStage: 0,
        appliedHpMaxPenalty: 0,
        appliedSmMaxPenalty: 10,
      },
      pendingCheck: null,
    };
    hungerBars.pendingCheck = determineDailySurvivalTestRequirement(hungerBars, 3, 400);
    assert.equal(hungerBars.pendingCheck?.targetStage, 2);
    assert.equal(hungerBars.pendingCheck?.difficulty, 13);

    const hungerFail2 = resolveDailySurvivalCheckRoll({
      survival: hungerBars,
      hp: { current: 26, max: 26 },
      sm: { current: 24, max: 24 },
      statusEffects: [],
      rollTotal: 11,
    });
    assert.equal(hungerFail2?.nextSm.max, 14);
    assert.equal(hungerFail2?.nextSm.current, 0); // min(24,14)-15 = 0
    assert.ok(hungerFail2?.nextStatusEffects.some((e) => e.id === SURVIVAL_HUNGER_STATUS_ID));
  });

  it("handles rewinds (-1h, -7h) and day resets without draining bars or keeping future pending checks", () => {
    let t = getDayCycleTotalMinutes({ day: 3, minuteOfDay: 14 * 60 });
    let bars = setSurvivalBarValue(createDefaultSurvivalBarsState(), "thirst", 3);
    bars = applyDayCycleElapsedToSurvivalBars(bars, t).next;

    t += 60;
    bars = applyDayCycleElapsedToSurvivalBars(bars, t).next;
    assert.equal(bars.tracking?.hungerElapsedMinutes, 60);

    t -= 60;
    const rewind1 = applyDayCycleElapsedToSurvivalBars(bars, t);
    assert.equal(rewind1.hungerLost, 0);
    assert.equal(rewind1.thirstLost, 0);
    assert.equal(rewind1.next.tracking?.hungerElapsedMinutes, 0);

    // Trigger Day 4 06:00 pending check, then reset to Day 1 08:00 -> clears future pending check
    const day4 = getDayCycleTotalMinutes({ day: 4, minuteOfDay: 8 * 60 });
    const day4Res = applyDayCycleElapsedToSurvivalBars(rewind1.next, day4, 500);
    assert.ok(day4Res.next.pendingCheck);
    assert.equal(day4Res.next.pendingCheck?.day, 4);

    const day1 = getDayCycleTotalMinutes({ day: 1, minuteOfDay: 8 * 60 });
    const resetRes = applyDayCycleElapsedToSurvivalBars(day4Res.next, day1);
    assert.equal(resetRes.hungerLost, 0);
    assert.equal(resetRes.thirstLost, 0);
    assert.equal(resetRes.next.pendingCheck, null);
    assert.equal(resetRes.next.tracking?.lastCheckedDay, 1);
  });

  it("automatically applies the opposite bar's effect when choosing a resistance test on tie", () => {
    // Tied at 3/6 vs 3/6
    let tiedBars = setSurvivalBarValue(createDefaultSurvivalBarsState(), "hunger", 3);
    tiedBars = setSurvivalBarValue(tiedBars, "thirst", 3);
    const pending = determineDailySurvivalTestRequirement(tiedBars, 2, 1000);
    assert.ok(pending);
    assert.equal(pending?.tied, true);
    tiedBars = { ...tiedBars, pendingCheck: pending };

    // Preview confirms choosing Sede (VIT) auto-applies Fome I
    const previewHunger = getAutomaticOtherSurvivalEffect(pending, tiedBars.conditions);
    assert.equal(previewHunger?.kind, "hunger");
    assert.equal(previewHunger?.targetStage, 1);

    // 1) Choose Sede (VIT) and PASS (10 >= 8): Sede resisted, Fome I automatically applied!
    const passThirst = resolveDailySurvivalCheckRoll({
      survival: tiedBars,
      hp: { current: 26, max: 26 },
      sm: { current: 34, max: 34 },
      statusEffects: [],
      rollTotal: 10,
      chosenKind: "thirst",
    });
    assert.ok(passThirst);
    assert.equal(passThirst?.success, true);
    assert.equal(passThirst?.nextHp.max, 26);
    assert.equal(passThirst?.nextSurvival.conditions?.thirstStage, 0);
    assert.equal(passThirst?.nextSurvival.conditions?.hungerStage, 1);
    assert.equal(passThirst?.nextSurvival.conditions?.appliedSmMaxPenalty, 10);
    assert.equal(passThirst?.nextSm.max, 24);
    assert.equal(passThirst?.nextSm.current, 24);
    assert.equal(passThirst?.autoAppliedOther?.kind, "hunger");
    assert.equal(passThirst?.autoAppliedOther?.targetStage, 1);
    assert.equal(
      passThirst?.nextStatusEffects.some((e) => e.id === SURVIVAL_HUNGER_STATUS_ID),
      true,
    );
    assert.equal(
      passThirst?.nextStatusEffects.some((e) => e.id === SURVIVAL_THIRST_STATUS_ID),
      false,
    );

    // 2) Choose Fome (SAN) and FAIL (7 < 10): BOTH Fome I AND automatic Sede I applied!
    const failHunger = resolveDailySurvivalCheckRoll({
      survival: tiedBars,
      hp: { current: 26, max: 26 },
      sm: { current: 34, max: 34 },
      statusEffects: [],
      rollTotal: 7,
      chosenKind: "hunger",
    });
    assert.ok(failHunger);
    assert.equal(failHunger?.success, false);
    assert.equal(failHunger?.nextSm.max, 24);
    assert.equal(failHunger?.nextHp.max, 16);
    assert.equal(failHunger?.nextSurvival.conditions?.hungerStage, 1);
    assert.equal(failHunger?.nextSurvival.conditions?.thirstStage, 1);
    assert.equal(failHunger?.autoAppliedOther?.kind, "thirst");
    assert.equal(failHunger?.autoAppliedOther?.targetStage, 1);
    assert.equal(
      failHunger?.nextStatusEffects.some((e) => e.id === SURVIVAL_HUNGER_STATUS_ID),
      true,
    );
    assert.equal(
      failHunger?.nextStatusEffects.some((e) => e.id === SURVIVAL_THIRST_STATUS_ID),
      true,
    );

    // 3) Next day tied again with hungerStage=1 -> choosing Sede (VIT) & PASSING auto-applies Fome 2 (-10 SM max & -15 SM)
    const day3Pending = determineDailySurvivalTestRequirement(
      passThirst!.nextSurvival,
      3,
      2000,
    );
    const day3State = { ...passThirst!.nextSurvival, pendingCheck: day3Pending };
    const day3Pass = resolveDailySurvivalCheckRoll({
      survival: day3State,
      hp: passThirst!.nextHp,
      sm: passThirst!.nextSm,
      statusEffects: passThirst!.nextStatusEffects,
      rollTotal: 9,
      chosenKind: "thirst",
    });
    assert.equal(day3Pass?.success, true);
    assert.equal(day3Pass?.nextSurvival.conditions?.thirstStage, 0);
    assert.equal(day3Pass?.nextSurvival.conditions?.hungerStage, 2);
    assert.equal(day3Pass?.nextSurvival.conditions?.appliedSmMaxPenalty, 20);
    assert.equal(day3Pass?.nextSm.max, 14);
    assert.equal(day3Pass?.nextSm.current, 0); // min(24,14) - 15 -> 0

    // Refilling hunger to 6/6 recovers the full 20 SM max automatically
    const recovered = reconcileSurvivalRecovery({
      survival: setSurvivalBarValue(day3Pass!.nextSurvival, "hunger", 6),
      hp: day3Pass!.nextHp,
      sm: day3Pass!.nextSm,
      statusEffects: day3Pass!.nextStatusEffects,
    });
    assert.deepEqual(recovered.recoveredKinds, ["hunger"]);
    assert.equal(recovered.sm.max, 34);
    assert.equal(recovered.survival.conditions?.hungerStage, 0);

    // 4) Non-tied check (thirst=2/6, hunger=4/6) does NOT auto-apply hunger
    let nonTied = setSurvivalBarValue(createDefaultSurvivalBarsState(), "thirst", 2);
    nonTied = setSurvivalBarValue(nonTied, "hunger", 4);
    nonTied = {
      ...nonTied,
      pendingCheck: determineDailySurvivalTestRequirement(nonTied, 2, 3000),
    };
    assert.equal(nonTied.pendingCheck?.tied, false);
    const nonTiedRes = resolveDailySurvivalCheckRoll({
      survival: nonTied,
      hp: { current: 26, max: 26 },
      sm: { current: 34, max: 34 },
      statusEffects: [],
      rollTotal: 10,
    });
    assert.equal(nonTiedRes?.autoAppliedOther, null);
    assert.equal(nonTiedRes?.nextSurvival.conditions?.hungerStage, 0);
    assert.equal(nonTiedRes?.nextSm.max, 34);
  });
});
