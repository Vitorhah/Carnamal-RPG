import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "motion/react";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Move,
  PackageCheck,
  RotateCw,
  Trash2,
  X,
} from "lucide-react";
import type {
  ItemRotationDegrees,
  SurvivalChestDispatch,
  SurvivalChestItemEntry,
  SurvivalInventoryState,
} from "../types/survivalInventory";
import {
  SURVIVAL_CATEGORY_META,
  addItemToSurvivalInventory,
  canPlaceItemInGrid,
  computeOccupiedCellCount,
  formatEffectSummary,
  getEffectiveDimensions,
  getNextRotation,
  moveOrRotateItemInInventory,
  removeItemFromSurvivalInventory,
  rotateItemInPlace,
  updateItemQuantityInSurvivalInventory,
} from "../utils/survivalInventory";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";
import { SurvivalInventoryGrid } from "./SurvivalInventoryGrid";
import { MotionModalBackdrop, MotionSheetPanel } from "./MotionPrimitives";

export interface SurvivalChestHudModalProps {
  chest: SurvivalChestDispatch | null;
  isOpen: boolean;
  inventory: SurvivalInventoryState;
  onChangeInventory: (next: SurvivalInventoryState) => void;
  onCollectChestItem: (chestId: string, chestItemId: string) => void;
  onDismissChest: (chestId: string) => void;
  onMinimize: () => void;
  onItemCollectedToast?: (message: string) => void;
}

interface IncomingPlacementState {
  chestItem: SurvivalChestItemEntry;
  rotation: ItemRotationDegrees;
  hoverX: number;
  hoverY: number;
}

interface ChestPlacementBackdropCellsProps {
  cols: number;
  rows: number;
  onCellHover: (cx: number, cy: number) => void;
  onCellClick: (cx: number, cy: number) => void;
}

const ChestPlacementBackdropCells = React.memo<ChestPlacementBackdropCellsProps>(
  ({ cols, rows, onCellHover, onCellClick }) => {
    const total = cols * rows;
    return (
      <div
        className="grid w-full h-full"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: total }).map((_, idx) => {
          const cx = idx % cols;
          const cy = Math.floor(idx / cols);
          return (
            <button
              key={`${cx}-${cy}`}
              type="button"
              data-testid={`chest-cell-${cx}-${cy}`}
              onPointerEnter={() => onCellHover(cx, cy)}
              onClick={() => onCellClick(cx, cy)}
              className="border border-[#1d1d27]/80 bg-[#0b0b10] hover:bg-[#151522] p-0 m-0 cursor-crosshair"
            />
          );
        })}
      </div>
    );
  },
);
ChestPlacementBackdropCells.displayName = "ChestPlacementBackdropCells";

interface ChestStaticItemsLayerProps {
  inventory: SurvivalInventoryState;
}

const ChestStaticItemsLayer = React.memo<ChestStaticItemsLayerProps>(
  ({ inventory }) => (
    <>
      {inventory.items.map((item) => {
        const eff = getEffectiveDimensions(item);
        const meta = SURVIVAL_CATEGORY_META[item.category];
        return (
          <div
            key={item.id}
            style={{
              left: `${(item.x / inventory.grid.cols) * 100}%`,
              top: `${(item.y / inventory.grid.rows) * 100}%`,
              width: `${(eff.width / inventory.grid.cols) * 100}%`,
              height: `${(eff.height / inventory.grid.rows) * 100}%`,
              background: meta.tileBg,
              borderColor: meta.borderColor,
              contain: "layout style paint",
            }}
            className="pointer-events-none absolute p-[2px] border opacity-85"
          >
            <div
              className="w-full h-full flex items-center justify-center"
              style={{
                color: meta.accentColor,
                transform: `translateZ(0) rotate(${item.rotation}deg)`,
              }}
            >
              <SurvivalItemIconSvg
                iconId={item.iconId}
                className="w-4/5 h-4/5"
              />
            </div>
          </div>
        );
      })}
    </>
  ),
);
ChestStaticItemsLayer.displayName = "ChestStaticItemsLayer";

