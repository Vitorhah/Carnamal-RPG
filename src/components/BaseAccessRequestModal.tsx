import React, { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Home, Loader2, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type {
  BaseAccessActionResult,
  BaseAccessRequest,
} from "../types/baseAccess";
import {
  CLINICAL_EASE,
  MotionModalBackdrop,
  MotionSheetPanel,
} from "./MotionPrimitives";

export interface BaseAccessRequestModalProps {
  isOpen: boolean;
  playerName: string;
  currentRequest: BaseAccessRequest | null;
  isSubmitting: boolean;
  onRequestAccess: () => Promise<BaseAccessActionResult>;
  onClose: () => void;
}

/**
 * Pop-up de solicitação de acesso à aba Base, seguindo exatamente a identidade
 * e o estilo do pop-up de senha do Mestre (`PasswordAuthModal`).
 */
export const BaseAccessRequestModal: React.FC<BaseAccessRequestModalProps> = ({
  isOpen,
  playerName,
  currentRequest,
  isSubmitting,
  onRequestAccess,
  onClose,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
    }
  }, [isOpen]);

  const isPending = currentRequest?.status === "pending";
  const wasDenied = currentRequest?.status === "denied";

  const handleRequest = async () => {
    if (isSubmitting || isPending) return;
    setErrorMsg(null);
    const result = await onRequestAccess();
    if (!result.ok) {
      setErrorMsg(
        result.error || "Não foi possível enviar o pedido ao Mestre.",
      );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <MotionModalBackdrop
          className="fixed inset-0 z-[350] flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans"
          onClick={onClose}
        >
          <MotionSheetPanel
            role="dialog"
            aria-modal="true"
            aria-labelledby="base-access-modal-title"
            data-testid="base-access-request-modal"
            className="w-full sm:max-w-sm bg-[#0c0c10]/95 border-t sm:border border-[#282834] rounded-none shadow-[0_24px_60px_rgba(0,0,0,0.9)] relative overflow-hidden"
            style={{
              paddingBottom: "env(safe-area-inset-bottom, 0px)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[2px] w-full bg-[var(--op-red)] absolute top-0 left-0" />
            <div
              className="w-10 h-1 rounded-none bg-[#32323e] mx-auto mt-3 sm:hidden"
              aria-hidden="true"
            />

            {/* Botão Fechar */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3 right-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8a8a98] hover:text-white active:scale-95 hover:bg-white/[0.06] rounded-none transition-all cursor-pointer touch-manipulation"
              aria-label="Fechar"
            >
              <X size={18} />
            </button>

            <div className="p-6">
              <div className="flex items-center gap-3.5 mb-2 pr-10">
                <div className="w-11 h-11 rounded-none bg-[#1c090c] border border-[#6e1318] flex items-center justify-center text-[var(--op-red-bright)] shrink-0">
                  <Home size={18} />
                </div>
                <div className="min-w-0">
                  <h2
                    id="base-access-modal-title"
                    className="text-base font-bold text-white uppercase tracking-wider font-mono"
                  >
                    Acesso à Base
                  </h2>
                  <p className="text-xs text-[#8a8a98] mt-0.5 font-mono truncate">
                    {playerName?.trim() || "Agente"}
                  </p>
                </div>
              </div>

              <div className="mt-4 space-y-3.5 font-mono">
                <p className="text-xs text-[#b5b6c4] leading-relaxed">
                  A entrada na <strong className="text-white">Base</strong> precisa ser liberada pelo Mestre. Envie uma solicitação para receber acesso.
                </p>

                <AnimatePresence>
                  {isPending && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: CLINICAL_EASE }}
                      role="status"
                      data-testid="base-request-pending-banner"
                      className="p-3 bg-[#150b0e] border border-[#8f171c]/65 rounded-none flex items-start gap-2 text-[#ffd5d7] text-xs"
                    >
                      <CheckCircle2
                        size={15}
                        className="shrink-0 mt-0.5 text-[var(--op-red-bright)]"
                      />
                      <span>
                        Pedido enviado ao Mestre. Aguardando liberação da Base.
                      </span>
                    </motion.div>
                  )}

                  {wasDenied && !errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: CLINICAL_EASE }}
                      role="status"
                      data-testid="base-request-denied-banner"
                      className="p-3 bg-red-950/35 border border-red-900/60 rounded-none flex items-start gap-2 text-red-300 text-xs"
                    >
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>
                        Solicitação anterior recusada. Você pode enviar um novo pedido.
                      </span>
                    </motion.div>
                  )}

                  {errorMsg && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: CLINICAL_EASE }}
                      role="alert"
                      className="p-3 bg-red-950/40 border border-red-800/60 rounded-none flex items-start gap-2 text-red-300 text-xs"
                    >
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none min-h-[44px] px-5 py-2.5 rounded-none text-xs font-bold uppercase tracking-wider text-[#9ca3af] hover:text-white bg-[#14141c] hover:bg-[#1e1e28] active:scale-95 border border-[#282834] transition-all cursor-pointer touch-manipulation"
                  >
                    {isPending ? "Fechar" : "Cancelar"}
                  </button>

                  {!isPending && (
                    <button
                      type="button"
                      data-testid="base-request-submit-btn"
                      disabled={isSubmitting}
                      onClick={handleRequest}
                      className="flex-1 sm:flex-none min-h-[44px] px-5 py-2.5 rounded-none bg-gradient-to-r from-[#b52a30] to-[#7a1015] hover:brightness-110 active:scale-95 disabled:opacity-50 text-white border border-[#ff8085]/40 font-bold uppercase tracking-wider text-xs inline-flex items-center justify-center gap-2 transition-all cursor-pointer touch-manipulation"
                    >
                      {isSubmitting ? (
                        <>
                          <Loader2 size={14} className="animate-spin shrink-0" />
                          <span>Enviando...</span>
                        </>
                      ) : (
                        <span>Solicitar Acesso</span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </MotionSheetPanel>
        </MotionModalBackdrop>
      )}
    </AnimatePresence>
  );
};
