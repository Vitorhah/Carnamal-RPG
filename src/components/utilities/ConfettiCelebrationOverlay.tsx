import React, { useEffect, useRef } from "react";
import { PartyPopper } from "lucide-react";
import type { ConfettiBurstPayload } from "../../types/sessionUtilities";
import {
  CONFETTI_MAX_DURATION_MS,
  createConfettiParticles,
  playConfettiPopSound,
  stepConfettiParticles,
  type ConfettiParticle,
} from "../../utils/confettiEffect";

export interface ConfettiCelebrationOverlayProps {
  burst: ConfettiBurstPayload | null;
  reducedMotion?: boolean;
  ostAudioAccepted: boolean;
  isMestre?: boolean;
  onComplete: (burstId: string) => void;
}

function drawParticle(ctx: CanvasRenderingContext2D, p: ConfettiParticle): void {
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, p.opacity));
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);

  // Simula rotação 3D de papel girando no ar
  const tiltScaleY = Math.max(0.22, Math.abs(Math.cos(p.tilt)));
  ctx.scale(1, tiltScaleY);
  ctx.fillStyle = p.color;

  if (p.shape === "diamond") {
    const hw = p.width * 0.55;
    const hh = p.height * 0.55;
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(hw, 0);
    ctx.lineTo(0, hh);
    ctx.lineTo(-hw, 0);
    ctx.closePath();
    ctx.fill();
  } else if (p.shape === "ribbon") {
    const hw = p.width * 0.5;
    const hh = p.height * 0.5;
    ctx.beginPath();
    ctx.moveTo(-hw, -hh);
    ctx.quadraticCurveTo(hw * 1.4, 0, -hw * 0.6, hh);
    ctx.lineTo(hw * 0.8, hh);
    ctx.quadraticCurveTo(hw * 2.2, 0, hw, -hh);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(-p.width * 0.5, -p.height * 0.5, p.width, p.height);
  }

  ctx.restore();
}

export const ConfettiCelebrationOverlay: React.FC<
  ConfettiCelebrationOverlayProps
> = ({
  burst,
  reducedMotion = false,
  ostAudioAccepted,
  isMestre = false,
  onComplete,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playedBurstIdRef = useRef<string | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    if (!burst) return;

    const currentBurstId = burst.id;

    // Toca o som uma única vez por evento de confete
    if (playedBurstIdRef.current !== currentBurstId) {
      playedBurstIdRef.current = currentBurstId;
      playConfettiPopSound({
        ostAudioAccepted,
        forcePlay: isMestre,
      });
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let viewportW = Math.max(320, window.innerWidth || 320);
    let viewportH = Math.max(320, window.innerHeight || 320);

    const resizeCanvas = () => {
      viewportW = Math.max(320, window.innerWidth || 320);
      viewportH = Math.max(320, window.innerHeight || 320);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(viewportW * dpr);
      canvas.height = Math.floor(viewportH * dpr);
      canvas.style.width = `${viewportW}px`;
      canvas.style.height = `${viewportH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const systemPrefersReduced =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const particles = createConfettiParticles(viewportW, viewportH, {
      reducedMotion: reducedMotion || systemPrefersReduced,
    });

    let rafId = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      ctx.clearRect(0, 0, viewportW, viewportH);
      onCompleteRef.current(currentBurstId);
    };

    const tick = (nowTs: number) => {
      if (finished) return;
      const dtSec = (nowTs - lastTs) / 1000;
      lastTs = nowTs;

      ctx.clearRect(0, 0, viewportW, viewportH);
      const remaining = stepConfettiParticles(particles, dtSec, viewportH);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.opacity > 0.01) {
          drawParticle(ctx, p);
        }
      }

      if (remaining === 0 || nowTs - startTs >= CONFETTI_MAX_DURATION_MS) {
        finish();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    const safetyTimer = window.setTimeout(finish, CONFETTI_MAX_DURATION_MS + 250);

    return () => {
      finished = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
      window.removeEventListener("resize", resizeCanvas);
      ctx.clearRect(0, 0, viewportW, viewportH);
    };
  }, [burst, reducedMotion, ostAudioAccepted, isMestre]);

  if (!burst) return null;

  return (
    <div
      data-testid="confetti-celebration-overlay"
      aria-live="polite"
      className="fixed inset-0 z-[9990] pointer-events-none select-none overflow-hidden"
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="block w-full h-full"
      />

      {burst.creatureName && (
        <div
          data-testid="confetti-creature-banner"
          className="fixed top-6 sm:top-8 left-1/2 -translate-x-1/2 px-4 w-full max-w-md flex justify-center"
          style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
        >
          <div className="bg-[#0b0b10]/95 border border-[#c9972c]/70 shadow-[0_14px_40px_rgba(0,0,0,0.85)] px-4 py-3 flex items-center gap-3 font-mono max-w-full">
            <div className="w-8 h-8 bg-[#1e1408] border border-[#c9972c]/60 flex items-center justify-center text-[#f4c430] shrink-0">
              <PartyPopper size={16} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-[0.2em] text-[#f4c430] font-bold">
                Ameaça Eliminada
              </div>
              <div className="text-sm font-bold text-white uppercase tracking-wider truncate">
                {burst.creatureName}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