export const SurvivalChestHudModal: React.FC<SurvivalChestHudModalProps> = React.memo(({
  chest,
  isOpen,
  inventory,
  onChangeInventory,
  onCollectChestItem,
  onDismissChest,
  onMinimize,
  onItemCollectedToast,
}) => {
  const [selectedBriefcaseItemId, setSelectedBriefcaseItemId] = useState<
    string | null
  >(null);
  const [placingFromChest, setPlacingFromChest] =
    useState<IncomingPlacementState | null>(null);
  const [confirmDiscardChest, setConfirmDiscardChest] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    setPlacingFromChest(null);
    setConfirmDiscardChest(false);
    setFeedback(null);
  }, [chest?.id, isOpen]);

  const rotateIncomingPlacement = useCallback(() => {
    setPlacingFromChest((prev) =>
      prev ? { ...prev, rotation: getNextRotation(prev.rotation, true) } : null,
    );
  }, []);

  useEffect(() => {
    if (!isOpen || !placingFromChest) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        rotateIncomingPlacement();
      } else if (e.key === "Escape") {
        setPlacingFromChest(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, placingFromChest, rotateIncomingPlacement]);

  const handleChestCellHover = useCallback((cx: number, cy: number) => {
    setPlacingFromChest((prev) =>
      prev && (prev.hoverX !== cx || prev.hoverY !== cy)
        ? { ...prev, hoverX: cx, hoverY: cy }
        : prev,
    );
  }, []);

  const handleBriefcaseMoveOrRotate = useCallback(
    (
      id: string,
      x: number,
      y: number,
      rot: ItemRotationDegrees,
    ): { ok: boolean; reason?: "out_of_bounds" | "collision" } => {
      const res = moveOrRotateItemInInventory(inventory, id, x, y, rot);
      if ("validation" in res) {
        return { ok: false, reason: res.validation.reason };
      }
      onChangeInventory(res.next);
      return { ok: true };
    },
    [inventory, onChangeInventory],
  );

  const handleBriefcaseRotateInPlace = useCallback(
    (id: string) => {
      const res = rotateItemInPlace(inventory, id, true);
      if ("validation" in res) {
        return { ok: false, validation: res.validation };
      }
      onChangeInventory(res.next);
      return { ok: true };
    },
    [inventory, onChangeInventory],
  );

  const handleBriefcaseUseBlocked = useCallback(() => {
    setFeedback({
      type: "err",
      text: "Feche ou minimize o baú para usar itens na ficha.",
    });
  }, []);

  const handleBriefcaseAdjustQty = useCallback(
    (id: string, qty: number) => {
      onChangeInventory(updateItemQuantityInSurvivalInventory(inventory, id, qty));
    },
    [inventory, onChangeInventory],
  );

  const handleBriefcaseRemove = useCallback(
    (id: string) => {
      onChangeInventory(removeItemFromSurvivalInventory(inventory, id));
      setSelectedBriefcaseItemId((prev) => (prev === id ? null : prev));
    },
    [inventory, onChangeInventory],
  );

  const totalCells = inventory.grid.cols * inventory.grid.rows;
  const occupiedCells = computeOccupiedCellCount(inventory.items);

  const handleAutoStoreItem = (entry: SurvivalChestItemEntry) => {
    if (!chest) return;
    setFeedback(null);
    const res = addItemToSurvivalInventory(inventory, {
      catalogId: entry.catalogId,
      name: entry.name,
      description: entry.description,
      category: entry.category,
      iconId: entry.iconId,
      baseWidth: entry.baseWidth,
      baseHeight: entry.baseHeight,
      quantity: entry.quantity,
      consumableOnUse: entry.consumableOnUse,
      effect: entry.effect,
    });

    if ("error" in res) {
      setFeedback({
        type: "err",
        text: `Sem espaço contínuo para ${entry.name} (${entry.baseWidth}×${entry.baseHeight}). Reorganize, gire itens na maleta ou use "Posicionar".`,
      });
      return;
    }

    onChangeInventory(res.next);
    setSelectedBriefcaseItemId(res.addedItem.id);
    onCollectChestItem(chest.id, entry.chestItemId);
    if (placingFromChest?.chestItem.chestItemId === entry.chestItemId) {
      setPlacingFromChest(null);
    }
    setFeedback({
      type: "ok",
      text: `${entry.name} guardado na maleta.`,
    });
    onItemCollectedToast?.(`${entry.name} recolhido do baú "${chest.title}".`);
  };

  const handleStoreAll = () => {
    if (!chest) return;
    setFeedback(null);
    let workingInv = inventory;
    let storedCount = 0;
    let failedName: string | null = null;
    const collectedIds: string[] = [];

    for (const entry of chest.items) {
      const res = addItemToSurvivalInventory(workingInv, {
        catalogId: entry.catalogId,
        name: entry.name,
        description: entry.description,
        category: entry.category,
        iconId: entry.iconId,
        baseWidth: entry.baseWidth,
        baseHeight: entry.baseHeight,
        quantity: entry.quantity,
        consumableOnUse: entry.consumableOnUse,
        effect: entry.effect,
      });
      if ("error" in res) {
        failedName = entry.name;
        continue;
      }
      workingInv = res.next;
      storedCount++;
      collectedIds.push(entry.chestItemId);
    }

    if (storedCount > 0) {
      onChangeInventory(workingInv);
      for (const cid of collectedIds) {
        onCollectChestItem(chest.id, cid);
      }
    }

    if (failedName && storedCount === 0) {
      setFeedback({
        type: "err",
        text: "Maleta sem espaço livre suficiente. Reorganize seus itens abaixo ou descarte algo.",
      });
    } else if (failedName) {
      setFeedback({
        type: "err",
        text: `${storedCount} item(ns) guardado(s), mas não houve espaço para "${failedName}".`,
      });
    } else {
      onItemCollectedToast?.(
        `Todos os ${storedCount} itens de "${chest.title}" guardados.`,
      );
    }
  };

  const handleStartManualPlace = (entry: SurvivalChestItemEntry) => {
    setFeedback(null);
    setPlacingFromChest({
      chestItem: entry,
      rotation: 0,
      hoverX: 0,
      hoverY: 0,
    });
  };

  const handleConfirmPlaceAtCell = useCallback((cx: number, cy: number) => {
    if (!chest || !placingFromChest) return;
    const { chestItem, rotation } = placingFromChest;
    const dims = getEffectiveDimensions({
      baseWidth: chestItem.baseWidth,
      baseHeight: chestItem.baseHeight,
      rotation,
    });
    const validation = canPlaceItemInGrid(inventory.grid, inventory.items, {
      x: cx,
      y: cy,
      width: dims.width,
      height: dims.height,
    });
    if (!validation.valid) {
      setPlacingFromChest((prev) =>
        prev ? { ...prev, hoverX: cx, hoverY: cy } : null,
      );
      setFeedback({
        type: "err",
        text:
          validation.reason === "out_of_bounds"
            ? "Posição inválida: o item ultrapassa a borda da maleta."
            : "Posição bloqueada: colisão com outro item na maleta.",
      });
      return;
    }

    const res = addItemToSurvivalInventory(inventory, {
      catalogId: chestItem.catalogId,
      name: chestItem.name,
      description: chestItem.description,
      category: chestItem.category,
      iconId: chestItem.iconId,
      baseWidth: chestItem.baseWidth,
      baseHeight: chestItem.baseHeight,
      quantity: chestItem.quantity,
      consumableOnUse: chestItem.consumableOnUse,
      effect: chestItem.effect,
      preferredX: cx,
      preferredY: cy,
      preferredRotation: rotation,
    });
    if ("error" in res) {
      setFeedback({ type: "err", text: res.error });
      return;
    }

    onChangeInventory(res.next);
    setSelectedBriefcaseItemId(res.addedItem.id);
    onCollectChestItem(chest.id, chestItem.chestItemId);
    setPlacingFromChest(null);
    setFeedback({
      type: "ok",
      text: `${chestItem.name} posicionado em (${cx + 1}, ${cy + 1}).`,
    });
    onItemCollectedToast?.(
      `${chestItem.name} recolhido do baú "${chest.title}".`,
    );
  }, [
    chest,
    inventory,
    onChangeInventory,
    onCollectChestItem,
    onItemCollectedToast,
    placingFromChest,
  ]);

  const placementPreview = (() => {
    if (!placingFromChest) return null;
    const dims = getEffectiveDimensions({
      baseWidth: placingFromChest.chestItem.baseWidth,
      baseHeight: placingFromChest.chestItem.baseHeight,
      rotation: placingFromChest.rotation,
    });
    const validation = canPlaceItemInGrid(inventory.grid, inventory.items, {
      x: placingFromChest.hoverX,
      y: placingFromChest.hoverY,
      width: dims.width,
      height: dims.height,
    });
    return {
      x: placingFromChest.hoverX,
      y: placingFromChest.hoverY,
      width: Math.min(dims.width, inventory.grid.cols - placingFromChest.hoverX),
      height: Math.min(
        dims.height,
        inventory.grid.rows - placingFromChest.hoverY,
      ),
      rawWidth: dims.width,
      rawHeight: dims.height,
      validation,
    };
  })();

  return (
    <AnimatePresence>
      {isOpen && chest && (
        <MotionModalBackdrop
          key="re4-chest-hud-backdrop"
          className="fixed inset-0 z-[375] flex items-end sm:items-center justify-center p-0 sm:p-4 font-mono bg-black/85"
          onClick={onMinimize}
        >
        <MotionSheetPanel
          role="dialog"
          aria-modal="true"
          aria-labelledby="re4-chest-hud-title"
          data-testid="survival-chest-hud-modal"
          className="w-full sm:max-w-5xl max-h-[94dvh] bg-[#09090d] border-t sm:border border-[#3a2626] rounded-none shadow-[0_28px_80px_rgba(0,0,0,0.98)] flex flex-col overflow-hidden"
          style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Barra superior estilo RE4 (dourado envelhecido + vermelho tático) */}
          <div className="h-[3px] w-full bg-gradient-to-r from-[#78350f] via-[#d97706] to-[#991b1b] shrink-0" />

          {/* CABEÇALHO DO BAÚ */}
          <div className="px-4 py-3 bg-[#100e12] border-b border-[#2a2228] flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 bg-[#1c130b] border border-[#b45309]/70 flex items-center justify-center shrink-0">
                <Archive size={20} className="text-[#fbbf24]" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-[#fbbf24]">
                  <span>Baú Encontrado</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#fca5a5] tabular-nums">
                    {chest.items.length}{" "}
                    {chest.items.length === 1 ? "item" : "itens"}
                  </span>
                </div>
                <h2
                  id="re4-chest-hud-title"
                  className="text-sm sm:text-base font-bold text-white uppercase tracking-wider truncate"
                >
                  {chest.title}
                </h2>
                {chest.description && (
                  <p className="text-[11px] text-[#9ca3af] truncate mt-0.5">
                    {chest.description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                data-testid="chest-store-all-btn"
                onClick={handleStoreAll}
                className="btn-menu !min-h-[40px] !py-1.5 !px-3 !border-[#b45309]/70 !text-[#fde68a] flex items-center gap-1.5 text-xs"
              >
                <PackageCheck size={14} />
                <span>Guardar Tudo</span>
              </button>

              <button
                type="button"
                data-testid="chest-minimize-btn"
                onClick={onMinimize}
                className="btn-menu !min-h-[40px] !py-1.5 !px-3 text-xs"
              >
                Minimizar
              </button>

              <button
                type="button"
                data-testid="chest-dismiss-btn"
                onClick={() => {
                  if (!confirmDiscardChest) {
                    setConfirmDiscardChest(true);
                    return;
                  }
                  onDismissChest(chest.id);
                }}
                aria-label="Descartar baú"
                className={`btn-menu !min-h-[40px] !py-1.5 !px-3 flex items-center gap-1.5 text-xs ${
                  confirmDiscardChest
                    ? "!bg-[#7f1d1d] !border-[#ef4444] !text-white"
                    : "!text-[#f87171]"
                }`}
              >
                <Trash2 size={13} />
                <span>
                  {confirmDiscardChest ? "Confirmar Descarte" : "Descartar"}
                </span>
              </button>

              <button
                type="button"
                onClick={onMinimize}
                aria-label="Fechar janela do baú"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#9ca3af] hover:text-white cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {feedback && (
            <div
              role={feedback.type === "err" ? "alert" : "status"}
              data-testid="chest-hud-feedback"
              className={`mx-4 mt-3 px-3 py-2 text-xs border flex items-center justify-between gap-2 shrink-0 ${
                feedback.type === "err"
                  ? "bg-red-950/50 border-red-700/70 text-red-200"
                  : "bg-[#0e1713] border-emerald-700/50 text-emerald-200"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {feedback.type === "err" ? (
                  <AlertTriangle size={14} className="shrink-0 text-red-400" />
                ) : (
                  <CheckCircle2
                    size={14}
                    className="shrink-0 text-emerald-400"
                  />
                )}
                <span className="truncate">{feedback.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-white/60 hover:text-white cursor-pointer shrink-0"
              >
                <X size={13} />
              </button>
            </div>
          )}

          {/* CORPO SPLIT RE4: CONTEÚDO DO BAÚ + MALETA INTERATIVA */}
          <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
            {/* COLUNA ESQUERDA: ITENS NO BAÚ */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between border-b border-[#22222c] pb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#fbbf24]">
                  Conteúdo do Baú
                </span>
                <span className="text-[10px] text-[#8a8b99] tabular-nums">
                  {chest.items.length} restante(s)
                </span>
              </div>

              <div className="flex flex-col gap-2">
                {chest.items.map((entry) => {
                  const meta = SURVIVAL_CATEGORY_META[entry.category];
                  const eff = formatEffectSummary(entry.effect);
                  const isPlacing =
                    placingFromChest?.chestItem.chestItemId === entry.chestItemId;

                  return (
                    <div
                      key={entry.chestItemId}
                      data-testid={`chest-item-card-${entry.chestItemId}`}
                      className={`border p-3 flex flex-col gap-2.5 transition-colors ${
                        isPlacing
                          ? "bg-[#1a130b] border-[#f59e0b]"
                          : "bg-[#0d0d13] border-[#262634]"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="w-12 h-12 shrink-0 border flex items-center justify-center p-1.5"
                          style={{
                            background: meta.tileBg,
                            borderColor: meta.borderColor,
                            color: meta.accentColor,
                          }}
                        >
                          <SurvivalItemIconSvg
                            iconId={entry.iconId}
                            className="w-full h-full"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              {entry.name}
                            </span>
                            <span className="text-[10px] font-bold text-[#fde68a] bg-[#1e1508] border border-[#b45309]/50 px-1.5 py-0.5 tabular-nums shrink-0">
                              {entry.baseWidth}×{entry.baseHeight}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#9ca3af] mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span style={{ color: meta.accentColor }}>
                              {meta.label}
                            </span>
                            {entry.quantity > 1 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-white font-bold">
                                  ×{entry.quantity}
                                </span>
                              </>
                            )}
                            {eff && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-[#e2e8f0]">{eff}</span>
                              </>
                            )}
                          </div>
                          {entry.description && (
                            <p className="text-[11px] text-[#7c7e8e] mt-1 leading-snug">
                              {entry.description}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          data-testid={`chest-take-auto-${entry.chestItemId}`}
                          onClick={() => handleAutoStoreItem(entry)}
                          className="btn-menu !min-h-[38px] !py-1.5 !px-2 text-[11px] flex items-center justify-center gap-1.5"
                        >
                          <PackageCheck size={13} className="text-emerald-400" />
                          <span>Guardar</span>
                        </button>
                        <button
                          type="button"
                          data-testid={`chest-place-manual-${entry.chestItemId}`}
                          onClick={() =>
                            isPlacing
                              ? setPlacingFromChest(null)
                              : handleStartManualPlace(entry)
                          }
                          className={`btn-menu !min-h-[38px] !py-1.5 !px-2 text-[11px] flex items-center justify-center gap-1.5 ${
                            isPlacing
                              ? "!border-[#f59e0b] !text-[#fde68a]"
                              : ""
                          }`}
                        >
                          <Move size={13} />
                          <span>{isPlacing ? "Cancelar" : "Posicionar"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* COLUNA DIREITA: MALETA DO JOGADOR PARA REORGANIZAR E ENCAIXAR */}
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex items-center justify-between border-b border-[#22222c] pb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-widest text-white">
                  Sua Maleta ({occupiedCells}/{totalCells} células)
                </span>
                <span className="text-[10px] text-[#8a8b99]">
                  Reorganize livremente para abrir espaço
                </span>
              </div>

              {placingFromChest && placementPreview ? (
                <div className="flex flex-col gap-2.5">
                  <div
                    data-testid="chest-manual-place-bar"
                    className="bg-[#1b1408] border border-[#d97706] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[#fde68a]">
                      Clique na grade para encaixar{" "}
                      <strong className="text-white">
                        {placingFromChest.chestItem.name}
                      </strong>{" "}
                      ({placementPreview.rawWidth}×{placementPreview.rawHeight})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        data-testid="chest-place-rotate-btn"
                        onClick={rotateIncomingPlacement}
                        className="btn-menu !min-h-[36px] !py-1 !px-2.5 flex items-center gap-1 text-[11px]"
                      >
                        <RotateCw size={12} />
                        <span>Girar 90° (R)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlacingFromChest(null)}
                        className="btn-menu !min-h-[36px] !py-1 !px-2.5 text-[11px]"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>

                  {/* Grade de Posicionamento Direto do Baú */}
                  <div className="relative bg-[#07070b] border border-[#2a2a36] p-1.5">
                    <div
                      data-testid="chest-placement-grid"
                      style={{
                        aspectRatio: `${inventory.grid.cols} / ${inventory.grid.rows}`,
                        contain: "layout paint",
                      }}
                      className="relative w-full overflow-hidden bg-[#0b0b11]"
                    >
                      <ChestPlacementBackdropCells
                        cols={inventory.grid.cols}
                        rows={inventory.grid.rows}
                        onCellHover={handleChestCellHover}
                        onCellClick={handleConfirmPlaceAtCell}
                      />

                      <ChestStaticItemsLayer inventory={inventory} />

                      {/* Outline Verde / Vermelho GPU-composited do item vindo do Baú */}
                      <div
                        data-testid="chest-place-preview"
                        data-valid={
                          placementPreview.validation.valid ? "true" : "false"
                        }
                        style={{
                          left: 0,
                          top: 0,
                          width: `${(Math.max(1, placementPreview.width) / inventory.grid.cols) * 100}%`,
                          height: `${(Math.max(1, placementPreview.height) / inventory.grid.rows) * 100}%`,
                          transform: `translate3d(${(placementPreview.x / Math.max(1, placementPreview.width)) * 100}%, ${(placementPreview.y / Math.max(1, placementPreview.height)) * 100}%, 0)`,
                        }}
                        className={`pointer-events-none absolute z-30 border-2 transition-[transform,border-color,background-color] duration-75 ease-out will-change-transform flex items-center justify-center ${
                          placementPreview.validation.valid
                            ? "border-[#22c55e] bg-[#22c55e]/25 shadow-[0_0_16px_rgba(34,197,94,0.55)]"
                            : "border-[#ef4444] bg-[#ef4444]/30 shadow-[0_0_16px_rgba(239,68,68,0.65)]"
                        }`}
                      >
                        <span
                          className={`text-[10px] font-bold px-1 py-0.5 bg-black/80 ${
                            placementPreview.validation.valid
                              ? "text-[#86efac]"
                              : "text-[#fca5a5]"
                          }`}
                        >
                          {placementPreview.validation.valid
                            ? `${placementPreview.rawWidth}×${placementPreview.rawHeight}`
                            : placementPreview.validation.reason ===
                                "out_of_bounds"
                              ? "Limite"
                              : "Colisão"}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <SurvivalInventoryGrid
                  inventory={inventory}
                  selectedItemId={selectedBriefcaseItemId}
                  onSelectItem={setSelectedBriefcaseItemId}
                  onMoveOrRotateItem={handleBriefcaseMoveOrRotate}
                  onRotateInPlace={handleBriefcaseRotateInPlace}
                  onUseItem={handleBriefcaseUseBlocked}
                  onAdjustQuantity={handleBriefcaseAdjustQty}
                  onRemoveItem={handleBriefcaseRemove}
                  compactMode={false}
                />
              )}
            </div>
          </div>
        </MotionSheetPanel>
      </MotionModalBackdrop>
      )}
    </AnimatePresence>
  );
});
SurvivalChestHudModal.displayName = "SurvivalChestHudModal";
