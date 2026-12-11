import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Move,
  RotateCw,
  Trash2,
  Dices,
  Utensils,
  Droplets,
  Heart,
  Brain,
  Minus,
  Plus,
  X,
} from "lucide-react";
import type {
  ItemRotationDegrees,
  PlacementValidationResult,
  SurvivalInventoryItem,
  SurvivalInventoryState,
} from "../types/survivalInventory";
import {
  SURVIVAL_CATEGORY_META,
  canPlaceItemInGrid,
  formatEffectSummary,
  getEffectiveDimensions,
  getNextRotation,
} from "../utils/survivalInventory";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";

export interface SurvivalInventoryGridProps {
  inventory: SurvivalInventoryState;
  selectedItemId: string | null;
  onSelectItem: (itemId: string | null) => void;
  onMoveOrRotateItem: (
    itemId: string,
    targetX: number,
    targetY: number,
    targetRotation: ItemRotationDegrees,
  ) => { ok: boolean; reason?: "out_of_bounds" | "collision" };
  onRotateInPlace: (
    itemId: string,
  ) => { ok: boolean; validation?: PlacementValidationResult };
  onUseItem: (item: SurvivalInventoryItem) => void;
  onAdjustQuantity: (itemId: string, nextQty: number) => void;
  onRemoveItem: (itemId: string) => void;
  compactMode?: boolean;
}

interface DragSession {
  item: SurvivalInventoryItem;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  grabOffsetCols: number;
  grabOffsetRows: number;
  active: boolean;
  targetX: number;
  targetY: number;
  rotation: ItemRotationDegrees;
  validation: PlacementValidationResult;
}

interface PlaceModeState {
  itemId: string;
  hoverX: number;
  hoverY: number;
  rotation: ItemRotationDegrees;
}

interface InvalidFlashOverlay {
  x: number;
  y: number;
  width: number;
  height: number;
  reason: "out_of_bounds" | "collision";
  collidingIds: string[];
  message: string;
}

interface InventoryBackdropCellsProps {
  cols: number;
  rows: number;
  isPlaceMode: boolean;
  onCellEnter: (cx: number, cy: number) => void;
  onCellClick: (cx: number, cy: number) => void;
}

const InventoryBackdropCells = React.memo<InventoryBackdropCellsProps>(
  ({ cols, rows, isPlaceMode, onCellEnter, onCellClick }) => {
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
              data-testid={`inv-cell-${cx}-${cy}`}
              aria-label={`Célula ${cx + 1},${cy + 1}`}
              onPointerEnter={isPlaceMode ? () => onCellEnter(cx, cy) : undefined}
              onClick={isPlaceMode ? () => onCellClick(cx, cy) : undefined}
              className="border border-[#1d1d27]/80 bg-[#0b0b10] hover:bg-[#13131c] transition-colors duration-100 p-0 m-0 cursor-default focus-visible:outline-none focus-visible:bg-[#191520]"
              style={{ touchAction: isPlaceMode ? "none" : "pan-y" }}
            />
          );
        })}
      </div>
    );
  },
);
InventoryBackdropCells.displayName = "InventoryBackdropCells";

interface InventoryItemTileProps {
  item: SurvivalInventoryItem;
  gridCols: number;
  gridRows: number;
  compactMode: boolean;
  isSelected: boolean;
  isDraggingThis: boolean;
  isColliding: boolean;
  onPointerDown: (
    e: React.PointerEvent<HTMLDivElement>,
    item: SurvivalInventoryItem,
  ) => void;
  onToggleKeyboardSelect: (item: SurvivalInventoryItem, isSelected: boolean) => void;
}

