import type { ConfettiBurstPayload } from "../types/sessionUtilities";
import {
  getDiceAppVolume,
  getOrCreateSharedAudioContext,
  getSharedAudioContextConstructor,
  unlockDiceAudioContext,
} from "./diceSound";

export const CONFETTI_CREATURE_NAME_MAX_LENGTH = 80;
export const CONFETTI_STALE_MS = 30_000;
export const CONFETTI_FUTURE_SKEW_MS = 10_000;
export const CONFETTI_MAX_DURATION_MS = 5_500;

export const CONFETTI_PALETTE: readonly string[] = [
  "#e63946", // carmesim festivo
  "#f4c430", // ouro
  "#ff9f1c", // âmbar
  "#2ec4b6", // esmeralda/turquesa
  "#a855f7", // roxo arcano
  "#f8fafc", // marfim/prata
  "#ff4d6d", // rosa carmim
  "#38bdf8", // azul gelo
];

export type ConfettiParticleShape = "rect" | "ribbon" | "diamond";

export interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  tilt: number;
  tiltSpeed: number;
  shape: ConfettiParticleShape;
  opacity: number;
  age: number;
  maxAge: number;
  drag: number;
  gravity: number;
  wobblePhase: number;
  wobbleSpeed: number;
}

export function sanitizeConfettiCreatureName(raw?: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, CONFETTI_CREATURE_NAME_MAX_LENGTH);
}

export function createConfettiBurstId(now: number = Date.now()): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `confetti_${now}_${rand}`;
}

export function createConfettiBurstPayload(params: {
  roomId: string;
  triggeredBy: string;
  creatureName?: string;
  now?: number;
}): ConfettiBurstPayload {
  const triggeredAt =
    typeof params.now === "number" && Number.isFinite(params.now)
      ? Math.floor(params.now)
      : Date.now();
  return {
    id: createConfettiBurstId(triggeredAt),
    roomId: String(params.roomId || "default").trim() || "default",
    triggeredBy: String(params.triggeredBy || "").trim() || "master",
    creatureName: sanitizeConfettiCreatureName(params.creatureName),
    triggeredAt,
  };
}

export function normalizeConfettiBurstPayload(
  raw: unknown,
  expectedRoomId: string,
  now: number = Date.now(),
): ConfettiBurstPayload | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === "string" ? obj.id.trim().slice(0, 96) : "";
  const roomId = typeof obj.roomId === "string" ? obj.roomId.trim() : "";
  const triggeredBy =
    typeof obj.triggeredBy === "string" ? obj.triggeredBy.trim().slice(0, 96) : "";
  const triggeredAt = Number(obj.triggeredAt);

  if (!id || !roomId || roomId !== expectedRoomId) {
    return null;
  }

  if (!Number.isFinite(triggeredAt) || triggeredAt <= 0) {
    return null;
  }

  // Ignora eventos antigos ou com relógio muito fora de sincronia
  if (now - triggeredAt > CONFETTI_STALE_MS) {
    return null;
  }
  if (triggeredAt - now > CONFETTI_FUTURE_SKEW_MS) {
    return null;
  }

  return {
    id,
    roomId,
    triggeredBy: triggeredBy || "master",
    creatureName: sanitizeConfettiCreatureName(obj.creatureName),
    triggeredAt: Math.floor(triggeredAt),
  };
}

const SHAPES: readonly ConfettiParticleShape[] = ["rect", "ribbon", "diamond"];

function pickShape(rand: number): ConfettiParticleShape {
  if (rand < 0.56) return SHAPES[0];
  if (rand < 0.84) return SHAPES[1];
  return SHAPES[2];
}

