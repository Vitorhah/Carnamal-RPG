import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  CheckCircle2,
  Loader2,
  Snowflake,
  X,
} from "lucide-react";
import type {
  BaseFridgeItem,
  BaseStateActionResult,
} from "../types/baseSystem";
import type { SurvivalInventoryItem } from "../types/survivalInventory";
import { isFoodInventoryItem } from "../utils/baseSystem";
import { formatEffectSummary } from "../utils/survivalInventory";
import { CLINICAL_EASE, MotionModalBackdrop } from "./MotionPrimitives";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";

export interface BaseFridgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  fridgeLevel: number;
  capacity: number;
  fridgeItems: readonly BaseFridgeItem[];
  inventoryItems: readonly SurvivalInventoryItem[];
  isSaving: boolean;
  syncError: string | null;
  onStoreFood: (
    item: SurvivalInventoryItem,
    quantity: number,
  ) => Promise<BaseStateActionResult>;
  onWithdrawFood: (fridgeItemId: string) => Promise<BaseStateActionResult>;
}

export const BaseFridgeModal: React.FC<BaseFridgeModalProps> = ({
  isOpen,
  onClose,
  fridgeLevel,
  capacity,
  fridgeItems,
  inventoryItems,
  isSaving,
  syncError,
  onStoreFood,
  onWithdrawFood,
}) => {
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const inventoryFoodItems = useMemo(
    () => inventoryItems.filter((it) => isFoodInventoryItem(it)),
    [inventoryItems],
  );

  const isFull = fridgeItems.length >= capacity;

  const handleStore = async (item: SurvivalInventoryItem) => {
    if (isSaving || isFull) return;
    setFeedback(null);
    const res = await onStoreFood(item, item.quantity);
    if (res.ok) {
      setFeedback({
        type: "success",
        text: `${item.quantity}× ${item.name} guardada na Geladeira da Base.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "Não foi possível guardar este alimento.",
      });
    }
  };

  const handleWithdraw = async (entry: BaseFridgeItem) => {
    if (isSaving) return;
    setFeedback(null);
    const res = await onWithdrawFood(entry.id);
    if (res.ok) {
      setFeedback({
        type: "success",
        text: `${entry.quantity}× ${entry.name} transferida para sua maleta.`,
      });
    } else {
      setFeedback({
        type: "error",
        text: res.error || "Não foi possível retirar este alimento.",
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
            aria-labelledby="base-fridge-modal-title"
            initial={{ opacity: 0, y: 12, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.985 }}
            transition={{ duration: 0.18, ease: CLINICAL_EASE }}
            className="w-full sm:max-w-lg bg-[#0a0a0e] border border-[#282834] border-t-2 border-t-[#b52a30] rounded-none shadow-2xl font-mono max-h-[90dvh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-[#1c1c26] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 bg-[#101822] border border-[#2a435a] flex items-center justify-center text-[#93c5fd] shrink-0">
                  <Snowflake size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.2em] text-[#8a8c9e]">
                    Sobrevivência · Nível {fridgeLevel} · {fridgeItems.length}/
                    {capacity} espaços
                  </div>
                  <h2
                    id="base-fridge-modal-title"
                    className="text-sm font-bold text-white uppercase tracking-[0.12em] truncate"
                  >
                    Geladeira da Base
                  </h2>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                aria-label="Fechar Geladeira"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#8a8c9e] hover:text-white hover:bg-[#15151d] border border-transparent hover:border-[#2a2a36] transition-colors cursor-pointer touch-manipulation"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 flex flex-col gap-5 overflow-y-auto">
              {/* Alimentos armazenados na Base */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#1b1b26] pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#d6d7e2]">
                    Comidas na Geladeira
                  </span>
                  <span className="text-[11px] text-[#888a9c] tabular-nums">
                    {fridgeItems.length}/{capacity}
                  </span>
                </div>

                {fridgeItems.length === 0 ? (
                  <p className="text-xs text-[#7f8194] py-3 bg-[#08080c] border border-[#1a1a24] px-3.5">
                    Nenhuma comida armazenada na Geladeira no momento.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {fridgeItems.map((entry) => {
                      const effectText = formatEffectSummary(entry.effect);
                      return (
                        <div
                          key={entry.id}
                          className="p-3 bg-[#0e0e15] border border-[#232331] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 bg-[#171210] border border-[#3a281d] flex items-center justify-center text-[#fb923c] shrink-0">
                              <SurvivalItemIconSvg
                                iconId={entry.iconId}
                                className="w-7 h-5"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {entry.name}{" "}
                                <span className="text-[#fb923c] tabular-nums">
                                  ×{entry.quantity}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#8a8c9e] truncate mt-0.5">
                                {effectText ? `${effectText} · ` : ""}
                                Guardado por {entry.storedBy}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleWithdraw(entry)}
                            disabled={isSaving}
                            className="min-h-[44px] px-3 bg-[#15151f] hover:bg-[#1e1e2c] disabled:opacity-45 border border-[#2f2f40] text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation flex items-center gap-1.5 shrink-0"
                          >
                            {isSaving ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <ArrowUpFromLine size={13} />
                            )}
                            <span>Retirar</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Comidas na Maleta do jogador */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[#1b1b26] pb-2">
                  <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#d6d7e2]">
                    Comidas na Sua Maleta
                  </span>
                  <span className="text-[11px] text-[#888a9c] tabular-nums">
                    {inventoryFoodItems.length} disponíve
                    {inventoryFoodItems.length === 1 ? "l" : "is"}
                  </span>
                </div>

                {inventoryFoodItems.length === 0 ? (
                  <p className="text-xs text-[#7f8194] py-3 bg-[#08080c] border border-[#1a1a24] px-3.5">
                    Você não possui comidas na maleta para guardar na Geladeira.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {inventoryFoodItems.map((item) => {
                      const effectText = formatEffectSummary(item.effect);
                      return (
                        <div
                          key={item.id}
                          className="p-3 bg-[#09090e] border border-[#1e1e2a] flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 bg-[#171210] border border-[#3a281d] flex items-center justify-center text-[#fb923c] shrink-0">
                              <SurvivalItemIconSvg
                                iconId={item.iconId}
                                className="w-7 h-5"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {item.name}{" "}
                                <span className="text-[#fb923c] tabular-nums">
                                  ×{item.quantity}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#8a8c9e] truncate mt-0.5">
                                {effectText || "Alimento"} · {item.baseWidth}×
                                {item.baseHeight}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleStore(item)}
                            disabled={isSaving || isFull}
                            className="min-h-[44px] px-3 bg-[#8f171c] hover:bg-[#b52a30] disabled:opacity-40 disabled:cursor-not-allowed border border-[#ff8085]/35 text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation flex items-center gap-1.5 shrink-0"
                          >
                            {isSaving ? (
                              <Loader2 size={13} className="animate-spin" />
                            ) : (
                              <ArrowDownToLine size={13} />
                            )}
                            <span>{isFull ? "Cheia" : "Guardar"}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Feedback / Erros */}
              <AnimatePresence initial={false}>
                {(feedback || syncError) && (
                  <motion.div
                    key={feedback?.text || syncError || "fb"}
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
