import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  CONFETTI_CREATURE_NAME_MAX_LENGTH,
  CONFETTI_STALE_MS,
  createConfettiBurstPayload,
  createConfettiParticles,
  normalizeConfettiBurstPayload,
  sanitizeConfettiCreatureName,
  shouldPlayConfettiSound,
  stepConfettiParticles,
} from "./confettiEffect";

describe("confettiEffect payload helpers", () => {
  it("sanitizes creature name trimming whitespace, control chars, and max length", () => {
    const dirty = "  \n\t Criatura\u0007   Sombria  " + "X".repeat(120);
    const cleaned = sanitizeConfettiCreatureName(dirty);
    assert.equal(cleaned.startsWith("Criatura Sombria "), true);
    assert.equal(cleaned.length, CONFETTI_CREATURE_NAME_MAX_LENGTH);
    assert.equal(sanitizeConfettiCreatureName(null), "");
  });

  it("creates and normalizes valid confetti payloads within the same room", () => {
    const now = 1_700_000_000_000;
    const payload = createConfettiBurstPayload({
      roomId: "mesa_alpha",
      triggeredBy: "master_1",
      creatureName: "O Devorador",
      now,
    });

    assert.equal(payload.roomId, "mesa_alpha");
    assert.equal(payload.creatureName, "O Devorador");
    assert.equal(payload.triggeredAt, now);

    const normalized = normalizeConfettiBurstPayload(payload, "mesa_alpha", now + 2_000);
    assert.ok(normalized);
    assert.equal(normalized?.id, payload.id);
    assert.equal(normalized?.creatureName, "O Devorador");
  });

  it("rejects payloads from other rooms or stale timestamps", () => {
    const now = 1_700_000_000_000;
    const payload = createConfettiBurstPayload({
      roomId: "mesa_alpha",
      triggeredBy: "master_1",
      creatureName: "Chefe",
      now,
    });

    assert.equal(
      normalizeConfettiBurstPayload(payload, "mesa_beta", now + 500),
      null,
    );
    assert.equal(
      normalizeConfettiBurstPayload(payload, "mesa_alpha", now + CONFETTI_STALE_MS + 1),
      null,
    );
  });
});

describe("confettiEffect particle physics", () => {
  it("spawns normal and reduced-motion confetti particles and settles cleanly", () => {
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const fullParticles = createConfettiParticles(1280, 720, {
      reducedMotion: false,
      rng,
    });
    const reducedParticles = createConfettiParticles(1280, 720, {
      reducedMotion: true,
      rng,
    });

    assert.ok(fullParticles.length > 100);
    assert.ok(reducedParticles.length > 20 && reducedParticles.length < fullParticles.length);

    let active = fullParticles.length;
    for (let step = 0; step < 260; step++) {
      active = stepConfettiParticles(fullParticles, 0.03, 720);
    }
    assert.equal(active, 0);
  });
});

describe("confettiEffect sound gating", () => {
  it("gates playback by Web Audio availability, volume, and user gesture/acceptance", () => {
    assert.equal(
      shouldPlayConfettiSound({
        hasWebAudio: true,
        volume: 0.8,
        ostAudioAccepted: true,
      }),
      true,
    );
    assert.equal(
      shouldPlayConfettiSound({
        hasWebAudio: true,
        volume: 0.8,
        ostAudioAccepted: false,
        forcePlay: true,
      }),
      true,
    );
    assert.equal(
      shouldPlayConfettiSound({
        hasWebAudio: true,
        volume: 0,
        forcePlay: true,
      }),
      false,
    );
    assert.equal(
      shouldPlayConfettiSound({
        hasWebAudio: false,
        volume: 1,
        forcePlay: true,
      }),
      false,
    );
  });
});