export function createConfettiParticles(
  viewportWidth: number,
  viewportHeight: number,
  options?: {
    reducedMotion?: boolean;
    rng?: () => number;
  },
): ConfettiParticle[] {
  const width = Math.max(320, viewportWidth);
  const height = Math.max(320, viewportHeight);
  const reducedMotion = Boolean(options?.reducedMotion);
  const rng = options?.rng || Math.random;
  const particles: ConfettiParticle[] = [];

  if (reducedMotion) {
    const count = 42;
    for (let i = 0; i < count; i++) {
      const shape = pickShape(rng());
      const baseSize = 6 + rng() * 6;
      particles.push({
        x: width * (0.04 + rng() * 0.92),
        y: -12 - rng() * (height * 0.25),
        vx: (rng() - 0.5) * 45,
        vy: 110 + rng() * 95,
        width: shape === "ribbon" ? baseSize * 0.55 : baseSize,
        height: shape === "ribbon" ? baseSize * 2.1 : baseSize * (0.55 + rng() * 0.4),
        color: CONFETTI_PALETTE[Math.floor(rng() * CONFETTI_PALETTE.length)],
        rotation: rng() * Math.PI * 2,
        rotationSpeed: (rng() - 0.5) * 2.4,
        tilt: rng() * Math.PI * 2,
        tiltSpeed: 1.5 + rng() * 2.2,
        shape,
        opacity: 0.95,
        age: 0,
        maxAge: 2.1 + rng() * 0.7,
        drag: 0.992,
        gravity: 115,
        wobblePhase: rng() * Math.PI * 2,
        wobbleSpeed: 2 + rng() * 2,
      });
    }
    return particles;
  }

  const isCompact = width < 640;
  const cannonCountEach = isCompact ? 38 : 50;
  const showerCount = isCompact ? 34 : 48;

  // Canhões laterais inferiores (esquerda e direita)
  for (const side of [-1, 1] as const) {
    const originX = side === -1 ? width * 0.03 : width * 0.97;
    const originY = height * 0.9;
    const baseLaunchSpeed = Math.min(1180, Math.max(660, height * 1.05));

    for (let i = 0; i < cannonCountEach; i++) {
      const shape = pickShape(rng());
      const baseSize = 7 + rng() * 7;
      // Ângulo apontando para cima e para o centro da tela
      const spreadDeg = 22 + rng() * 48; // 22°..70° a partir da horizontal
      const rad = (spreadDeg * Math.PI) / 180;
      const speed = baseLaunchSpeed * (0.52 + rng() * 0.68);
      const vx = -side * Math.cos(rad) * speed * (0.75 + rng() * 0.45);
      const vy = -Math.sin(rad) * speed;

      particles.push({
        x: originX + (rng() - 0.5) * 24,
        y: originY + (rng() - 0.5) * 24,
        vx,
        vy,
        width: shape === "ribbon" ? baseSize * 0.5 : baseSize,
        height: shape === "ribbon" ? baseSize * 2.35 : baseSize * (0.5 + rng() * 0.5),
        color: CONFETTI_PALETTE[Math.floor(rng() * CONFETTI_PALETTE.length)],
        rotation: rng() * Math.PI * 2,
        rotationSpeed: (rng() - 0.5) * 11,
        tilt: rng() * Math.PI * 2,
        tiltSpeed: 5 + rng() * 8,
        shape,
        opacity: 1,
        age: 0,
        maxAge: 2.9 + rng() * 1.4,
        drag: 0.982 - rng() * 0.01,
        gravity: 690 + rng() * 240,
        wobblePhase: rng() * Math.PI * 2,
        wobbleSpeed: 4 + rng() * 5,
      });
    }
  }

  // Chuva superior complementar
  for (let i = 0; i < showerCount; i++) {
    const shape = pickShape(rng());
    const baseSize = 6 + rng() * 6;
    particles.push({
      x: width * (0.04 + rng() * 0.92),
      y: -16 - rng() * (height * 0.35),
      vx: (rng() - 0.5) * 130,
      vy: 140 + rng() * 220,
      width: shape === "ribbon" ? baseSize * 0.52 : baseSize,
      height: shape === "ribbon" ? baseSize * 2.2 : baseSize * (0.52 + rng() * 0.45),
      color: CONFETTI_PALETTE[Math.floor(rng() * CONFETTI_PALETTE.length)],
      rotation: rng() * Math.PI * 2,
      rotationSpeed: (rng() - 0.5) * 8,
      tilt: rng() * Math.PI * 2,
      tiltSpeed: 4 + rng() * 6,
      shape,
      opacity: 1,
      age: 0,
      maxAge: 3.1 + rng() * 1.5,
      drag: 0.989,
      gravity: 360 + rng() * 160,
      wobblePhase: rng() * Math.PI * 2,
      wobbleSpeed: 3.5 + rng() * 4,
    });
  }

  return particles;
}

