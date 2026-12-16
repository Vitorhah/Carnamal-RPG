import React from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { DataPushFadePhase } from "../services/useMasterDataPushSync";
import {
  MODE_FADE_IN_DURATION_SEC,
  MODE_FADE_OUT_DURATION_SEC,
  MODE_FADE_PEAK_OPACITY,
} from "../utils/modeTransition";

interface PlayerDataPushFadeOverlayProps {
  phase: DataPushFadePhase;
}

const FADE_IN_EASE = [0.4, 0, 0.2, 1] as const;
const FADE_OUT_EASE = [0.22, 1, 0.36, 1] as const;

export const PlayerDataPushFadeOverlay: React.FC<
  PlayerDataPushFadeOverlayProps
> = ({ phase }) => {
  const overlay = (
    <AnimatePresence>
      {phase !== "idle" && (
        <motion.div
          key="player-data-push-fade"
          data-testid="player-data-push-fade"
          data-phase={phase}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: phase === "in" ? MODE_FADE_PEAK_OPACITY : 0 }}
          exit={{ opacity: 0 }}
          transition={{
            duration:
              phase === "in"
                ? MODE_FADE_IN_DURATION_SEC
                : MODE_FADE_OUT_DURATION_SEC,
            ease: phase === "in" ? FADE_IN_EASE : FADE_OUT_EASE,
          }}
          className="fixed inset-0 z-[9995] bg-[#000000] pointer-events-none"
          style={{ willChange: "opacity" }}
        />
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") return overlay;
  return createPortal(overlay, document.body);
};
