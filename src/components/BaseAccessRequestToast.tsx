import React, { useState } from "react";
import { Check, Home, Loader2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type {
  BaseAccessActionResult,
  BaseAccessRequest,
} from "../types/baseAccess";
import { IN_BASE_TAG } from "../utils/baseAccess";
import { SNAPPY_SPRING } from "./MotionPrimitives";

export interface BaseAccessRequestToastProps {
  requests: BaseAccessRequest[];
  resolvingPlayerId: string | null;
  onApprove: (playerId: string) => Promise<BaseAccessActionResult>;
  onDeny: (playerId: string) => Promise<BaseAccessActionResult>;
}

/**
 * Notificação flutuante não-bloqueante exibida ao Mestre quando jogadores solicitam
 * acesso à Base. Fica ancorada no canto inferior direito (`pointer-events-none` no wrapper)
 * para não atrapalhar nenhuma outra ação do painel do Mestre.
 */
export const BaseAccessRequestToast: React.FC<BaseAccessRequestToastProps> = ({
  requests,
  resolvingPlayerId,
  onApprove,
  onDeny,
}) => {
  const [actionError, setActionError] = useState<string | null>(null);

  if (requests.length === 0) return null;

  const handleApprove = async (playerId: string) => {
    setActionError(null);
    const res = await onApprove(playerId);
    if (!res.ok) {
      setActionError(res.error || "Não foi possível liberar o acesso à Base.");
    }
  };

  const handleDeny = async (playerId: string) => {
    setActionError(null);
    const res = await onDeny(playerId);
    if (!res.ok) {
      setActionError(res.error || "Não foi possível recusar o pedido.");
    }
  };

  return (
    <div
      data-testid="master-base-requests-container"
      aria-live="polite"
      style={{
        bottom: "max(0.85rem, env(safe-area-inset-bottom, 0.85rem))",
      }}
      className="fixed right-3 sm:right-5 z-[185] w-[calc(100vw-1.5rem)] max-w-sm pointer-events-none flex flex-col gap-2 max-h-[60vh] overflow-y-auto font-mono"
    >
      <AnimatePresence initial={false}>
        {requests.map((req) => {
          const isBusy = resolvingPlayerId === req.playerId;

          return (
            <motion.div
              key={req.id}
              data-testid={`master-base-request-${req.playerId}`}
              role="status"
              initial={{ opacity: 0, x: 24, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, y: 6, scale: 0.96 }}
              transition={SNAPPY_SPRING}
              className="pointer-events-auto relative bg-[#0b0b10]/[0.97] border border-[#2c2c38] border-t-2 border-t-[var(--op-red-bright)] shadow-[0_14px_32px_rgba(0,0,0,0.92)] p-3.5"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 flex items-center justify-center border shrink-0 bg-[#220a0e] border-[var(--op-red)]/55 text-[var(--op-red-bright)]">
                  <Home size={16} />
                </div>

                <div className="min-w-0 flex-1 pr-6">
                  <div className="text-[10px] uppercase tracking-[0.16em] font-bold text-[#ff8085] truncate">
                    Solicitação · Base
                  </div>
                  <div className="text-xs font-bold text-white mt-0.5 leading-snug truncate">
                    {req.playerName} pediu acesso à Base
                  </div>
                  <div className="text-[11px] text-[#9b9cad] mt-1 leading-snug">
                    Ao liberar, a aba Base abre e o jogador recebe a tag{" "}
                    <span className="text-[#ffd5d7] font-semibold">
                      &ldquo;{IN_BASE_TAG}&rdquo;
                    </span>
                    .
                  </div>

                  {actionError && (
                    <div className="mt-2 text-[11px] text-red-300 bg-red-950/40 border border-red-800/60 px-2 py-1">
                      {actionError}
                    </div>
                  )}

                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      data-testid={`master-base-approve-${req.playerId}`}
                      disabled={isBusy}
                      onClick={() => handleApprove(req.playerId)}
                      className="min-h-[38px] px-3 py-1 bg-gradient-to-r from-[#b52a30] to-[#7a1015] hover:brightness-110 active:scale-95 disabled:opacity-50 text-white text-[11px] font-bold uppercase tracking-wider border border-[#ff8085]/40 inline-flex items-center gap-1.5 cursor-pointer touch-manipulation transition-all"
                    >
                      {isBusy ? (
                        <Loader2 size={13} className="animate-spin shrink-0" />
                      ) : (
                        <Check size={13} className="shrink-0" />
                      )}
                      <span>Liberar Base</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`master-base-deny-${req.playerId}`}
                      disabled={isBusy}
                      onClick={() => handleDeny(req.playerId)}
                      className="min-h-[38px] px-2.5 py-1 bg-[#14141c] hover:bg-[#1e1e28] active:scale-95 disabled:opacity-50 text-[#9ca3af] hover:text-white text-[10px] font-bold uppercase tracking-wider border border-[#242430] cursor-pointer touch-manipulation transition-all"
                    >
                      Recusar
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleDeny(req.playerId)}
                  aria-label={`Recusar solicitação de ${req.playerName}`}
                  className="absolute top-2 right-2 w-8 h-8 flex items-center justify-center text-[#787989] hover:text-white hover:bg-white/5 disabled:opacity-40 cursor-pointer transition-colors"
                >
                  <X size={14} />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
