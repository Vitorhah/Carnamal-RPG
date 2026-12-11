import React, { useMemo, useRef, useState } from "react";
import {
  TransformComponent,
  TransformWrapper,
  type ReactZoomPanPinchRef,
} from "react-zoom-pan-pinch";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpRight,
  BedDouble,
  Building2,
  Check,
  CheckCircle2,
  Coffee,
  Cross,
  Crosshair,
  Droplets,
  Flame,
  Loader2,
  Lock,
  Minus,
  Plus,
  Shield,
  Snowflake,
  Unlock,
  X,
} from "lucide-react";
import type {
  BaseSharedState,
  BaseSkillNodeDefinition,
  BaseSkillSubcategoryId,
  BaseStateActionResult,
} from "../types/baseSystem";
import {
  BASE_FIREPLACE_NODE_ID,
  BASE_ROOT_NODE_ID,
  BASE_SKILL_TREE_NODES,
  BASE_TREE_CANVAS_HEIGHT,
  BASE_TREE_CANVAS_WIDTH,
  evaluateBaseNodeEligibility,
  getBaseFridgeCapacity,
  getBaseFridgeLevel,
  getBaseSkillNodeById,
  getBaseWaterFilterLevel,
  getBaseWaterFilterMaxBottles,
  getMinutesUntilNextWaterBatch,
  isBaseHeated,
} from "../utils/baseSystem";
import { formatDurationPt } from "../utils/dayCycle";
import { CLINICAL_EASE } from "./MotionPrimitives";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";

export interface BaseSkillTreeProps {
  baseState: BaseSharedState;
  isSaving: boolean;
  syncError: string | null;
  onUnlockNode: (nodeId: string) => Promise<BaseStateActionResult>;
  onOpenDeposit: () => void;
  onToggleFireplace: (lit: boolean) => Promise<BaseStateActionResult>;
  onCollectWater: () => Promise<BaseStateActionResult>;
  onOpenFridge: () => void;
}

const NODE_WIDTH = 186;
const NODE_HEIGHT = 90;
const ROOT_WIDTH = 212;
const ROOT_HEIGHT = 98;

function renderSubcategoryIcon(
  subcategory: BaseSkillSubcategoryId,
  size: number = 13,
  className: string = "shrink-0",
) {
  switch (subcategory) {
    case "nucleo":
      return <Building2 size={size} className={className} />;
    case "lareira":
      return <Flame size={size} className={className} />;
    case "geladeira":
      return <Snowflake size={size} className={className} />;
    case "filtro_barro":
      return <Droplets size={size} className={className} />;
    case "dormitorios":
      return <BedDouble size={size} className={className} />;
    case "convivio":
      return <Coffee size={size} className={className} />;
    case "enfermaria":
      return <Cross size={size} className={className} />;
    case "reforco_parede":
      return <Shield size={size} className={className} />;
    case "armadilhas":
      return <AlertOctagon size={size} className={className} />;
  }
}

function getInitialScale(): number {
  if (typeof window === "undefined") return 0.8;
  if (window.innerWidth < 480) return 0.5;
  if (window.innerWidth < 768) return 0.62;
  return 0.8;
}

