import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TEMPERATURE_CONFIG,
  calculateAmbientTemperature,
  formatTemperatureCelsius,
  normalizeTemperatureConfig,
  resolveThermalCondition,
  resolveThermalPhase,
  sampleDailyTemperatureCurve,
} from "./temperatureSystem";

describe("temperatureSystem (Sistema Dinâmico de Temperatura — Carnamal II)", () => {
  it("progresses smoothly across a full 24h cycle without abrupt jumps (including midnight rollover)", () => {
    const samples = sampleDailyTemperatureCurve(1, 30);
    assert.equal(samples.length, 48);

    // Every 30-minute step should change gradually (well under 2.5°C per 30 min)
    for (let i = 1; i < samples.length; i++) {
      const diff = Math.abs(samples[i].celsius - samples[i - 1].celsius);
      assert.ok(
        diff <= 2.2,
        `Expected gradual change between ${samples[i - 1].minuteOfDay} and ${samples[i].minuteOfDay}, got ${diff}°C`,
      );
    }

    // Midnight continuity: Day 1 23:59 -> Day 2 00:00 must have practically zero discontinuity
    const endOfDay1 = calculateAmbientTemperature({ day: 1, minuteOfDay: 23 * 60 + 59 });
    const startOfDay2 = calculateAmbientTemperature({ day: 2, minuteOfDay: 0 });
    assert.ok(
      Math.abs(startOfDay2.celsius - endOfDay1.celsius) < 0.2,
      `Midnight jump too large: ${endOfDay1.celsius} -> ${startOfDay2.celsius}`,
    );
  });

  it("models madrugada coldest, morning rising, afternoon warmest, and evening/night cooling", () => {
    const dawn = calculateAmbientTemperature({ day: 1, minuteOfDay: 4 * 60 + 30 });
    const morning = calculateAmbientTemperature({ day: 1, minuteOfDay: 9 * 60 });
    const afternoonPeak = calculateAmbientTemperature({ day: 1, minuteOfDay: 15 * 60 });
    const evening = calculateAmbientTemperature({ day: 1, minuteOfDay: 19 * 60 + 30 });
    const lateNight = calculateAmbientTemperature({ day: 1, minuteOfDay: 23 * 60 });

    assert.equal(dawn.phase, "dawn");
    assert.equal(morning.phase, "morning");
    assert.equal(afternoonPeak.phase, "afternoon");
    assert.equal(evening.phase, "evening");
    assert.equal(lateNight.phase, "night");

    // Dawn < Morning < Afternoon Peak > Evening > Late Night
    assert.ok(dawn.celsius < morning.celsius, "Morning must be warmer than dawn");
    assert.ok(
      morning.celsius < afternoonPeak.celsius,
      "Afternoon peak must be warmer than morning",
    );
    assert.ok(
      evening.celsius < afternoonPeak.celsius,
      "Evening must cool down from afternoon peak",
    );
    assert.ok(
      lateNight.celsius < evening.celsius,
      "Late night must be cooler than early evening",
    );

    // Trends align with warming morning and cooling evening
    assert.equal(morning.trend, "rising");
    assert.equal(evening.trend, "falling");
  });

  it("covers all three thermal conditions (cold, mild, warm) across a 24h cycle and formats cleanly", () => {
    const hourly = sampleDailyTemperatureCurve(1, 60);
    const seen = new Set(hourly.map((r) => r.condition));
    assert.equal(seen.has("cold"), true, "Expected cold condition during dawn/night");
    assert.equal(seen.has("mild"), true, "Expected mild condition during transitions");
    assert.equal(seen.has("warm"), true, "Expected warm condition during afternoon peak");

    assert.equal(formatTemperatureCelsius(22.4), "22°C");
    assert.equal(formatTemperatureCelsius(-0.2), "0°C");
    assert.equal(formatTemperatureCelsius(-3.6), "-4°C");
    assert.equal(resolveThermalCondition(15, DEFAULT_TEMPERATURE_CONFIG), "cold");
    assert.equal(resolveThermalCondition(20, DEFAULT_TEMPERATURE_CONFIG), "mild");
    assert.equal(resolveThermalCondition(27, DEFAULT_TEMPERATURE_CONFIG), "warm");
  });

  it("is 100% deterministic for the same in-game clock (stable when paused) and ignores device time", () => {
    const a = calculateAmbientTemperature({ day: 4, minuteOfDay: 13 * 60 + 45 });
    const b = calculateAmbientTemperature({ day: 4, minuteOfDay: 13 * 60 + 45 });
    assert.deepEqual(a, b);
    assert.equal(resolveThermalPhase(5 * 60 + 19), "dawn");
    assert.equal(resolveThermalPhase(5 * 60 + 20), "morning");
  });

  it("supports custom configurable temperature bounds, thresholds, and daily oscillations", () => {
    const winterConfig = normalizeTemperatureConfig({
      minTemperatureC: 2,
      maxTemperatureC: 12,
      dailyVariationAmplitudeC: 0,
      coldThresholdC: 10,
      warmThresholdC: 22,
    });

    const coldest = calculateAmbientTemperature(
      { day: 1, minuteOfDay: winterConfig.coldestMinuteOfDay },
      winterConfig,
    );
    const hottest = calculateAmbientTemperature(
      { day: 1, minuteOfDay: winterConfig.hottestMinuteOfDay },
      winterConfig,
    );

    assert.equal(coldest.celsius, 2);
    assert.equal(coldest.condition, "cold");
    assert.equal(hottest.celsius, 12);
    assert.equal(hottest.condition, "mild");
  });
});
