import React, { useCallback, useState } from "react";
import { Maximize2, Plus, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { AnimatePresence } from "motion/react";
import type {
  ItemRotationDegrees,
  SurvivalInventoryItem,
  SurvivalInventoryState,
  SurvivalItemCatalogEntry,
} from "../types/survivalInventory";
import {
  addItemToSurvivalInventory,
  computeOccupiedCellCount,
  moveOrRotateItemInInventory,
  removeItemFromSurvivalInventory,
  rotateItemInPlace,
  updateItemQuantityInSurvivalInventory,
} from "../utils/survivalInventory";
import { SurvivalInventoryGrid } from "./SurvivalInventoryGrid";
import { SurvivalInventoryAddModal } from "./SurvivalInventoryAddModal";
import { MotionModalBackdrop, MotionSheetPanel } from "./MotionPrimitives";

export interface SurvivalInventorySectionProps {
  survivalInventory: SurvivalInventoryState;
  isMaster?: boolean;
  masterCatalogItems?: readonly import("../types/survivalInventory").SurvivalItemCatalogEntry[];
  pendingChestsCount?: number;
  onOpenPendingChest?: () => void;
  onChangeInventory: (next: SurvivalInventoryState) => void;
  onConsumeEffect: (item: SurvivalInventoryItem) => string | null;
  onRollFormula?: (formula: string, label?: string) => void;
}

export const SurvivalInventorySection: React.FC<
  SurvivalInventorySectionProps
> = React.memo(({
  survivalInventory,
  isMaster = false,
  masterCatalogItems = [],
  pendingChestsCount = 0,
  onOpenPendingChest,
  onChangeInventory,
  onConsumeEffect,
  onRollFormula,
}) => {
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isExpandedModalOpen, setIsExpandedModalOpen] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const totalCells = survivalInventory.grid.cols * survivalInventory.grid.rows;
  const occupiedCells = computeOccupiedCellCount(survivalInventory.items);
  const occupancyPct =
    totalCells > 0 ? Math.round((occupiedCells / totalCells) * 100) : 0;

  const showTempFeedback = useCallback((type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
  }, []);

  const handleAddFromCatalog = useCallback(
    (entry: SurvivalItemCatalogEntry) => {
      const res = addItemToSurvivalInventory(survivalInventory, {
        catalogId: entry.catalogId,
        name: entry.name,
        description: entry.description,
        category: entry.category,
        iconId: entry.iconId,
        baseWidth: entry.baseWidth,
        baseHeight: entry.baseHeight,
        quantity: entry.defaultQuantity,
        consumableOnUse: entry.consumableOnUse,
        effect: entry.effect,
      });

      if ("error" in res) {
        return { ok: false, error: res.error };
      }
      onChangeInventory(res.next);
      setSelectedItemId(res.addedItem.id);
      showTempFeedback("ok", `${res.addedItem.name} guardado na maleta.`);
      return { ok: true };
    },
    [onChangeInventory, showTempFeedback, survivalInventory],
  );

  const handleAddCustom = useCallback<
    React.ComponentProps<typeof SurvivalInventoryAddModal>["onAddCustom"]
  >(
    (draft) => {
      const res = addItemToSurvivalInventory(survivalInventory, draft);
      if ("error" in res) {
        return { ok: false, error: res.error };
      }
      onChangeInventory(res.next);
      setSelectedItemId(res.addedItem.id);
      showTempFeedback("ok", `${res.addedItem.name} adicionado à maleta.`);
      return { ok: true };
    },
    [onChangeInventory, showTempFeedback, survivalInventory],
  );

  const handleMoveOrRotateItem = useCallback(
    (
      itemId: string,
      targetX: number,
      targetY: number,
      targetRotation: ItemRotationDegrees,
    ) => {
      const res = moveOrRotateItemInInventory(
        survivalInventory,
        itemId,
        targetX,
        targetY,
        targetRotation,
      );
      if ("validation" in res) {
        return { ok: false, reason: res.validation.reason };
      }
      onChangeInventory(res.next);
      return { ok: true };
    },
    [onChangeInventory, survivalInventory],
  );

  const handleRotateInPlace = useCallback(
    (itemId: string) => {
      const res = rotateItemInPlace(survivalInventory, itemId, true);
      if ("validation" in res) {
        return { ok: false, validation: res.validation };
      }
      onChangeInventory(res.next);
      return { ok: true };
    },
    [onChangeInventory, survivalInventory],
  );

  const handleUseItem = useCallback(
    (item: SurvivalInventoryItem) => {
      if (item.effect.type === "roll_formula") {
        onRollFormula?.(item.effect.formula, item.effect.label || item.name);
        showTempFeedback("ok", `Rolagem executada: ${item.name}.`);
        return;
      }

      const summary = onConsumeEffect(item);
      if (summary === null) {
        return;
      }
      if (item.consumableOnUse) {
        const next = updateItemQuantityInSurvivalInventory(
          survivalInventory,
          item.id,
          item.quantity - 1,
        );
        onChangeInventory(next);
        if (item.quantity <= 1) {
          setSelectedItemId((prev) => (prev === item.id ? null : prev));
        }
      }
      if (summary) {
        showTempFeedback("ok", summary);
      }
    },
    [
      onChangeInventory,
      onConsumeEffect,
      onRollFormula,
      showTempFeedback,
      survivalInventory,
    ],
  );

  const handleAdjustQuantity = useCallback(
    (itemId: string, nextQty: number) => {
      onChangeInventory(
        updateItemQuantityInSurvivalInventory(survivalInventory, itemId, nextQty),
      );
    },
    [onChangeInventory, survivalInventory],
  );

  const handleRemoveItem = useCallback(
    (itemId: string) => {
      const removed = survivalInventory.items.find((i) => i.id === itemId);
      onChangeInventory(
        removeItemFromSurvivalInventory(survivalInventory, itemId),
      );
      setSelectedItemId((prev) => (prev === itemId ? null : prev));
      if (removed) {
        showTempFeedback("ok", `${removed.name} removido da maleta.`);
      }
    },
    [onChangeInventory, showTempFeedback, survivalInventory],
  );

  return (
    <div
      className="section"
      data-testid="survival-inventory-section"
    >
      <div className="section-title flex-wrap">
        <span>Inventário de Sobrevivência</span>
        <span
          data-testid="survival-inventory-capacity"
          className={`ml-auto text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
            occupancyPct >= 90 ? "text-[#f87171]" : "text-[#9ca3af]"
          }`}
        >
          {occupiedCells}/{totalCells} cél. · {survivalInventory.items.length}{" "}
          {survivalInventory.items.length === 1 ? "item" : "itens"}
        </span>
      </div>

      {/* Barra fina de ocupação física (GPU-composited via scaleX) */}
      <div className="w-full h-1.5 bg-[#09090d] border border-white/10 mb-3 overflow-hidden">
        <div
          className="w-full h-full origin-left transition-[transform,background-color] duration-200 ease-out will-change-transform"
          style={{
            transform: `scaleX(${Math.min(1, occupancyPct / 100)})`,
            background:
              occupancyPct >= 90
                ? "#ef4444"
                : occupancyPct >= 65
                  ? "#f59e0b"
                  : "#8f171c",
          }}
        />
      </div>

      {/* Botões principais usando o mesmo padrão visual dos botões da ficha (.btn-menu) */}
      <div className="menu-grid mb-3">
        <button
          type="button"
          data-testid="survival-add-item-btn"
          onClick={() => setIsAddModalOpen(true)}
          className="btn-menu flex items-center justify-center gap-1.5"
        >
          <Plus size={14} />
          <span>Adicionar Item</span>
        </button>

        <button
          type="button"
          data-testid="survival-expand-btn"
          onClick={() => setIsExpandedModalOpen(true)}
          className="btn-menu flex items-center justify-center gap-1.5"
        >
          <Maximize2 size={14} />
          <span>Ampliar Maleta</span>
        </button>

        {pendingChestsCount > 0 && onOpenPendingChest && (
          <button
            type="button"
            data-testid="survival-open-chest-btn"
            onClick={onOpenPendingChest}
            className="btn-menu col-span-2 flex items-center justify-center gap-2 !border-[#b52a30] !text-[#fca5a5]"
          >
            <span>Abrir Baú Pendente ({pendingChestsCount})</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`mb-3 px-2.5 py-2 text-xs font-mono border flex items-center justify-between gap-2 ${
            feedback.type === "err"
              ? "bg-red-950/45 border-red-700/60 text-red-200"
              : "bg-[#111514] border-emerald-700/45 text-emerald-200"
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {feedback.type === "err" ? (
              <AlertTriangle size={13} className="shrink-0 text-red-400" />
            ) : (
              <CheckCircle2 size={13} className="shrink-0 text-emerald-400" />
            )}
            <span className="truncate">{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="text-white/60 hover:text-white cursor-pointer shrink-0"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <SurvivalInventoryGrid
        inventory={survivalInventory}
        selectedItemId={selectedItemId}
        onSelectItem={setSelectedItemId}
        onMoveOrRotateItem={handleMoveOrRotateItem}
        onRotateInPlace={handleRotateInPlace}
        onUseItem={handleUseItem}
        onAdjustQuantity={handleAdjustQuantity}
        onRemoveItem={handleRemoveItem}
        compactMode
      />

      {/* Modal de Adição de Itens */}
      <SurvivalInventoryAddModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        catalogItems={isMaster ? masterCatalogItems : []}
        onAddFromCatalog={handleAddFromCatalog}
        onAddCustom={handleAddCustom}
      />

      {/* Modal Ampliado da Maleta para reorganização espacial confortável */}
      <AnimatePresence>
        {isExpandedModalOpen && (
          <MotionModalBackdrop
            className="fixed inset-0 z-[355] flex items-end sm:items-center justify-center p-0 sm:p-4 font-mono"
            onClick={() => setIsExpandedModalOpen(false)}
          >
            <MotionSheetPanel
              role="dialog"
              aria-modal="true"
              aria-labelledby="expanded-briefcase-title"
              data-testid="survival-expanded-modal"
              className="w-full sm:max-w-3xl max-h-[92dvh] bg-[#0c0c10] border-t sm:border border-[#343440] rounded-none shadow-[0_24px_64px_rgba(0,0,0,0.94)] flex flex-col overflow-hidden"
              style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-[2px] w-full bg-[var(--op-red)] shrink-0" />
              <div className="px-4 py-3 border-b border-[#22222c] flex items-center justify-between gap-2 bg-[#101016]">
                <div>
                  <h2
                    id="expanded-briefcase-title"
                    className="text-sm sm:text-base font-bold text-white uppercase tracking-wider"
                  >
                    Maleta de Sobrevivência ({occupiedCells}/{totalCells} células)
                  </h2>
                  <p className="text-[11px] text-[#8a8b99]">
                    Grade {survivalInventory.grid.cols}×{survivalInventory.grid.rows} · Organize e rotacione seus itens
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsAddModalOpen(true)}
                    className="btn-menu !min-h-[40px] !py-1.5 !px-3 flex items-center gap-1.5 text-xs"
                  >
                    <Plus size={14} />
                    <span>Adicionar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsExpandedModalOpen(false)}
                    aria-label="Fechar maleta ampliada"
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#9ca3af] hover:text-white hover:bg-white/[0.06] cursor-pointer touch-manipulation"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <SurvivalInventoryGrid
                  inventory={survivalInventory}
                  selectedItemId={selectedItemId}
                  onSelectItem={setSelectedItemId}
                  onMoveOrRotateItem={handleMoveOrRotateItem}
                  onRotateInPlace={handleRotateInPlace}
                  onUseItem={handleUseItem}
                  onAdjustQuantity={handleAdjustQuantity}
                  onRemoveItem={handleRemoveItem}
                  compactMode={false}
                />
              </div>
            </MotionSheetPanel>
          </MotionModalBackdrop>
        )}
      </AnimatePresence>
    </div>
  );
});
SurvivalInventorySection.displayName = "SurvivalInventorySection";