/**
 * Avança a física das partículas in-place e retorna quantas ainda estão ativas.
 */
export function stepConfettiParticles(
  particles: ConfettiParticle[],
  dtSec: number,
  viewportHeight: number,
): number {
  const dt = Math.max(0.001, Math.min(0.05, dtSec));
  const frameDragScale = dt * 60;
  let activeCount = 0;

  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.opacity <= 0.01) continue;

    p.age += dt;
    if (p.age >= p.maxAge) {
      p.opacity = 0;
      continue;
    }

    const dragFactor = Math.pow(p.drag, frameDragScale);
    p.vx *= dragFactor;
    p.vy = p.vy * dragFactor + p.gravity * dt;

    p.wobblePhase += p.wobbleSpeed * dt;
    const flutterX = Math.sin(p.wobblePhase) * 28 * dt;

    p.x += p.vx * dt + flutterX;
    p.y += p.vy * dt;
    p.rotation += p.rotationSpeed * dt;
    p.tilt += p.tiltSpeed * dt;

    const lifeRatio = p.age / p.maxAge;
    if (lifeRatio > 0.72) {
      p.opacity = Math.max(0, 1 - (lifeRatio - 0.72) / 0.28);
    }

    if (p.y > viewportHeight + 60 && p.vy > 0) {
      p.opacity = 0;
      continue;
    }

    if (p.opacity > 0.01) {
      activeCount++;
    }
  }

  return activeCount;
}

export function shouldPlayConfettiSound(params: {
  hasWebAudio: boolean;
  volume: number;
  ostAudioAccepted?: boolean;
  forcePlay?: boolean;
}): boolean {
  if (!params.hasWebAudio) return false;
  if (!Number.isFinite(params.volume) || params.volume <= 0.001) return false;
  return Boolean(params.forcePlay || params.ostAudioAccepted);
}

let cachedConfettiNoiseBuffer: AudioBuffer | null = null;

function getConfettiNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (
    cachedConfettiNoiseBuffer &&
    cachedConfettiNoiseBuffer.sampleRate === ctx.sampleRate
  ) {
    return cachedConfettiNoiseBuffer;
  }
  const durationSec = 0.85;
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedConfettiNoiseBuffer = buffer;
  return buffer;
}

/**
 * Reproduz um som sintetizado de estouro de confetes (party popper + chuva de papel + acorde curto de vitória)
 * usando o AudioContext compartilhado e respeitando o volume local / mudo do jogador.
 */
