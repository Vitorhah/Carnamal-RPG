import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { CLINICAL_EASE } from "./MotionPrimitives";
import maskBloodBackdropUrl from "../assets/images/mask_blood_backdrop_1797391664696.jpg";

export interface MaskActiveBackgroundProps {
  active: boolean;
  maskId?: string | null;
}

/**
 * Fundo especial de terror psicológico (Carnamal) exibido enquanto uma Máscara está ativa.
 *
 * Hierarquia de camadas (z-[1], acima do fundo padrão e abaixo dos botões/ficha em z-10):
 * 1. Textura fotográfica real de papel deteriorado e sangue orgânico.
 * 2. Vinheta sombria central preservando o contraste e legibilidade da ficha.
 * 3. Efeito CRT sutil estilo Balatro em baixa opacidade (scanlines, grade de fósforo RGB e varredura suave).
 */
export const MaskActiveBackground: React.FC<MaskActiveBackgroundProps> = React.memo(
  function MaskActiveBackground({ active, maskId }) {
    return (
      <AnimatePresence>
        {active && (
          <motion.div
            key={`mask-active-bg-${maskId || "on"}`}
            data-testid="mask-active-background"
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: CLINICAL_EASE }}
            className="fixed inset-0 z-[1] pointer-events-none overflow-hidden select-none bg-[#070305]"
            style={{
              contain: "strict",
              willChange: "opacity",
            }}
          >
            {/* Camada 1: Textura fotográfica de papel deteriorado com sangue real nas bordas */}
            <img
              src={maskBloodBackdropUrl}
              alt=""
              decoding="async"
              loading="eager"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover object-center"
              style={{
                opacity: 0.78,
                transform: "translateZ(0)",
              }}
            />

            {/* Camada 2: Vinheta sombria central preservando contraste e legibilidade total da ficha */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  "radial-gradient(ellipse 68% 62% at 50% 48%, rgba(6, 4, 6, 0.72) 0%, rgba(10, 4, 6, 0.46) 62%, rgba(4, 1, 3, 0.78) 100%)",
              }}
            />

            {/* Camada 3: Efeito CRT estilo Balatro em baixa opacidade (na frente do fundo, abaixo dos botões) */}
            <div
              data-testid="mask-hexatombe-static-layer"
              className="mask-crt-phosphor-layer absolute inset-0 pointer-events-none"
            />
            <div className="mask-scanlines-layer absolute inset-0 pointer-events-none" />
            <div className="mask-crt-roll-bar absolute inset-x-0 pointer-events-none" />
          </motion.div>
        )}
      </AnimatePresence>
    );
  },
);
