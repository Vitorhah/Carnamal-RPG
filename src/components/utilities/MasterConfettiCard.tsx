import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  PartyPopper,
  Volume2,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type {
  SessionUtilityActionResult,
  TriggerConfettiInput,
} from "../../types/sessionUtilities";
import { CONFETTI_CREATURE_NAME_MAX_LENGTH } from "../../utils/confettiEffect";
import { unlockDiceAudioContext } from "../../utils/diceSound";
import { CLINICAL_EASE } from "../MotionPrimitives";

export interface MasterConfettiCardProps {
  roomId: string;
  isSending: boolean;
  syncError: string | null;
  onTriggerConfetti: (
    input?: TriggerConfettiInput,
  ) => Promise<SessionUtilityActionResult>;
}

export const MasterConfettiCard: React.FC<MasterConfettiCardProps> = ({
  roomId,
  isSending,
  syncError,
  onTriggerConfetti,
}) => {
  const [creatureName, setCreatureName] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleTrigger = async (localOnly: boolean) => {
    if (isSending) return;
    setFeedback(null);
    // Desbloqueia o AudioContext no gesto direto do clique para garantir o som imediato
    unlockDiceAudioContext();

    const trimmedName = creatureName.trim();
    const res = await onTriggerConfetti({
      creatureName: trimmedName,
      localOnly,
    });

    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error || "Não foi possível disparar o efeito de confetes.",
      });
      return;
    }

    setFeedback({
      type: "success",
      text: localOnly
        ? "Prévia local de confetes e áudio executada apenas na sua tela."
        : trimmedName
          ? `Confetes disparados para a sala (${roomId}) celebrando a derrota de "${trimmedName}".`
          : `Confetes disparados em tempo real para todos os jogadores da sala (${roomId}).`,
    });
  };

  return (
    <section
      aria-label="Confetes de Vitória"
      data-testid="master-confetti-card"
      className="bg-[#0c0c10] border border-[#202028] rounded-none p-4 sm:p-5 flex flex-col gap-4 font-mono"
    >
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-3 border-b border-[#1c1c24] pb-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 bg-[#160a0d] border border-[#8f171c]/50 flex items-center justify-center text-[var(--op-red-bright)] shrink-0">
            <PartyPopper size={17} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Confetes de Vitória
              </h3>
              <span className="text-[10px] px-2 py-0.5 border uppercase tracking-widest font-bold bg-[#121218] border-[#262632] text-[#9ca3af]">
                Efeito + Áudio
              </span>
            </div>
            <p className="text-xs text-[#8c8d9c] mt-1">
              Dispara uma animação de confetes com som de estouro na tela de todos os jogadores da mesa quando derrotarem uma criatura específica.
            </p>
          </div>
        </div>
      </div>

      {/* Campo opcional da criatura */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor="master-confetti-creature-input"
            className="text-[11px] uppercase tracking-wider text-[#9ca3af] font-bold"
          >
            Criatura Derrotada (Opcional)
          </label>
          <span className="text-[10px] text-[#787989] tabular-nums">
            {creatureName.length}/{CONFETTI_CREATURE_NAME_MAX_LENGTH}
          </span>
        </div>
        <input
          id="master-confetti-creature-input"
          data-testid="master-confetti-creature-input"
          type="text"
          maxLength={CONFETTI_CREATURE_NAME_MAX_LENGTH}
          disabled={isSending}
          value={creatureName}
          onChange={(e) => {
            setCreatureName(e.target.value);
            if (feedback) setFeedback(null);
          }}
          placeholder="Ex: Entidade Abissal (deixe vazio para disparar só os confetes)"
          className="w-full min-h-[44px] bg-[#08080b] border border-[#262632] focus:border-[var(--op-red-bright)] text-white text-sm sm:text-xs font-mono px-3.5 py-2 rounded-none outline-none placeholder:text-[#52525b] disabled:opacity-50"
        />
      </div>

      {/* Ações */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2 border-t border-[#1c1c24]">
        <div className="text-[11px] text-[#787989]">
          Respeita o volume local e o modo de movimento reduzido de cada jogador.
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleTrigger(true)}
            disabled={isSending}
            data-testid="master-confetti-preview-btn"
            className="min-h-[44px] px-4 py-2.5 bg-[#14141c] hover:bg-[#1e1e2b] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed border border-[#323242] hover:border-[#4b4b60] text-[#d4d4df] hover:text-white text-xs font-bold uppercase tracking-wider rounded-none flex items-center justify-center gap-2 cursor-pointer touch-manipulation transition-colors"
          >
            <Volume2 size={14} />
            <span>Testar Local</span>
          </button>

          <button
            type="button"
            onClick={() => handleTrigger(false)}
            disabled={isSending}
            data-testid="master-confetti-trigger-btn"
            className="min-h-[44px] px-5 py-2.5 bg-gradient-to-r from-[#b52a30] to-[#7a1015] hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed border border-[#ff8085]/40 text-white text-xs font-bold uppercase tracking-wider rounded-none flex items-center justify-center gap-2 cursor-pointer touch-manipulation transition-all"
          >
            {isSending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <PartyPopper size={14} />
            )}
            <span>{isSending ? "Disparando..." : "Disparar Confetes"}</span>
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {(feedback || syncError) && (
          <motion.div
            key={feedback?.text || syncError}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: CLINICAL_EASE }}
            role="status"
            className={`px-3 py-2.5 text-xs border flex items-center gap-2 ${
              feedback?.type === "error" || (!feedback && syncError)
                ? "bg-red-950/45 border-red-700/60 text-red-300"
                : "bg-emerald-950/40 border-emerald-600/50 text-emerald-300"
            }`}
          >
            {feedback?.type === "error" || (!feedback && syncError) ? (
              <AlertTriangle size={14} className="shrink-0 text-red-400" />
            ) : (
              <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
            )}
            <span>{feedback?.text || syncError}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