export function playConfettiPopSound(options?: {
  ostAudioAccepted?: boolean;
  forcePlay?: boolean;
  volumeMultiplier?: number;
}): boolean {
  const effectiveVol = Math.max(
    0,
    Math.min(
      1,
      typeof options?.volumeMultiplier === "number" &&
        Number.isFinite(options.volumeMultiplier)
        ? options.volumeMultiplier
        : getDiceAppVolume(),
    ),
  );

  const hasWebAudio = Boolean(getSharedAudioContextConstructor());
  if (
    !shouldPlayConfettiSound({
      hasWebAudio,
      volume: effectiveVol,
      ostAudioAccepted: options?.ostAudioAccepted,
      forcePlay: options?.forcePlay,
    })
  ) {
    return false;
  }

  try {
    if (options?.forcePlay) {
      unlockDiceAudioContext();
    }

    const ctx = getOrCreateSharedAudioContext();
    if (!ctx) return false;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const noiseBuffer = getConfettiNoiseBuffer(ctx);

    // 1) Dois estouros de lança-confetes (canhão esquerdo e direito)
    const pops = [
      { offset: 0, gainScale: 1.0, pitchStart: 310, pitchEnd: 62, filterFreq: 1750 },
      { offset: 0.13, gainScale: 0.78, pitchStart: 270, pitchEnd: 56, filterFreq: 1450 },
    ];

    for (const pop of pops) {
      const start = now + pop.offset;

      // Corpo percussivo do estouro (POP!)
      const thumpOsc = ctx.createOscillator();
      thumpOsc.type = "triangle";
      thumpOsc.frequency.setValueAtTime(pop.pitchStart, start);
      thumpOsc.frequency.exponentialRampToValueAtTime(pop.pitchEnd, start + 0.075);

      const thumpGain = ctx.createGain();
      thumpGain.gain.setValueAtTime(0.0001, start);
      thumpGain.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, 0.28 * pop.gainScale * effectiveVol),
        start + 0.004,
      );
      thumpGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09);

      thumpOsc.connect(thumpGain);
      thumpGain.connect(ctx.destination);
      thumpOsc.start(start);
      thumpOsc.stop(start + 0.1);

      // Estalo pressurizado de ar + papel saindo do tubo
      const snapSource = ctx.createBufferSource();
      snapSource.buffer = noiseBuffer;

      const snapFilter = ctx.createBiquadFilter();
      snapFilter.type = "bandpass";
      snapFilter.frequency.setValueAtTime(pop.filterFreq, start);
      snapFilter.frequency.exponentialRampToValueAtTime(
        pop.filterFreq * 2.2,
        start + 0.08,
      );
      snapFilter.Q.setValueAtTime(1.4, start);

      const snapGain = ctx.createGain();
      snapGain.gain.setValueAtTime(0.0001, start);
      snapGain.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, 0.24 * pop.gainScale * effectiveVol),
        start + 0.003,
      );
      snapGain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      snapSource.connect(snapFilter);
      snapFilter.connect(snapGain);
      snapGain.connect(ctx.destination);
      snapSource.start(start, 0, 0.14);
    }

    // 2) Farfalhar / chuva leve dos confetes no ar
    const flutterStart = now + 0.06;
    const flutterSource = ctx.createBufferSource();
    flutterSource.buffer = noiseBuffer;

    const flutterFilter = ctx.createBiquadFilter();
    flutterFilter.type = "highpass";
    flutterFilter.frequency.setValueAtTime(2800, flutterStart);
    flutterFilter.frequency.exponentialRampToValueAtTime(5200, flutterStart + 0.65);

    const flutterGain = ctx.createGain();
    flutterGain.gain.setValueAtTime(0.0001, flutterStart);
    flutterGain.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, 0.085 * effectiveVol),
      flutterStart + 0.06,
    );
    flutterGain.gain.exponentialRampToValueAtTime(0.0001, flutterStart + 0.72);

    flutterSource.connect(flutterFilter);
    flutterFilter.connect(flutterGain);
    flutterGain.connect(ctx.destination);
    flutterSource.start(flutterStart, 0.05, 0.75);

    // 3) Pequeno arpejo brilhante de vitória (C5 -> E5 -> G5 -> C6)
    const chimeNotes = [
      { delay: 0.07, freq: 523.25, dur: 0.24, gain: 0.065 },
      { delay: 0.14, freq: 659.25, dur: 0.24, gain: 0.065 },
      { delay: 0.21, freq: 783.99, dur: 0.28, gain: 0.07 },
      { delay: 0.29, freq: 1046.5, dur: 0.42, gain: 0.08 },
    ];

    for (const note of chimeNotes) {
      const nStart = now + note.delay;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(note.freq, nStart);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, nStart);
      nGain.gain.exponentialRampToValueAtTime(
        Math.max(0.0002, note.gain * effectiveVol),
        nStart + 0.012,
      );
      nGain.gain.exponentialRampToValueAtTime(0.0001, nStart + note.dur);

      osc.connect(nGain);
      nGain.connect(ctx.destination);
      osc.start(nStart);
      osc.stop(nStart + note.dur + 0.02);
    }

    return true;
  } catch {
    return false;
  }
}
