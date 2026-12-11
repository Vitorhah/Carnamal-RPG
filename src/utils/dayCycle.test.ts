import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DAY_CYCLE_QUICK_ADVANCE_HOURS,
  DAY_CYCLE_QUICK_REWIND_HOURS,
  RS_CHRISTMAS_SUNRISE_MINUTES,
  RS_CHRISTMAS_SUNSET_MINUTES,
  advanceDayCycleHours,
  createDefaultDayCycleState,
  formatBrasiliaTime,
  formatDurationPt,
  getCurrentBrasiliaMinuteOfDay,
  getDayCycleRecordId,
  getNextPeriodTransition,
  normalizeDayCycleState,
  resetDayCycleState,
  resolveDayPeriod,
  setDayCycleDay,
  setDayCycleTime,
} from "./dayCycle";
import { isSystemRecordId } from "./handoutsLogic";

describe("dayCycle RS Christmas / Brasília rules", () => {
  it("evaluates day vs night accurately at RS Christmas sunrise (05:20) and sunset (19:30)", () => {
    assert.equal(formatBrasiliaTime(RS_CHRISTMAS_SUNRISE_MINUTES), "05:20");
    assert.equal(formatBrasiliaTime(RS_CHRISTMAS_SUNSET_MINUTES), "19:30");

    assert.equal(resolveDayPeriod(0), "night"); // 00:00
    assert.equal(resolveDayPeriod(5 * 60 + 19), "night"); // 05:19
    assert.equal(resolveDayPeriod(5 * 60 + 20), "day"); // 05:20 Amanhecer
    assert.equal(resolveDayPeriod(12 * 60), "day"); // 12:00
    assert.equal(resolveDayPeriod(19 * 60 + 29), "day"); // 19:29
    assert.equal(resolveDayPeriod(19 * 60 + 30), "night"); // 19:30 Anoitecer
    assert.equal(resolveDayPeriod(23 * 60 + 59), "night"); // 23:59
  });

  it("extracts Brasília time (UTC-3) cleanly from a UTC Date", () => {
    // 2026-12-25T22:30:00Z = 19:30 BRT (anoitecer no Natal do RS)
    const sunsetUtc = new Date("2026-12-25T22:30:00.000Z");
    const brtMin = getCurrentBrasiliaMinuteOfDay(sunsetUtc);
    assert.equal(brtMin, 19 * 60 + 30);
    assert.equal(resolveDayPeriod(brtMin), "night");

    // 2026-12-25T08:20:00Z = 05:20 BRT (amanhecer no Natal do RS)
    const sunriseUtc = new Date("2026-12-25T08:20:00.000Z");
    const brtSunrise = getCurrentBrasiliaMinuteOfDay(sunriseUtc);
    assert.equal(brtSunrise, 5 * 60 + 20);
    assert.equal(resolveDayPeriod(brtSunrise), "day");
  });

  it("advances hours (+1, +2, +5, +7, +12, +24) and rolls over days across midnight", () => {
    assert.deepEqual([...DAY_CYCLE_QUICK_ADVANCE_HOURS], [1, 2, 5, 7, 12, 24]);

    const start = createDefaultDayCycleState("mesa_1", 1000, new Date("2026-12-24T21:00:00.000Z"));
    // 21:00 UTC = 18:00 BRT (Dia 1)
    assert.equal(start.day, 1);
    assert.equal(formatBrasiliaTime(start.minuteOfDay), "18:00");
    assert.equal(resolveDayPeriod(start.minuteOfDay), "day");

    const plus2 = advanceDayCycleHours(start, 2, 2000);
    assert.equal(plus2.day, 1);
    assert.equal(formatBrasiliaTime(plus2.minuteOfDay), "20:00");
    assert.equal(resolveDayPeriod(plus2.minuteOfDay), "night");

    const plus7 = advanceDayCycleHours(plus2, 7, 3000);
    assert.equal(plus7.day, 2);
    assert.equal(formatBrasiliaTime(plus7.minuteOfDay), "03:00");
    assert.equal(resolveDayPeriod(plus7.minuteOfDay), "night");

    const plus5 = advanceDayCycleHours(plus7, 5, 4000);
    assert.equal(plus5.day, 2);
    assert.equal(formatBrasiliaTime(plus5.minuteOfDay), "08:00");
    assert.equal(resolveDayPeriod(plus5.minuteOfDay), "day");

    const plus24 = advanceDayCycleHours(plus5, 24, 5000);
    assert.equal(plus24.day, 3);
    assert.equal(formatBrasiliaTime(plus24.minuteOfDay), "08:00");
  });

  it("rewinds hours (-1, -7), rolls back days across midnight, and clamps at Dia 1 00:00", () => {
    assert.deepEqual([...DAY_CYCLE_QUICK_REWIND_HOURS], [-7, -1]);

    // Dia 2, 03:00 BRT -> -1h = Dia 2, 02:00 BRT -> -7h = Dia 1, 19:00 BRT (Dia!)
    const day2Night = setDayCycleDay(
      setDayCycleTime(createDefaultDayCycleState("mesa_1", 1000), 3, 0, 1000),
      2,
      1000,
    );
    const minus1 = advanceDayCycleHours(day2Night, -1, 2000);
    assert.equal(minus1.day, 2);
    assert.equal(formatBrasiliaTime(minus1.minuteOfDay), "02:00");
    assert.equal(resolveDayPeriod(minus1.minuteOfDay), "night");

    const minus7 = advanceDayCycleHours(minus1, -7, 3000);
    assert.equal(minus7.day, 1);
    assert.equal(formatBrasiliaTime(minus7.minuteOfDay), "19:00");
    assert.equal(resolveDayPeriod(minus7.minuteOfDay), "day");

    // Rewinding past Dia 1 00:00 clamps cleanly to Dia 1 00:00 (never wraps forward)
    const day1Early = setDayCycleTime(createDefaultDayCycleState("mesa_1", 1000), 2, 0, 1000);
    const clamped = advanceDayCycleHours(day1Early, -7, 4000);
    assert.equal(clamped.day, 1);
    assert.equal(formatBrasiliaTime(clamped.minuteOfDay), "00:00");
    assert.equal(resolveDayPeriod(clamped.minuteOfDay), "night");
  });

  it("computes next dawn/dusk transitions and formats duration in Portuguese", () => {
    const tDay = getNextPeriodTransition(18 * 60); // 18:00 -> 19:30 (1h30)
    assert.equal(tDay.nextPeriod, "night");
    assert.equal(tDay.remainingMinutes, 90);
    assert.equal(formatDurationPt(tDay.remainingMinutes), "1h 30min");

    const tNightLate = getNextPeriodTransition(23 * 60 + 20); // 23:20 -> 05:20 (6h)
    assert.equal(tNightLate.nextPeriod, "day");
    assert.equal(tNightLate.remainingMinutes, 360);
    assert.equal(formatDurationPt(tNightLate.remainingMinutes), "6h");
  });

  it("resets days cleanly, supports manual time/day updates, and excludes system record ID from player list", () => {
    const initial = setDayCycleDay(
      setDayCycleTime(createDefaultDayCycleState("default", 100), 22, 15, 200),
      9,
      300,
    );
    assert.equal(initial.day, 9);
    assert.equal(formatBrasiliaTime(initial.minuteOfDay), "22:15");

    const reset = resetDayCycleState(
      "default",
      400,
      new Date("2026-12-25T15:00:00.000Z"), // 12:00 BRT
    );
    assert.equal(reset.day, 1);
    assert.equal(formatBrasiliaTime(reset.minuteOfDay), "12:00");

    const normalized = normalizeDayCycleState({ day: -5, minuteOfDay: 1500 }, "default");
    assert.equal(normalized.day, 1);
    assert.equal(normalized.minuteOfDay, 60);

    assert.equal(isSystemRecordId(getDayCycleRecordId("default")), true);
  });
});
