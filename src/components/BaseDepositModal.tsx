import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  Wrench,
  X,
} from "lucide-react";
import type { BaseResources, BaseStateActionResult } from "../types/baseSystem";
import { CLINICAL_EASE, MotionModalBackdrop } from "./MotionPrimitives";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";

export interface BaseDepositModalProps {
  isOpen: boolean;
  onClose: () => void;
  baseResources: BaseResources;
  inventoryResources: BaseResources;
  isMestreAuth: boolean;
  isSaving: boolean;
  syncError: string | null;
  onDeposit: (amounts: {
    wood: number;
    scrap: number;
  }) => Promise<BaseStateActionResult>;
  onMasterAdjust: (deltas: {
    woodDelta: number;
    scrapDelta: number;
  }) => Promise<BaseStateActionResult>;
}

export const BaseDepositModal: React.FC<BaseDepositModalProps> = ({
  isOpen,
  onClose,
  baseResources,
  inventoryResources,
  isMestreAuth,
  isSaving,
  syncError,
  onDeposit,
  onMasterAdjust,
}) => {
  const [woodAmount, setWoodAmount] = useState(0);
  const [scrapAmount, setScrapAmount] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setWoodAmount(inventoryResources.wood > 0 ? 1 : 0);
    setScrapAmount(inventoryResources.scrap > 0 ? 1 : 0);
    setFeedback(null);
  }, [isOpen, inventoryResources.wood, inventoryResources.scrap]);

  useEffect(() => {
    setWoodAmount((prev) => Math.min(prev, inventoryResources.wood));
  }, [inventoryResources.wood]);

  useEffect(() => {
    setScrapAmount((prev) => Math.min(prev, inventoryResources.scrap));
  }, [inventoryResources.scrap]);

  const totalSelected = woodAmount + scrapAmount;
  const hasAnyInInventory =
    inventoryResources.wood > 0 || inventoryResources.scrap > 0;

  const handleConfirmDeposit = async () => {
    if (isSaving || totalSelected <= 0) return;
    setFeedback(null);
    const res = await onDeposit({ wood: woodAmount, scrap: scrapAmount });
    if (res.ok) {
      const parts: string[] = [];
      if (woodAmount > 0) parts.push(`${woodAmount} Madeira`);
      if (scrapAmount > 0) parts.push(`${scrapAmount} Sucata`);
      setFeedback({
        type: "success",
        text: `${parts.join(" e ")} armazenada no estoque da Base.`,
      });
      setWoodAmount(0);
      setScrapAmount(0);
    } else {
      setFeedback({
        type: "error",
        text: res.error || "Não foi possível depositar os recursos na Base.",
      });
    }
  };

  const handleQuickAdjust = async (woodDelta: number, scrapDelta: number) => {
    if (isSaving || !isMestreAuth) return;
    setFeedback(null);
    const res = await onMasterAdjust({ woodDelta, scrapDelta });
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error || "Falha ao ajustar estoque da Base.",
      });
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <MotionModalBackdrop
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-[2px]"
          onClick={() => {
            if (!isSaving) onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="base-deposit-modal-title"
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.18, ease: CLINICAL_EASE }}
            className="w-full sm:max-w-md bg-[#0a0a0e] border border-[#282834] border-t-2 border-t-[#b52a30] rounded-none shadow-2xl font-mono max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#1c1c26] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-[#1a0a0d] border border-[#6e1318] flex items-center justify-center text-[#e04b52] shrink-0">
                  <ArrowDownToLine size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#8a8c9e]">
                    Estoque Compartilhado
                  </div>
                  <h2
                    id="base-deposit-modal-title"
                    className="text-sm font-bold text-white uppercase tracking-[0.12em] truncate"
                  >
                    Depositar na Base
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                aria-label="Fechar janela de depósito"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8a8c9e] hover:text-white hover:bg-[#15151d] border border-transparent hover:border-[#2a2a36] transition-colors cursor-pointer touch-manipulation"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 flex flex-col gap-4 overflow-y-auto">
              {/* Resumo atual da Base */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#0e0e14] border border-[#22222e] p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SurvivalItemIconSvg
                      iconId="wood"
                      className="w-6 h-4 text-[#d6a46c] shrink-0"
                    />
                    <span className="text-[11px] uppercase tracking-wider text-[#9d9fb0] truncate">
                      Madeira
                    </span>
                  </div>
                  <span className="text-base font-bold text-white tabular-nums">
                    {baseResources.wood}
                  </span>
                </div>

                <div className="bg-[#0e0e14] border border-[#22222e] p-3 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SurvivalItemIconSvg
                      iconId="scrap"
                      className="w-5 h-5 text-[#9eb0c4] shrink-0"
                    />
                    <span className="text-[11px] uppercase tracking-wider text-[#9d9fb0] truncate">
                      Sucata
                    </span>
                  </div>
                  <span className="text-base font-bold text-white tabular-nums">
                    {baseResources.scrap}
                  </span>
                </div>
              </div>

              {/* Transferência da Maleta */}
              <div className="border border-[#1f1f2a] bg-[#08080c] p-4 flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#181822] pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#d6d7e2]">
                    Sua Maleta
                  </span>
                  <span className="text-[11px] text-[#838596] tabular-nums">
                    {inventoryResources.wood} Madeira · {inventoryResources.scrap} Sucata
                  </span>
                </div>

                {!hasAnyInInventory ? (
                  <p className="text-xs text-[#8a8c9e] leading-relaxed py-2">
                    Você não possui Madeira nem Sucata na maleta de sobrevivência no momento.
                    Adicione esses recursos ao inventário para transferi-los à Base.
                  </p>
                ) : (
                  <div className="flex flex-col gap-3">
                    {/* Controle Madeira */}
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <SurvivalItemIconSvg
                            iconId="wood"
                            className="w-6 h-4 text-[#d6a46c] shrink-0"
                          />
                          <span className="text-xs font-bold text-white uppercase tracking-wider">
                            Madeira
                          </span>
                        </div>
                        <div className="text-[11px] text-[#7e8091] tabular-nums mt-0.5">
                          Disponível: {inventoryResources.wood}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setWoodAmount((v) => Math.max(0, v - 1))}
                          disabled={isSaving || woodAmount <= 0}
                          aria-label="Diminuir Madeira"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#12121a] hover:bg-[#1b1b26] disabled:opacity-35 border border-[#2a2a36] text-white cursor-pointer touch-manipulation"
                        >
                          <Minus size={14} />
                        </button>
                        <div className="min-w-[44px] text-center text-sm font-bold text-white tabular-nums">
                          {woodAmount}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setWoodAmount((v) =>
                              Math.min(inventoryResources.wood, v + 1),
                            )
                          }
                          disabled={
                            isSaving || woodAmount >= inventoryResources.wood
                          }
                          aria-label="Aumentar Madeira"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#12121a] hover:bg-[#1b1b26] disabled:opacity-35 border border-[#2a2a36] text-white cursor-pointer touch-manipulation"
                        >
                          <Plus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setWoodAmount(inventoryResources.wood)}
                          disabled={
                            isSaving ||
                            inventoryResources.wood === 0 ||
                            woodAmount === inventoryResources.wood
                          }
                          className="min-h-[44px] px-2.5 text-[10px] font-bold uppercase tracking-wider bg-[#15151e] hover:bg-[#20202e] disabled:opacity-35 border border-[#2a2a36] text-[#c7c8d6] cursor-pointer touch-manipulation"
                        >
                          Máx
                        </button>
                      </div>
                    </div>

                    {/* Controle Sucata */}
                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#161620]">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <SurvivalItemIconSvg
                            iconId="scrap"
                            className="w-5 h-5 text-[#9eb0c4] shrink-0"
                          />
                          <span className="text-xs font-bold text-white uppercase tracking-wider">
                            Sucata
                          </span>
                        </div>
                        <div className="text-[11px] text-[#7e8091] tabular-nums mt-0.5">
                          Disponível: {inventoryResources.scrap}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setScrapAmount((v) => Math.max(0, v - 1))
                          }
                          disabled={isSaving || scrapAmount <= 0}
                          aria-label="Diminuir Sucata"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#12121a] hover:bg-[#1b1b26] disabled:opacity-35 border border-[#2a2a36] text-white cursor-pointer touch-manipulation"
                        >
                          <Minus size={14} />
                        </button>
                        <div className="min-w-[44px] text-center text-sm font-bold text-white tabular-nums">
                          {scrapAmount}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setScrapAmount((v) =>
                              Math.min(inventoryResources.scrap, v + 1),
                            )
                          }
                          disabled={
                            isSaving || scrapAmount >= inventoryResources.scrap
                          }
                          aria-label="Aumentar Sucata"
                          className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-[#12121a] hover:bg-[#1b1b26] disabled:opacity-35 border border-[#2a2a36] text-white cursor-pointer touch-manipulation"
                        >
                          <Plus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setScrapAmount(inventoryResources.scrap)
                          }
                          disabled={
                            isSaving ||
                            inventoryResources.scrap === 0 ||
                            scrapAmount === inventoryResources.scrap
                          }
                          className="min-h-[44px] px-2.5 text-[10px] font-bold uppercase tracking-wider bg-[#15151e] hover:bg-[#20202e] disabled:opacity-35 border border-[#2a2a36] text-[#c7c8d6] cursor-pointer touch-manipulation"
                        >
                          Máx
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleConfirmDeposit}
                      disabled={isSaving || totalSelected <= 0}
                      className="mt-1 w-full min-h-[46px] px-4 py-2.5 bg-[#8f171c] hover:bg-[#b52a30] disabled:opacity-45 disabled:cursor-not-allowed border border-[#ff8085]/35 text-white text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2"
                    >
                      {isSaving ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <ArrowDownToLine size={15} />
                      )}
                      <span>
                        {isSaving
                          ? "Sincronizando..."
                          : "Confirmar Depósito na Base"}
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Ajuste rápido exclusivo do Mestre */}
              {isMestreAuth && (
                <div className="border border-[#2b1519] bg-[#10090b] p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#e68489]">
                    <Wrench size={13} />
                    <span>Ajuste Direto · Mestre</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] uppercase tracking-wider text-[#9d9fb0]">
                        Madeira
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          disabled={isSaving || baseResources.wood <= 0}
                          onClick={() => handleQuickAdjust(-1, 0)}
                          className="min-h-[44px] bg-[#161014] hover:bg-[#24161b] disabled:opacity-35 border border-[#322026] text-xs font-bold text-[#e5a1a5] cursor-pointer touch-manipulation"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleQuickAdjust(1, 0)}
                          className="min-h-[44px] bg-[#161014] hover:bg-[#24161b] disabled:opacity-35 border border-[#322026] text-xs font-bold text-white cursor-pointer touch-manipulation"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleQuickAdjust(5, 0)}
                          className="min-h-[44px] bg-[#161014] hover:bg-[#24161b] disabled:opacity-35 border border-[#322026] text-xs font-bold text-white cursor-pointer touch-manipulation"
                        >
                          +5
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <span className="text-[10px] uppercase tracking-wider text-[#9d9fb0]">
                        Sucata
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          disabled={isSaving || baseResources.scrap <= 0}
                          onClick={() => handleQuickAdjust(0, -1)}
                          className="min-h-[44px] bg-[#161014] hover:bg-[#24161b] disabled:opacity-35 border border-[#322026] text-xs font-bold text-[#e5a1a5] cursor-pointer touch-manipulation"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleQuickAdjust(0, 1)}
                          className="min-h-[44px] bg-[#161014] hover:bg-[#24161b] disabled:opacity-35 border border-[#322026] text-xs font-bold text-white cursor-pointer touch-manipulation"
                        >
                          +1
                        </button>
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => handleQuickAdjust(0, 5)}
                          className="min-h-[44px] bg-[#161014] hover:bg-[#24161b] disabled:opacity-35 border border-[#322026] text-xs font-bold text-white cursor-pointer touch-manipulation"
                        >
                          +5
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Feedback / Erros reais */}
              <AnimatePresence initial={false}>
                {(feedback || syncError) && (
                  <motion.div
                    key={feedback?.text || syncError || "msg"}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: CLINICAL_EASE }}
                    role="status"
                    className={`px-3.5 py-2.5 text-xs border flex items-start gap-2 ${
                      feedback?.type === "success" && !syncError
                        ? "bg-emerald-950/40 border-emerald-700/55 text-emerald-200"
                        : "bg-red-950/50 border-red-800/65 text-red-200"
                    }`}
                  >
                    {feedback?.type === "success" && !syncError ? (
                      <CheckCircle2
                        size={15}
                        className="shrink-0 text-emerald-400 mt-0.5"
                      />
                    ) : (
                      <AlertTriangle
                        size={15}
                        className="shrink-0 text-red-400 mt-0.5"
                      />
                    )}
                    <span className="leading-relaxed">
                      {syncError || feedback?.text}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </MotionModalBackdrop>
      )}
    </AnimatePresence>
  );
};