export const BaseSkillTree: React.FC<BaseSkillTreeProps> = ({
  baseState,
  isSaving,
  syncError,
  onUnlockNode,
  onOpenDeposit,
  onToggleFireplace,
  onCollectWater,
  onOpenFridge,
}) => {
  const transformRef = useRef<ReactZoomPanPinchRef | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const draggedRef = useRef(false);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    BASE_ROOT_NODE_ID,
  );
  const [zoomPercent, setZoomPercent] = useState<number>(() =>
    Math.round(getInitialScale() * 100),
  );
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const unlockedSet = useMemo(
    () => new Set(baseState.unlockedNodeIds),
    [baseState.unlockedNodeIds],
  );

  const edges = useMemo(() => {
    const out: Array<{
      id: string;
      from: BaseSkillNodeDefinition;
      to: BaseSkillNodeDefinition;
    }> = [];
    for (const node of BASE_SKILL_TREE_NODES) {
      if (!node.parentId) continue;
      const parent = getBaseSkillNodeById(node.parentId);
      if (!parent) continue;
      out.push({ id: `${parent.id}_${node.id}`, from: parent, to: node });
    }
    return out;
  }, []);

  const selectedEligibility = useMemo(() => {
    if (!selectedNodeId) return null;
    return evaluateBaseNodeEligibility(baseState, selectedNodeId);
  }, [baseState, selectedNodeId]);

  const heated = isBaseHeated(baseState);
  const fridgeLevel = getBaseFridgeLevel(baseState);
  const fridgeCapacity = getBaseFridgeCapacity(baseState);
  const filterLevel = getBaseWaterFilterLevel(baseState);
  const filterMax = getBaseWaterFilterMaxBottles(baseState);
  const minutesToNextWater = getMinutesUntilNextWaterBatch(baseState);

  const handleNodeSelect = (nodeId: string) => {
    if (draggedRef.current) return;
    setActionFeedback(null);
    setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
  };

  const handleFocusNode = (nodeId: string) => {
    setActionFeedback(null);
    setSelectedNodeId(nodeId);
  };

  const handlePurchaseSelected = async () => {
    if (!selectedNodeId || isSaving) return;
    setActionFeedback(null);
    const res = await onUnlockNode(selectedNodeId);
    if (res.ok) {
      const node = getBaseSkillNodeById(selectedNodeId);
      setActionFeedback({
        type: "success",
        text: node
          ? `${node.title} desbloqueado para toda a equipe.`
          : "Aprimoramento desbloqueado.",
      });
    } else {
      setActionFeedback({
        type: "error",
        text: res.error || "Não foi possível desbloquear este aprimoramento.",
      });
    }
  };

  const handleFireplaceClick = async () => {
    if (isSaving) return;
    setActionFeedback(null);
    const nextLit = !heated;
    const res = await onToggleFireplace(nextLit);
    if (res.ok) {
      setActionFeedback({
        type: "success",
        text: nextLit
          ? "Lareira acesa. A Base está aquecida (1 Madeira/hora)."
          : "Lareira apagada.",
      });
    } else {
      setActionFeedback({
        type: "error",
        text: res.error || "Não foi possível alterar o estado da Lareira.",
      });
    }
  };

  const handleCollectWaterClick = async () => {
    if (isSaving) return;
    setActionFeedback(null);
    const res = await onCollectWater();
    if (res.ok) {
      setActionFeedback({
        type: "success",
        text: "1× Água Purificada adicionada à sua maleta.",
      });
    } else {
      setActionFeedback({
        type: "error",
        text: res.error || "Não foi possível coletar água do Filtro de Barro.",
      });
    }
  };

  const handleCenterTree = () => {
    const targetScale = getInitialScale();
    transformRef.current?.centerView(targetScale, 280, "easeOut");
    setZoomPercent(Math.round(targetScale * 100));
  };

  const selectedNode = selectedEligibility?.node ?? null;
  const parentNode = selectedNode?.parentId
    ? getBaseSkillNodeById(selectedNode.parentId) ?? null
    : null;

  return (
    <div className="relative flex-1 min-h-[460px] h-[calc(100dvh-14.5rem)] sm:h-[calc(100dvh-12.5rem)] bg-[#06060a] border border-[#22222e] overflow-hidden flex flex-col lg:flex-row select-none">
      {/* Área interativa de pan / pinch-zoom da Skill Tree */}
      <div
        className="relative flex-1 min-h-0 overflow-hidden cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
          draggedRef.current = false;
        }}
        onPointerMove={(e) => {
          if (!pointerDownPosRef.current) return;
          const dx = Math.abs(e.clientX - pointerDownPosRef.current.x);
          const dy = Math.abs(e.clientY - pointerDownPosRef.current.y);
          if (dx > 6 || dy > 6) {
            draggedRef.current = true;
          }
        }}
        onPointerUp={() => {
          pointerDownPosRef.current = null;
          window.setTimeout(() => {
            draggedRef.current = false;
          }, 0);
        }}
      >
        <TransformWrapper
          ref={transformRef}
          initialScale={getInitialScale()}
          minScale={0.38}
          maxScale={1.65}
          centerOnInit
          limitToBounds={false}
          wheel={{ step: 0.12 }}
          pinch={{ step: 5 }}
          doubleClick={{ disabled: true }}
          panning={{ velocityDisabled: false }}
          onTransformed={(_, state) => {
            setZoomPercent(Math.round(state.scale * 100));
          }}
        >
          {({ zoomIn, zoomOut }) => (
            <>
              <TransformComponent
                wrapperStyle={{ width: "100%", height: "100%" }}
                contentStyle={{
                  width: BASE_TREE_CANVAS_WIDTH,
                  height: BASE_TREE_CANVAS_HEIGHT,
                }}
              >
                <div
                  className="relative"
                  style={{
                    width: BASE_TREE_CANVAS_WIDTH,
                    height: BASE_TREE_CANVAS_HEIGHT,
                    backgroundImage:
                      "radial-gradient(rgba(140, 142, 165, 0.14) 1px, transparent 1px)",
                    backgroundSize: "28px 28px",
                  }}
                >
                  {/* Eixos técnicos discretos cruzando o Núcleo */}
                  <div
                    className="pointer-events-none absolute inset-x-0 top-[560px] h-px bg-white/[0.04]"
                    aria-hidden="true"
                  />
                  <div
                    className="pointer-events-none absolute inset-y-0 left-[840px] w-px bg-white/[0.04]"
                    aria-hidden="true"
                  />

                  {/* Rótulos dos 5 blocos da Base no mapa */}
                  <div
                    className="pointer-events-none absolute text-[10px] uppercase tracking-[0.26em] text-[#75788f] font-bold whitespace-nowrap"
                    style={{ left: 840, top: 122, transform: "translateX(-50%)" }}
                  >
                    Infraestrutura · Núcleo
                  </div>
                  <div
                    className="pointer-events-none absolute text-[10px] uppercase tracking-[0.26em] text-[#75788f] font-bold whitespace-nowrap"
                    style={{ left: 520, top: 332, transform: "translateX(-50%)" }}
                  >
                    Aquecimento · Lareira
                  </div>
                  <div
                    className="pointer-events-none absolute text-[10px] uppercase tracking-[0.26em] text-[#75788f] font-bold whitespace-nowrap"
                    style={{ left: 1265, top: 186, transform: "translateX(-50%)" }}
                  >
                    Segurança
                  </div>
                  <div
                    className="pointer-events-none absolute text-[10px] uppercase tracking-[0.26em] text-[#75788f] font-bold whitespace-nowrap"
                    style={{ left: 392, top: 536, transform: "translateX(-50%)" }}
                  >
                    Conforto
                  </div>
                  <div
                    className="pointer-events-none absolute text-[10px] uppercase tracking-[0.26em] text-[#75788f] font-bold whitespace-nowrap"
                    style={{ left: 1265, top: 608, transform: "translateX(-50%)" }}
                  >
                    Sobrevivência
                  </div>

                  {/* Conexões SVG entre nós */}
                  <svg
                    width={BASE_TREE_CANVAS_WIDTH}
                    height={BASE_TREE_CANVAS_HEIGHT}
                    className="absolute inset-0 pointer-events-none"
                    aria-hidden="true"
                  >
                    {edges.map(({ id, from, to }) => {
                      const bothUnlocked =
                        unlockedSet.has(from.id) && unlockedSet.has(to.id);
                      const parentUnlocked = unlockedSet.has(from.id);
                      const isConnectedToSelected =
                        selectedNodeId === from.id || selectedNodeId === to.id;

                      return (
                        <g key={id}>
                          <line
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            stroke={
                              bothUnlocked
                                ? "#b52a30"
                                : parentUnlocked
                                  ? "#46485c"
                                  : "#1e1f2a"
                            }
                            strokeWidth={
                              bothUnlocked
                                ? 2.5
                                : isConnectedToSelected
                                  ? 2
                                  : 1.5
                            }
                            strokeDasharray={
                              bothUnlocked
                                ? undefined
                                : parentUnlocked
                                  ? "5 4"
                                  : "3 6"
                            }
                          />
                          {bothUnlocked && (
                            <motion.line
                              x1={from.x}
                              y1={from.y}
                              x2={to.x}
                              y2={to.y}
                              stroke="#ef5359"
                              strokeWidth={2}
                              strokeOpacity={0.65}
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 0.7 }}
                              transition={{ duration: 0.38, ease: CLINICAL_EASE }}
                            />
                          )}
                        </g>
                      );
                    })}
                  </svg>

                  {/* Nós interativos da Skill Tree */}
                  {BASE_SKILL_TREE_NODES.map((node, index) => {
                    const check = evaluateBaseNodeEligibility(
                      baseState,
                      node.id,
                    );
                    const isSelected = selectedNodeId === node.id;
                    const width = node.isRoot ? ROOT_WIDTH : NODE_WIDTH;
                    const height = node.isRoot ? ROOT_HEIGHT : NODE_HEIGHT;

                    const stateClass = check.isUnlocked
                      ? "bg-[#17090c] border-[#b52a30] text-white"
                      : check.canUnlock
                        ? "bg-[#11121a] border-[#61657d] hover:border-[#b52a30] text-white"
                        : check.parentUnlocked
                          ? "bg-[#0d0d13] border-[#333546] hover:border-[#55586e] text-[#c8cad8]"
                          : "bg-[#09090e] border-[#1f202c] border-dashed text-[#787a8c]";

                    // Rótulo dinâmico para nós operacionais já desbloqueados
                    let unlockedSubtext = "Desbloqueado";
                    if (node.isRoot) {
                      unlockedSubtext = "Ativo · Origem";
                    } else if (node.id === BASE_FIREPLACE_NODE_ID && check.isUnlocked) {
                      unlockedSubtext = heated
                        ? "Acesa · Aquecida"
                        : "Apagada · 1 Mad/h";
                    } else if (
                      node.subcategory === "geladeira" &&
                      check.isUnlocked
                    ) {
                      unlockedSubtext = `${baseState.fridgeItems.length}/${fridgeCapacity} comidas`;
                    } else if (
                      node.subcategory === "filtro_barro" &&
                      check.isUnlocked
                    ) {
                      unlockedSubtext = `${baseState.waterFilter.storedBottles}/${filterMax} água`;
                    }

                    return (
                      <motion.button
                        key={node.id}
                        type="button"
                        data-testid={`base-node-${node.id}`}
                        data-node-state={
                          check.isUnlocked
                            ? "unlocked"
                            : check.canUnlock
                              ? "available"
                              : "locked"
                        }
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{
                          opacity: 1,
                          scale: isSelected ? 1.035 : 1,
                        }}
                        whileTap={{ scale: 0.98 }}
                        transition={{
                          duration: 0.2,
                          delay: Math.min(index * 0.015, 0.2),
                          ease: CLINICAL_EASE,
                        }}
                        onClick={() => handleNodeSelect(node.id)}
                        style={{
                          left: node.x - width / 2,
                          top: node.y - height / 2,
                          width,
                          height,
                        }}
                        className={`absolute p-2.5 border rounded-none text-left flex flex-col justify-between transition-colors cursor-pointer touch-manipulation ${stateClass} ${
                          isSelected
                            ? "ring-2 ring-white/85 ring-offset-2 ring-offset-[#06060a] z-20 shadow-[0_0_24px_rgba(181,42,48,0.28)]"
                            : "z-10"
                        }`}
                      >
                        <span
                          className={`absolute top-0 left-0 right-0 h-[2px] ${
                            node.id === BASE_FIREPLACE_NODE_ID && heated
                              ? "bg-[#f59e0b]"
                              : check.isUnlocked
                                ? "bg-[#e04b52]"
                                : check.canUnlock
                                  ? "bg-[#9fa3b8]"
                                  : "bg-transparent"
                          }`}
                          aria-hidden="true"
                        />

                        <div className="flex items-center justify-between gap-1.5 w-full">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9b9db0] tabular-nums min-w-0 truncate">
                            {renderSubcategoryIcon(
                              node.subcategory,
                              12,
                              node.id === BASE_FIREPLACE_NODE_ID && heated
                                ? "text-[#f59e0b] shrink-0"
                                : check.isUnlocked
                                  ? "text-[#ef5359] shrink-0"
                                  : "text-[#8e90a4] shrink-0",
                            )}
                            <span className="truncate">{node.code}</span>
                          </span>

                          {node.isRoot ? (
                            <Building2
                              size={13}
                              className="text-[#ef5359] shrink-0"
                            />
                          ) : check.isUnlocked ? (
                            <Check
                              size={13}
                              className="text-[#ef5359] shrink-0"
                            />
                          ) : check.canUnlock ? (
                            <Unlock
                              size={12}
                              className="text-white shrink-0"
                            />
                          ) : (
                            <Lock
                              size={12}
                              className="text-[#626476] shrink-0"
                            />
                          )}
                        </div>

                        <div className="text-xs font-bold leading-snug tracking-wide line-clamp-1">
                          {node.title}
                        </div>

                        {node.isRoot || check.isUnlocked ? (
                          <div
                            className={`text-[10px] uppercase tracking-[0.12em] tabular-nums truncate ${
                              node.id === BASE_FIREPLACE_NODE_ID && heated
                                ? "text-[#fbbf24]"
                                : "text-[#e07b80]"
                            }`}
                          >
                            {unlockedSubtext}
                          </div>
                        ) : (
                          <div className="flex items-center gap-3 text-[11px] tabular-nums">
                            <span
                              className={`inline-flex items-center gap-1 ${
                                check.hasEnoughWood
                                  ? "text-[#d6a46c]"
                                  : "text-[#e56b70]"
                              }`}
                            >
                              <SurvivalItemIconSvg
                                iconId="wood"
                                className="w-4 h-3 shrink-0"
                              />
                              <span>{node.cost.wood}</span>
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 ${
                                check.hasEnoughScrap
                                  ? "text-[#9eb0c4]"
                                  : "text-[#e56b70]"
                              }`}
                            >
                              <SurvivalItemIconSvg
                                iconId="scrap"
                                className="w-3.5 h-3.5 shrink-0"
                              />
                              <span>{node.cost.scrap}</span>
                            </span>
                          </div>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </TransformComponent>

              {/* Controles flutuantes de navegação da árvore */}
              <div className="absolute bottom-3 left-3 z-30 flex items-center gap-1 bg-[#0a0a0f]/95 border border-[#262634] p-1">
                <button
                  type="button"
                  onClick={() => zoomOut(0.2, 200, "easeOut")}
                  aria-label="Diminuir zoom da árvore"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#c7c8d6] hover:text-white hover:bg-[#161620] transition-colors cursor-pointer touch-manipulation"
                >
                  <Minus size={15} />
                </button>
                <span className="px-1.5 text-[11px] text-[#9b9db0] tabular-nums min-w-[46px] text-center">
                  {zoomPercent}%
                </span>
                <button
                  type="button"
                  onClick={() => zoomIn(0.2, 200, "easeOut")}
                  aria-label="Aumentar zoom da árvore"
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#c7c8d6] hover:text-white hover:bg-[#161620] transition-colors cursor-pointer touch-manipulation"
                >
                  <Plus size={15} />
                </button>
                <div className="w-px h-6 bg-[#242432] mx-0.5" aria-hidden="true" />
                <button
                  type="button"
                  onClick={handleCenterTree}
                  aria-label="Centralizar árvore no Núcleo"
                  className="min-h-[44px] px-2.5 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#c7c8d6] hover:text-white hover:bg-[#161620] transition-colors cursor-pointer touch-manipulation"
                >
                  <Crosshair size={14} />
                  <span className="hidden sm:inline">Centralizar</span>
                </button>
              </div>

              <div className="pointer-events-none absolute top-3 left-3 z-20 hidden sm:flex items-center gap-3 px-2.5 py-1.5 bg-[#09090e]/90 border border-[#1f1f2b] text-[10px] uppercase tracking-[0.14em] text-[#8a8c9e]">
                <span>Arraste para mover</span>
                <span>·</span>
                <span>Pinça ou scroll para zoom</span>
              </div>
            </>
          )}
        </TransformWrapper>
      </div>

      {/* Painel Inspetor do Nó */}
      <AnimatePresence initial={false}>
        {selectedNode && selectedEligibility && (
          <motion.aside
            key={selectedNode.id}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18, ease: CLINICAL_EASE }}
            className="w-full lg:w-[356px] shrink-0 bg-[#0b0b10] border-t lg:border-t-0 lg:border-l border-[#242432] flex flex-col justify-between max-h-[50dvh] lg:max-h-none overflow-y-auto z-30"
          >
            <div className="p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2 border-b border-[#1c1c26] pb-3">
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.16em] text-[#8a8c9e] flex items-center gap-1.5 flex-wrap">
                    {renderSubcategoryIcon(
                      selectedNode.subcategory,
                      12,
                      "text-[#ef5359] shrink-0",
                    )}
                    <span>
                      {selectedNode.branchLabel} · {selectedNode.subcategoryLabel}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-bold text-white uppercase tracking-[0.08em] mt-1">
                    {selectedNode.title}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  aria-label="Fechar detalhes do módulo"
                  className="min-w-[44px] min-h-[44px] -mt-1.5 -mr-1.5 flex items-center justify-center text-[#8a8c9e] hover:text-white hover:bg-[#15151e] transition-colors cursor-pointer touch-manipulation"
                >
                  <X size={17} />
                </button>
              </div>

              <p className="text-xs text-[#b4b6c6] leading-relaxed">
                {selectedNode.description}
              </p>

              {selectedNode.effectSummary && (
                <div className="px-3 py-2 bg-[#08080c] border-l-2 border-l-[#b52a30] border border-[#1d1d28] text-[11px] text-[#d6d7e4]">
                  {selectedNode.effectSummary}
                </div>
              )}

              {/* Controles operacionais diretos quando o módulo já está desbloqueado */}
              {selectedEligibility.isUnlocked &&
                selectedNode.subcategory === "lareira" && (
                  <div className="border border-[#2b1e16] bg-[#120c09] p-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#9e9389] uppercase tracking-wider text-[10px]">
                        Estado da Lareira
                      </span>
                      <span
                        className={`font-bold uppercase tracking-wider text-[11px] ${
                          heated ? "text-[#fbbf24]" : "text-[#9a9cad]"
                        }`}
                      >
                        {heated ? "Acesa · Base Aquecida" : "Apagada"}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#b4a9a0] tabular-nums">
                      Consumo: 1 Madeira por hora · Estoque atual:{" "}
                      <strong className="text-white">
                        {baseState.resources.wood} Madeira
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={handleFireplaceClick}
                      disabled={
                        isSaving || (!heated && baseState.resources.wood <= 0)
                      }
                      className={`w-full min-h-[44px] px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] border transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed ${
                        heated
                          ? "bg-[#1a1414] hover:bg-[#261a1a] border-[#4e3434] text-[#e7d4d4]"
                          : "bg-[#8f171c] hover:bg-[#b52a30] border-[#ff8085]/35 text-white"
                      }`}
                    >
                      {isSaving ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Flame size={14} />
                      )}
                      <span>
                        {heated ? "Apagar Lareira" : "Acender Lareira"}
                      </span>
                    </button>
                  </div>
                )}

              {selectedEligibility.isUnlocked &&
                selectedNode.subcategory === "geladeira" && (
                  <div className="border border-[#1d2d3e] bg-[#0a1016] p-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#8ba0b8] uppercase tracking-wider text-[10px]">
                        Geladeira Nível {fridgeLevel}
                      </span>
                      <span className="font-bold text-white tabular-nums text-[11px]">
                        {baseState.fridgeItems.length}/{fridgeCapacity} comidas
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onOpenFridge}
                      className="w-full min-h-[44px] px-4 py-2 bg-[#142334] hover:bg-[#1c324a] border border-[#325173] text-white text-xs font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2"
                    >
                      <Snowflake size={14} />
                      <span>Abrir Geladeira</span>
                    </button>
                  </div>
                )}

              {selectedEligibility.isUnlocked &&
                selectedNode.subcategory === "filtro_barro" && (
                  <div className="border border-[#1d2d3e] bg-[#0a1016] p-3.5 flex flex-col gap-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#8ba0b8] uppercase tracking-wider text-[10px]">
                        Filtro Nível {filterLevel} · +{filterLevel}/3h
                      </span>
                      <span className="font-bold text-[#93c5fd] tabular-nums text-[11px]">
                        {baseState.waterFilter.storedBottles}/{filterMax}{" "}
                        prontas
                      </span>
                    </div>
                    <div className="text-[11px] text-[#96a6b8] tabular-nums">
                      {baseState.waterFilter.storedBottles >= filterMax
                        ? "Reservatório cheio. Colete garrafas para continuar filtrando."
                        : `Próxima filtragem em ${formatDurationPt(minutesToNextWater)} de jogo.`}
                    </div>
                    <button
                      type="button"
                      onClick={handleCollectWaterClick}
                      disabled={
                        isSaving || baseState.waterFilter.storedBottles <= 0
                      }
                      className="w-full min-h-[44px] px-4 py-2 bg-[#142334] hover:bg-[#1c324a] disabled:opacity-45 disabled:cursor-not-allowed border border-[#325173] text-white text-xs font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2"
                    >
                      {isSaving ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Droplets size={14} />
                      )}
                      <span>Coletar Garrafa de Água</span>
                    </button>
                  </div>
                )}

              {/* Status atual */}
              <div className="bg-[#08080c] border border-[#1d1d28] p-3 flex items-center justify-between gap-2 text-xs">
                <span className="text-[#888a9c] uppercase tracking-wider text-[10px]">
                  Situação
                </span>
                <span
                  className={`font-bold uppercase tracking-wider text-[11px] flex items-center gap-1.5 ${
                    selectedEligibility.isUnlocked
                      ? "text-[#ef5359]"
                      : selectedEligibility.canUnlock
                        ? "text-white"
                        : "text-[#8a8c9e]"
                  }`}
                >
                  {selectedEligibility.isUnlocked ? (
                    <>
                      <Check size={13} />
                      <span>Ativo na Base</span>
                    </>
                  ) : selectedEligibility.canUnlock ? (
                    <>
                      <Unlock size={13} />
                      <span>Pronto para Construir</span>
                    </>
                  ) : (
                    <>
                      <Lock size={13} />
                      <span>Bloqueado</span>
                    </>
                  )}
                </span>
              </div>

              {/* Pré-requisito */}
              {parentNode && (
                <div className="flex items-center justify-between gap-2 text-xs border-b border-[#181822] pb-3">
                  <span className="text-[#888a9c] uppercase tracking-wider text-[10px]">
                    Pré-requisito
                  </span>
                  <button
                    type="button"
                    onClick={() => handleFocusNode(parentNode.id)}
                    className={`inline-flex items-center gap-1 text-xs font-bold cursor-pointer touch-manipulation hover:underline ${
                      selectedEligibility.parentUnlocked
                        ? "text-emerald-400"
                        : "text-[#e57378]"
                    }`}
                  >
                    <span>{parentNode.title}</span>
                    <ArrowUpRight size={13} />
                  </button>
                </div>
              )}

              {/* Custo em Madeira & Sucata */}
              {!selectedNode.isRoot && (
                <div className="flex flex-col gap-2">
                  <div className="text-[10px] uppercase tracking-[0.18em] text-[#888a9c]">
                    Custo de Aprimoramento
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div
                      className={`p-2.5 border bg-[#08080c] flex flex-col gap-1 ${
                        selectedEligibility.hasEnoughWood ||
                        selectedEligibility.isUnlocked
                          ? "border-[#252533]"
                          : "border-[#6e1c21]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#9d9fb0]">
                        <SurvivalItemIconSvg
                          iconId="wood"
                          className="w-5 h-3.5 text-[#d6a46c]"
                        />
                        <span>Madeira</span>
                      </div>
                      <div className="text-sm font-bold tabular-nums text-white">
                        {selectedNode.cost.wood}{" "}
                        <span className="text-[11px] font-normal text-[#7e8091]">
                          / {baseState.resources.wood}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`p-2.5 border bg-[#08080c] flex flex-col gap-1 ${
                        selectedEligibility.hasEnoughScrap ||
                        selectedEligibility.isUnlocked
                          ? "border-[#252533]"
                          : "border-[#6e1c21]"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[#9d9fb0]">
                        <SurvivalItemIconSvg
                          iconId="scrap"
                          className="w-4 h-4 text-[#9eb0c4]"
                        />
                        <span>Sucata</span>
                      </div>
                      <div className="text-sm font-bold tabular-nums text-white">
                        {selectedNode.cost.scrap}{" "}
                        <span className="text-[11px] font-normal text-[#7e8091]">
                          / {baseState.resources.scrap}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Ações de compra */}
              {!selectedNode.isRoot && !selectedEligibility.isUnlocked && (
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handlePurchaseSelected}
                    disabled={!selectedEligibility.canUnlock || isSaving}
                    className="w-full min-h-[46px] px-4 py-2.5 bg-[#8f171c] hover:bg-[#b52a30] disabled:opacity-40 disabled:cursor-not-allowed border border-[#ff8085]/35 text-white text-xs font-bold uppercase tracking-[0.14em] transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2"
                  >
                    {isSaving ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Unlock size={15} />
                    )}
                    <span>
                      {isSaving
                        ? "Sincronizando..."
                        : "Desbloquear Aprimoramento"}
                    </span>
                  </button>

                  {selectedEligibility.parentUnlocked &&
                    (!selectedEligibility.hasEnoughWood ||
                      !selectedEligibility.hasEnoughScrap) && (
                      <button
                        type="button"
                        onClick={onOpenDeposit}
                        className="w-full min-h-[44px] px-4 py-2 bg-[#13131c] hover:bg-[#1b1b28] border border-[#2c2c3c] text-[#d5d6e2] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2"
                      >
                        <ArrowDownToLine size={14} />
                        <span>Depositar Madeira / Sucata</span>
                      </button>
                    )}

                  {!selectedEligibility.canUnlock &&
                    selectedEligibility.reason && (
                      <p className="text-[11px] text-[#9a9cad] leading-relaxed">
                        {selectedEligibility.reason}
                      </p>
                    )}
                </div>
              )}

              {/* Feedback de ação ou erro real */}
              <AnimatePresence initial={false}>
                {(actionFeedback || syncError) && (
                  <motion.div
                    key={actionFeedback?.text || syncError || "fb"}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16, ease: CLINICAL_EASE }}
                    role="status"
                    className={`px-3 py-2.5 text-xs border flex items-start gap-2 ${
                      actionFeedback?.type === "success" && !syncError
                        ? "bg-emerald-950/40 border-emerald-700/55 text-emerald-200"
                        : "bg-red-950/50 border-red-800/65 text-red-200"
                    }`}
                  >
                    {actionFeedback?.type === "success" && !syncError ? (
                      <CheckCircle2
                        size={14}
                        className="shrink-0 text-emerald-400 mt-0.5"
                      />
                    ) : (
                      <AlertTriangle
                        size={14}
                        className="shrink-0 text-red-400 mt-0.5"
                      />
                    )}
                    <span>{syncError || actionFeedback?.text}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
};