const InventoryItemTile = React.memo<InventoryItemTileProps>(
  ({
    item,
    gridCols,
    gridRows,
    compactMode,
    isSelected,
    isDraggingThis,
    isColliding,
    onPointerDown,
    onToggleKeyboardSelect,
  }) => {
    const eff = getEffectiveDimensions(item);
    const meta = SURVIVAL_CATEGORY_META[item.category];
    const isSmall = eff.width === 1 && eff.height === 1;
    const isWideSingleRow = eff.width >= 2 && eff.height === 1;

    return (
      <div
        role="button"
        tabIndex={0}
        data-testid={`inv-item-${item.id}`}
        data-item-x={item.x}
        data-item-y={item.y}
        data-item-w={eff.width}
        data-item-h={eff.height}
        data-item-rotation={item.rotation}
        aria-label={`${item.name} (${eff.width}×${eff.height}) na posição ${item.x + 1},${item.y + 1}`}
        aria-pressed={isSelected}
        onPointerDown={(e) => onPointerDown(e, item)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggleKeyboardSelect(item, isSelected);
          }
        }}
        style={{
          left: `${(item.x / gridCols) * 100}%`,
          top: `${(item.y / gridRows) * 100}%`,
          width: `${(eff.width / gridCols) * 100}%`,
          height: `${(eff.height / gridRows) * 100}%`,
          touchAction: "none",
          contain: "layout style paint",
          willChange: isDraggingThis || isSelected ? "opacity, transform" : "auto",
          background: meta.tileBg,
          borderColor: isColliding
            ? "#ef4444"
            : isSelected
              ? "#f87171"
              : meta.borderColor,
        }}
        className={`group absolute p-[2px] border transition-[opacity,box-shadow,border-color] duration-150 ease-out cursor-grab active:cursor-grabbing overflow-hidden ${
          isDraggingThis
            ? "opacity-30 z-10"
            : isSelected
              ? "z-20 shadow-[0_0_12px_rgba(181,42,48,0.65)] ring-1 ring-white/35"
              : "z-10 hover:brightness-115"
        } ${isColliding ? "ring-2 ring-red-500 animate-pulse" : ""}`}
      >
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-black/20">
          {/* Ícone SVG rotacionado de acordo com a orientação do item */}
          <div
            className="flex items-center justify-center pointer-events-none transition-transform duration-150 ease-out"
            style={{
              color: meta.accentColor,
              width: isWideSingleRow
                ? "62%"
                : item.rotation === 90 || item.rotation === 270
                  ? "76%"
                  : "80%",
              height: isWideSingleRow
                ? "62%"
                : item.rotation === 90 || item.rotation === 270
                  ? "76%"
                  : "80%",
              transform: `translate3d(0, ${isWideSingleRow ? "-6px" : "0px"}, 0) rotate(${item.rotation}deg)`,
            }}
          >
            <SurvivalItemIconSvg
              iconId={item.iconId}
              className="w-full h-full max-w-full max-h-full"
            />
          </div>

          {/* Dimensões no canto superior esquerdo (quando maior que 1x1 ou em modo ampliado) */}
          {(!isSmall || !compactMode) && (
            <span className="absolute top-0.5 left-1 text-[8px] sm:text-[9px] font-mono leading-none text-white/60 tabular-nums pointer-events-none">
              {eff.width}×{eff.height}
            </span>
          )}

          {/* Quantidade no canto inferior direito */}
          {item.quantity > 1 && (
            <span className="absolute bottom-0.5 right-1 text-[9px] sm:text-[10px] font-mono font-bold leading-none text-white bg-black/75 px-1 py-0.5 border border-white/15 tabular-nums pointer-events-none">
              ×{item.quantity}
            </span>
          )}

          {/* Nome curto para itens com 2+ células de largura */}
          {eff.width >= 2 && (
            <span className="absolute bottom-0.5 left-1 right-2 sm:right-6 text-[8px] sm:text-[9px] font-mono leading-none text-[#e2e8f0]/95 truncate pointer-events-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
              {item.name}
            </span>
          )}
        </div>
      </div>
    );
  },
);
InventoryItemTile.displayName = "InventoryItemTile";

export const SurvivalInventoryGrid: React.FC<SurvivalInventoryGridProps> = React.memo(({
  inventory,
  selectedItemId,
  onSelectItem,
  onMoveOrRotateItem,
  onRotateInPlace,
  onUseItem,
  onAdjustQuantity,
  onRemoveItem,
  compactMode = true,
}) => {
  const { grid, items } = inventory;
  const gridRef = useRef<HTMLDivElement | null>(null);
  const gridRectRef = useRef<DOMRect | null>(null);
  const dragRef = useRef<DragSession | null>(null);
  const selectedItemIdRef = useRef<string | null>(selectedItemId);
  selectedItemIdRef.current = selectedItemId;

  const [dragState, setDragState] = useState<DragSession | null>(null);
  const [placeMode, setPlaceMode] = useState<PlaceModeState | null>(null);
  const [invalidFlash, setInvalidFlash] = useState<InvalidFlashOverlay | null>(
    null,
  );
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const selectedItem = items.find((it) => it.id === selectedItemId) ?? null;

  useEffect(() => {
    if (selectedItemId && !selectedItem) {
      onSelectItem(null);
    }
    if (placeMode && !items.some((it) => it.id === placeMode.itemId)) {
      setPlaceMode(null);
    }
  }, [selectedItemId, selectedItem, items, placeMode, onSelectItem]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const triggerInvalidFlash = useCallback(
    (overlay: InvalidFlashOverlay) => {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      setInvalidFlash(overlay);
      flashTimerRef.current = window.setTimeout(() => {
        setInvalidFlash(null);
      }, 1800);
    },
    [],
  );

  const evaluateCandidate = useCallback(
    (
      item: SurvivalInventoryItem,
      targetX: number,
      targetY: number,
      rotation: ItemRotationDegrees,
    ): PlacementValidationResult => {
      const dims = getEffectiveDimensions({
        baseWidth: item.baseWidth,
        baseHeight: item.baseHeight,
        rotation,
      });
      return canPlaceItemInGrid(
        grid,
        items,
        {
          x: targetX,
          y: targetY,
          width: dims.width,
          height: dims.height,
        },
        item.id,
      );
    },
    [grid, items],
  );

  const computeCellFromPointer = useCallback(
    (
      clientX: number,
      clientY: number,
      grabOffsetCols: number,
      grabOffsetRows: number,
    ): { x: number; y: number } => {
      const rect = gridRectRef.current ?? gridRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      const cellW = rect.width / grid.cols;
      const cellH = rect.height / grid.rows;
      const relCols = (clientX - rect.left) / cellW;
      const relRows = (clientY - rect.top) / cellH;
      return {
        x: Math.round(relCols - grabOffsetCols),
        y: Math.round(relRows - grabOffsetRows),
      };
    },
    [grid.cols, grid.rows],
  );

  const rotateActiveDrag = useCallback(() => {
    const cur = dragRef.current;
    if (!cur) return;
    const nextRot = getNextRotation(cur.rotation, true);
    const oldDims = getEffectiveDimensions({
      baseWidth: cur.item.baseWidth,
      baseHeight: cur.item.baseHeight,
      rotation: cur.rotation,
    });
    const newDims = getEffectiveDimensions({
      baseWidth: cur.item.baseWidth,
      baseHeight: cur.item.baseHeight,
      rotation: nextRot,
    });
    // Ajusta o offset proporcionalmente para manter o cursor próximo do centro
    const nextOffsetCols =
      cur.grabOffsetCols * (newDims.width / Math.max(1, oldDims.width));
    const nextOffsetRows =
      cur.grabOffsetRows * (newDims.height / Math.max(1, oldDims.height));

    const nextValidation = evaluateCandidate(
      cur.item,
      cur.targetX,
      cur.targetY,
      nextRot,
    );
    const updated: DragSession = {
      ...cur,
      active: true,
      rotation: nextRot,
      grabOffsetCols: nextOffsetCols,
      grabOffsetRows: nextOffsetRows,
      validation: nextValidation,
    };
    dragRef.current = updated;
    setDragState(updated);
  }, [evaluateCandidate]);

  const handleRotateSelected = useCallback(
    (item: SurvivalInventoryItem) => {
      if (placeMode && placeMode.itemId === item.id) {
        setPlaceMode((prev) =>
          prev ? { ...prev, rotation: getNextRotation(prev.rotation, true) } : null,
        );
        return;
      }

      const res = onRotateInPlace(item.id);
      if (!res.ok && res.validation) {
        const nextRot = getNextRotation(item.rotation, true);
        const nextDims = getEffectiveDimensions({
          baseWidth: item.baseWidth,
          baseHeight: item.baseHeight,
          rotation: nextRot,
        });
        triggerInvalidFlash({
          x: item.x,
          y: item.y,
          width: Math.min(nextDims.width, grid.cols - item.x),
          height: Math.min(nextDims.height, grid.rows - item.y),
          reason: res.validation.reason ?? "collision",
          collidingIds: res.validation.collidingIds,
          message:
            res.validation.reason === "out_of_bounds"
              ? "Sem espaço para girar 90° nesta borda. Mova o item antes de rotacionar."
              : "Rotação 90° bloqueada: colisão com outro item adjacente.",
        });
      }
    },
    [grid.cols, grid.rows, onRotateInPlace, placeMode, triggerInvalidFlash],
  );

  const handleItemPointerDown = useCallback(
    (
      e: React.PointerEvent<HTMLDivElement>,
      item: SurvivalInventoryItem,
    ) => {
      if (e.button === 2) {
        // Clique direito em um item selecionado ou durante drag rotaciona 90°
        e.preventDefault();
        if (dragRef.current?.active) {
          rotateActiveDrag();
        } else {
          onSelectItem(item.id);
          handleRotateSelected(item);
        }
        return;
      }
      if (e.button !== 0 && e.pointerType === "mouse") return;
      setPlaceMode((prev) => (prev && prev.itemId !== item.id ? null : prev));

      const gridEl = gridRef.current;
      if (!gridEl) return;
      const rect = gridEl.getBoundingClientRect();
      gridRectRef.current = rect;
      const cellW = rect.width / grid.cols;
      const cellH = rect.height / grid.rows;
      const relCols = (e.clientX - rect.left) / cellW;
      const relRows = (e.clientY - rect.top) / cellH;

      const session: DragSession = {
        item,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        grabOffsetCols: Math.max(0, relCols - item.x),
        grabOffsetRows: Math.max(0, relRows - item.y),
        active: false,
        targetX: item.x,
        targetY: item.y,
        rotation: item.rotation,
        validation: { valid: true, collidingIds: [] },
      };

      dragRef.current = session;
    },
    [grid.cols, grid.rows, handleRotateSelected, onSelectItem, rotateActiveDrag],
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;

      const dist = Math.hypot(
        e.clientX - cur.startClientX,
        e.clientY - cur.startClientY,
      );
      if (!cur.active && dist < 5) {
        return;
      }

      const pos = computeCellFromPointer(
        e.clientX,
        e.clientY,
        cur.grabOffsetCols,
        cur.grabOffsetRows,
      );

      // Evita re-renders a 60-120Hz enquanto o ponteiro permanece na mesma célula
      if (cur.active && pos.x === cur.targetX && pos.y === cur.targetY) {
        return;
      }

      const validation = evaluateCandidate(cur.item, pos.x, pos.y, cur.rotation);
      const nextSession: DragSession = {
        ...cur,
        active: true,
        targetX: pos.x,
        targetY: pos.y,
        validation,
      };
      dragRef.current = nextSession;
      setDragState(nextSession);
    };

    const finishDrag = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur || cur.pointerId !== e.pointerId) return;
      dragRef.current = null;
      gridRectRef.current = null;
      setDragState(null);

      if (!cur.active) {
        // Foi um toque/clique simples -> alterna seleção do item
        setConfirmRemoveId(null);
        if (selectedItemIdRef.current === cur.item.id) {
          setPlaceMode((prev) => (prev?.itemId === cur.item.id ? null : prev));
          onSelectItem(null);
        } else {
          onSelectItem(cur.item.id);
        }
        return;
      }

      onSelectItem(cur.item.id);

      if (cur.validation.valid) {
        onMoveOrRotateItem(
          cur.item.id,
          cur.targetX,
          cur.targetY,
          cur.rotation,
        );
      } else {
        const dims = getEffectiveDimensions({
          baseWidth: cur.item.baseWidth,
          baseHeight: cur.item.baseHeight,
          rotation: cur.rotation,
        });
        const clampedX = Math.max(
          0,
          Math.min(grid.cols - Math.min(dims.width, grid.cols), cur.targetX),
        );
        const clampedY = Math.max(
          0,
          Math.min(grid.rows - Math.min(dims.height, grid.rows), cur.targetY),
        );
        triggerInvalidFlash({
          x: clampedX,
          y: clampedY,
          width: Math.min(dims.width, grid.cols - clampedX),
          height: Math.min(dims.height, grid.rows - clampedY),
          reason: cur.validation.reason ?? "collision",
          collidingIds: cur.validation.collidingIds,
          message:
            cur.validation.reason === "out_of_bounds"
              ? "Movimento bloqueado: o item ultrapassou os limites da grade."
              : "Movimento bloqueado: colisão com outro item na grade.",
        });
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [
    computeCellFromPointer,
    evaluateCandidate,
    grid.cols,
    grid.rows,
    onMoveOrRotateItem,
    onSelectItem,
    triggerInvalidFlash,
  ]);

  const handleToggleKeyboardSelect = useCallback(
    (item: SurvivalInventoryItem, isSelected: boolean) => {
      setConfirmRemoveId(null);
      if (isSelected) {
        setPlaceMode((prev) => (prev?.itemId === item.id ? null : prev));
        onSelectItem(null);
      } else {
        onSelectItem(item.id);
      }
    },
    [onSelectItem],
  );

  // Atalho de teclado `R` para rotacionar durante drag ou quando um item estiver selecionado
  useEffect(() => {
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
        if (dragRef.current?.active) {
          e.preventDefault();
          rotateActiveDrag();
        } else if (selectedItem) {
          e.preventDefault();
          handleRotateSelected(selectedItem);
        }
      } else if (e.key === "Escape") {
        if (placeMode) setPlaceMode(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRotateSelected, placeMode, rotateActiveDrag, selectedItem]);

  // Calcula preview ativo (seja por drag-and-drop ou por Modo Mover por toque/clique)
  const activePreview = (() => {
    if (dragState?.active) {
      const dims = getEffectiveDimensions({
        baseWidth: dragState.item.baseWidth,
        baseHeight: dragState.item.baseHeight,
        rotation: dragState.rotation,
      });
      const clampedX = Math.max(0, Math.min(grid.cols - 1, dragState.targetX));
      const clampedY = Math.max(0, Math.min(grid.rows - 1, dragState.targetY));
      return {
        itemId: dragState.item.id,
        x: dragState.validation.valid ? dragState.targetX : clampedX,
        y: dragState.validation.valid ? dragState.targetY : clampedY,
        width: dragState.validation.valid
          ? dims.width
          : Math.min(dims.width, grid.cols - clampedX),
        height: dragState.validation.valid
          ? dims.height
          : Math.min(dims.height, grid.rows - clampedY),
        rotation: dragState.rotation,
        validation: dragState.validation,
      };
    }

    if (placeMode) {
      const pmItem = items.find((it) => it.id === placeMode.itemId);
      if (!pmItem) return null;
      const dims = getEffectiveDimensions({
        baseWidth: pmItem.baseWidth,
        baseHeight: pmItem.baseHeight,
        rotation: placeMode.rotation,
      });
      const validation = evaluateCandidate(
        pmItem,
        placeMode.hoverX,
        placeMode.hoverY,
        placeMode.rotation,
      );
      return {
        itemId: pmItem.id,
        x: placeMode.hoverX,
        y: placeMode.hoverY,
        width: Math.min(dims.width, Math.max(1, grid.cols - placeMode.hoverX)),
        height: Math.min(dims.height, Math.max(1, grid.rows - placeMode.hoverY)),
        rotation: placeMode.rotation,
        validation,
      };
    }

    return null;
  })();

  const collidingIdSet = new Set<string>([
    ...(activePreview && !activePreview.validation.valid
      ? activePreview.validation.collidingIds
      : []),
    ...(invalidFlash ? invalidFlash.collidingIds : []),
  ]);

  const handleCellEnter = useCallback((cx: number, cy: number) => {
    setPlaceMode((prev) =>
      prev && (prev.hoverX !== cx || prev.hoverY !== cy)
        ? { ...prev, hoverX: cx, hoverY: cy }
        : prev,
    );
  }, []);

  const handleCellInteraction = useCallback(
    (cx: number, cy: number) => {
      if (!placeMode) return;
      const pmItem = items.find((it) => it.id === placeMode.itemId);
      if (!pmItem) {
        setPlaceMode(null);
        return;
      }
      const check = evaluateCandidate(pmItem, cx, cy, placeMode.rotation);
      if (check.valid) {
        onMoveOrRotateItem(pmItem.id, cx, cy, placeMode.rotation);
        setPlaceMode(null);
      } else {
        setPlaceMode((prev) =>
          prev && (prev.hoverX !== cx || prev.hoverY !== cy)
            ? { ...prev, hoverX: cx, hoverY: cy }
            : prev,
        );
        const dims = getEffectiveDimensions({
          baseWidth: pmItem.baseWidth,
          baseHeight: pmItem.baseHeight,
          rotation: placeMode.rotation,
        });
        triggerInvalidFlash({
          x: cx,
          y: cy,
          width: Math.min(dims.width, grid.cols - cx),
          height: Math.min(dims.height, grid.rows - cy),
          reason: check.reason ?? "collision",
          collidingIds: check.collidingIds,
          message:
            check.reason === "out_of_bounds"
              ? "Espaço insuficiente: o item ultrapassa a borda da grade."
              : "Posição ocupada por outro item.",
        });
      }
    },
    [
      evaluateCandidate,
      grid.cols,
      grid.rows,
      items,
      onMoveOrRotateItem,
      placeMode,
      triggerInvalidFlash,
    ],
  );

  const renderContextActionIcon = (item: SurvivalInventoryItem) => {
    switch (item.effect.type) {
      case "restore_hunger":
      case "restore_hunger_thirst":
        return <Utensils size={14} className="text-[#fb923c]" />;
      case "restore_thirst":
        return <Droplets size={14} className="text-[#7dd3fc]" />;
      case "heal_hp":
        return <Heart size={14} className="text-[#f87171]" />;
      case "restore_sm":
        return <Brain size={14} className="text-[#c084fc]" />;
      case "roll_formula":
        return <Dices size={14} className="text-[#f87171]" />;
      default:
        return null;
    }
  };

  const renderContextActionLabel = (item: SurvivalInventoryItem): string | null => {
    switch (item.effect.type) {
      case "restore_hunger":
        return `Consumir (+${item.effect.amount} Fome)`;
      case "restore_thirst":
        return `Beber (+${item.effect.amount} Sede)`;
      case "restore_hunger_thirst":
        return `Consumir (+${item.effect.hunger} Fome · +${item.effect.thirst} Sede)`;
      case "heal_hp":
        return `Aplicar (+${item.effect.amount} HP)`;
      case "restore_sm":
        return `Usar (+${item.effect.amount} SM)`;
      case "roll_formula":
        return `Rolar ${item.effect.formula}`;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-3 select-none">
      {/* Barra de aviso quando em Modo Mover (ideal para toque no celular ou teclado) */}
      {placeMode && (
        <div
          data-testid="survival-place-mode-bar"
          className="bg-[#160b0e] border border-[#8f171c] px-2.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
        >
          <span className="text-[#fca5a5]">
            Toque em uma célula verde para posicionar ·{" "}
            <strong className="text-white">
              {items.find((i) => i.id === placeMode.itemId)?.name}
            </strong>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPlaceMode((prev) =>
                  prev
                    ? { ...prev, rotation: getNextRotation(prev.rotation, true) }
                    : null,
                )
              }
              className="btn-menu !min-h-[34px] !py-1 !px-2.5 flex items-center gap-1 text-[11px]"
            >
              <RotateCw size={12} />
              <span>Girar 90°</span>
            </button>
            <button
              type="button"
              onClick={() => setPlaceMode(null)}
              className="btn-menu !min-h-[34px] !py-1 !px-2.5 flex items-center gap-1 text-[11px]"
            >
              <X size={12} />
              <span>Cancelar</span>
            </button>
          </div>
        </div>
      )}

      {/* GRADE ESPACIAL RESIDENT EVIL 4 */}
      <div className="relative bg-[#07070b] border border-[#2a2a36] p-1.5 shadow-[inset_0_2px_14px_rgba(0,0,0,0.9)]">
        <div
          ref={gridRef}
          data-testid="survival-inventory-grid"
          data-grid-cols={grid.cols}
          data-grid-rows={grid.rows}
          onContextMenu={(e) => {
            if (dragRef.current?.active) {
              e.preventDefault();
              rotateActiveDrag();
            }
          }}
          style={{
            aspectRatio: `${grid.cols} / ${grid.rows}`,
            touchAction: placeMode ? "none" : "pan-y",
            contain: "layout paint",
          }}
          className="relative w-full overflow-hidden bg-[#0b0b11]"
        >
          {/* Células de fundo memoizadas (não re-renderizam durante arraste ou seleção) */}
          <InventoryBackdropCells
            cols={grid.cols}
            rows={grid.rows}
            isPlaceMode={Boolean(placeMode)}
            onCellEnter={handleCellEnter}
            onCellClick={handleCellInteraction}
          />

          {/* Camada de Itens Posicionados (cada tile memoizado individualmente) */}
          {items.map((item) => (
            <InventoryItemTile
              key={item.id}
              item={item}
              gridCols={grid.cols}
              gridRows={grid.rows}
              compactMode={compactMode}
              isSelected={selectedItemId === item.id}
              isDraggingThis={Boolean(
                dragState?.active && dragState.item.id === item.id,
              )}
              isColliding={collidingIdSet.has(item.id)}
              onPointerDown={handleItemPointerDown}
              onToggleKeyboardSelect={handleToggleKeyboardSelect}
            />
          ))}

          {/* Ghost Preview Dinâmico GPU-composited (Outline Verde = Válido / Outline Vermelho = Inválido) */}
          {activePreview && (
            <div
              data-testid="survival-drag-preview"
              data-valid={activePreview.validation.valid ? "true" : "false"}
              data-reason={activePreview.validation.reason ?? "ok"}
              style={{
                left: 0,
                top: 0,
                width: `${(activePreview.width / grid.cols) * 100}%`,
                height: `${(activePreview.height / grid.rows) * 100}%`,
                transform: `translate3d(${(activePreview.x / Math.max(1, activePreview.width)) * 100}%, ${(activePreview.y / Math.max(1, activePreview.height)) * 100}%, 0)`,
              }}
              className={`pointer-events-none absolute z-30 border-2 transition-[transform,border-color,background-color] duration-75 ease-out will-change-transform flex items-center justify-center ${
                activePreview.validation.valid
                  ? "border-[#22c55e] bg-[#22c55e]/22 shadow-[0_0_16px_rgba(34,197,94,0.55)]"
                  : "border-[#ef4444] bg-[#ef4444]/28 shadow-[0_0_16px_rgba(239,68,68,0.6)]"
              }`}
            >
              <span
                className={`text-[9px] font-mono font-bold uppercase tracking-wider px-1 py-0.5 bg-black/80 ${
                  activePreview.validation.valid
                    ? "text-[#86efac]"
                    : "text-[#fca5a5]"
                }`}
              >
                {activePreview.validation.valid
                  ? `${activePreview.width}×${activePreview.height}`
                  : activePreview.validation.reason === "out_of_bounds"
                    ? "Limite"
                    : "Colisão"}
              </span>
            </div>
          )}

          {/* Flash de Outline Vermelho quando rotação ou posicionamento inválido ocorre */}
          {invalidFlash && !activePreview && (
            <div
              data-testid="survival-invalid-flash"
              style={{
                left: 0,
                top: 0,
                width: `${(invalidFlash.width / grid.cols) * 100}%`,
                height: `${(invalidFlash.height / grid.rows) * 100}%`,
                transform: `translate3d(${(invalidFlash.x / Math.max(1, invalidFlash.width)) * 100}%, ${(invalidFlash.y / Math.max(1, invalidFlash.height)) * 100}%, 0)`,
              }}
              className="pointer-events-none absolute z-30 border-2 border-[#ef4444] bg-[#ef4444]/30 shadow-[0_0_18px_rgba(239,68,68,0.75)] will-change-transform"
            />
          )}
        </div>
      </div>

      {/* Feedback de operação inválida */}
      {invalidFlash && (
        <div
          role="alert"
          data-testid="survival-invalid-message"
          className="px-2.5 py-2 bg-red-950/50 border border-red-600/70 text-red-200 text-xs font-mono flex items-center gap-2"
        >
          <AlertTriangle size={14} className="shrink-0 text-red-400" />
          <span>{invalidFlash.message}</span>
        </div>
      )}

      {/* PAINEL INSPETOR DO ITEM SELECIONADO */}
      {selectedItem && (
        <div
          data-testid="survival-item-inspector"
          className="bg-[#0b0b10]/95 border border-[#2f2f3c] p-3 flex flex-col gap-2.5 font-mono"
        >
          {(() => {
            const eff = getEffectiveDimensions(selectedItem);
            const meta = SURVIVAL_CATEGORY_META[selectedItem.category];
            const effectText = formatEffectSummary(selectedItem.effect);
            const actionLabel = renderContextActionLabel(selectedItem);
            const actionIcon = renderContextActionIcon(selectedItem);

            return (
              <>
                <div className="flex items-start justify-between gap-2.5 border-b border-white/10 pb-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 shrink-0 border flex items-center justify-center p-1.5"
                      style={{
                        background: meta.tileBg,
                        borderColor: meta.borderColor,
                        color: meta.accentColor,
                      }}
                    >
                      <SurvivalItemIconSvg
                        iconId={selectedItem.iconId}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0">
                      <h4
                        data-testid="inspector-item-name"
                        className="text-sm font-bold text-white truncate leading-tight"
                      >
                        {selectedItem.name}
                      </h4>
                      <div
                        data-testid="inspector-item-meta"
                        className="text-[11px] text-[#9a9cad] mt-0.5 flex items-center gap-1.5 flex-wrap tabular-nums"
                      >
                        <span style={{ color: meta.accentColor }}>
                          {meta.label}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {eff.width}×{eff.height} ({eff.width * eff.height} cél.)
                        </span>
                        {effectText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-white">{effectText}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Controle de Quantidade */}
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onAdjustQuantity(selectedItem.id, selectedItem.quantity - 1)
                      }
                      aria-label="Diminuir quantidade"
                      disabled={selectedItem.quantity <= 1}
                      className="w-8 h-8 bg-[#12121a] hover:bg-[#1d1d28] disabled:opacity-35 border border-[#2c2c38] text-white flex items-center justify-center cursor-pointer touch-manipulation"
                    >
                      <Minus size={12} />
                    </button>
                    <span
                      data-testid="inspector-item-qty"
                      className="min-w-[26px] text-center text-xs font-bold text-white tabular-nums"
                    >
                      ×{selectedItem.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onAdjustQuantity(selectedItem.id, selectedItem.quantity + 1)
                      }
                      aria-label="Aumentar quantidade"
                      className="w-8 h-8 bg-[#12121a] hover:bg-[#1d1d28] border border-[#2c2c38] text-white flex items-center justify-center cursor-pointer touch-manipulation"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                </div>

                <p
                  data-testid="inspector-item-desc"
                  className="text-xs text-[#b8bac8] leading-relaxed"
                >
                  {selectedItem.description || "Sem observações adicionais registradas."}
                </p>

                {/* Botões de Ação com o estilo exato da ficha (.btn-menu) */}
                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  {actionLabel && (
                    <button
                      type="button"
                      data-testid="inspector-use-btn"
                      onClick={() => onUseItem(selectedItem)}
                      className="btn-menu col-span-2 !min-h-[44px] !py-2 !px-3 flex items-center justify-center gap-2 text-xs"
                    >
                      {actionIcon}
                      <span>{actionLabel}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="inspector-rotate-btn"
                    onClick={() => handleRotateSelected(selectedItem)}
                    className="btn-menu !min-h-[44px] !py-2 !px-3 flex items-center justify-center gap-1.5 text-xs"
                  >
                    <RotateCw size={13} />
                    <span>Girar 90°</span>
                  </button>

                  <button
                    type="button"
                    data-testid="inspector-move-btn"
                    onClick={() =>
                      setPlaceMode((prev) =>
                        prev?.itemId === selectedItem.id
                          ? null
                          : {
                              itemId: selectedItem.id,
                              hoverX: selectedItem.x,
                              hoverY: selectedItem.y,
                              rotation: selectedItem.rotation,
                            },
                      )
                    }
                    className="btn-menu !min-h-[44px] !py-2 !px-3 flex items-center justify-center gap-1.5 text-xs"
                  >
                    <Move size={13} />
                    <span>
                      {placeMode?.itemId === selectedItem.id
                        ? "Movendo..."
                        : "Mover"}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="inspector-remove-btn"
                    onClick={() => {
                      if (confirmRemoveId !== selectedItem.id) {
                        setConfirmRemoveId(selectedItem.id);
                        return;
                      }
                      setConfirmRemoveId(null);
                      setPlaceMode(null);
                      onRemoveItem(selectedItem.id);
                    }}
                    className="btn-menu col-span-2 !min-h-[44px] !py-2 !px-3 flex items-center justify-center gap-1.5 text-xs"
                    style={{
                      color:
                        confirmRemoveId === selectedItem.id
                          ? "#fecaca"
                          : "#f87171",
                      borderColor:
                        confirmRemoveId === selectedItem.id
                          ? "rgba(239, 68, 68, 0.85)"
                          : undefined,
                    }}
                  >
                    <Trash2 size={13} />
                    <span>
                      {confirmRemoveId === selectedItem.id
                        ? "Confirmar Remoção da Maleta"
                        : "Remover Item"}
                    </span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
});
SurvivalInventoryGrid.displayName = "SurvivalInventoryGrid";
