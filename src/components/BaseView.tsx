import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownToLine,
  CheckCircle2,
  Droplets,
  Flame,
  Home,
  Loader2,
  LogOut,
  Snowflake,
} from "lucide-react";
import type {
  BaseResources,
  BaseSharedState,
  BaseStateActionResult,
} from "../types/baseSystem";
import type { SurvivalInventoryItem } from "../types/survivalInventory";
import {
  BASE_REGULATED_TEMPERATURE_C,
  BASE_SKILL_TREE_NODES,
  getBaseFridgeCapacity,
  getBaseFridgeLevel,
  getBaseWaterFilterLevel,
  getBaseWaterFilterMaxBottles,
  getMinutesUntilNextWaterBatch,
  isBaseFireplaceUnlocked,
  isBaseHeated,
} from "../utils/baseSystem";
import { formatDurationPt } from "../utils/dayCycle";
import { BaseDepositModal } from "./BaseDepositModal";
import { BaseFridgeModal } from "./BaseFridgeModal";
import { BaseSkillTree } from "./BaseSkillTree";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";

export interface BaseViewProps {
  isInBase: boolean;
  isPlayerTempRegulated: boolean;
  isMestreAuth: boolean;
  baseState: BaseSharedState;
  inventoryResources: BaseResources;
  inventoryItems: readonly SurvivalInventoryItem[];
  isSaving: boolean;
  isLeavingBase: boolean;
  syncError: string | null;
  onDepositResources: (amounts: {
    wood: number;
    scrap: number;
  }) => Promise<BaseStateActionResult>;
  onMasterAdjustResources: (deltas: {
    woodDelta: number;
    scrapDelta: number;
  }) => Promise<BaseStateActionResult>;
  onUnlockNode: (nodeId: string) => Promise<BaseStateActionResult>;
  onToggleFireplace: (lit: boolean) => Promise<BaseStateActionResult>;
  onCollectWater: () => Promise<BaseStateActionResult>;
  onStoreFoodInFridge: (
    item: SurvivalInventoryItem,
    quantity: number,
  ) => Promise<BaseStateActionResult>;
  onWithdrawFoodFromFridge: (
    fridgeItemId: string,
  ) => Promise<BaseStateActionResult>;
  onLeaveBase: () => Promise<BaseStateActionResult>;
}

/**
 * Aba "Base" (Carnamal II): estoque compartilhado de Madeira & Sucata,
 * instalações ativas (Lareira, Geladeira, Filtro de Barro), Skill Tree e Sair da Base.
 */
export const BaseView: React.FC<BaseViewProps> = ({
  isInBase,
  isPlayerTempRegulated,
  isMestreAuth,
  baseState,
  inventoryResources,
  inventoryItems,
  isSaving,
  isLeavingBase,
  syncError,
  onDepositResources,
  onMasterAdjustResources,
  onUnlockNode,
  onToggleFireplace,
  onCollectWater,
  onStoreFoodInFridge,
  onWithdrawFoodFromFridge,
  onLeaveBase,
}) => {
  const [isDepositOpen, setIsDepositOpen] = useState(false);
  const [isFridgeOpen, setIsFridgeOpen] = useState(false);
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const [bannerFeedback, setBannerFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const unlockedCount = baseState.unlockedNodeIds.length;
  const totalNodes = BASE_SKILL_TREE_NODES.length;
  const latestActivity = baseState.recentActivity[0] ?? null;

  const fireplaceUnlocked = isBaseFireplaceUnlocked(baseState);
  const heated = isBaseHeated(baseState);
  const fridgeLevel = getBaseFridgeLevel(baseState);
  const fridgeCapacity = getBaseFridgeCapacity(baseState);
  const filterLevel = getBaseWaterFilterLevel(baseState);
  const filterMax = getBaseWaterFilterMaxBottles(baseState);
  const minutesToNextWater = getMinutesUntilNextWaterBatch(baseState);

  const hasOperationalModules =
    fireplaceUnlocked || fridgeLevel > 0 || filterLevel > 0;

  const inventoryTotal = useMemo(
    () => inventoryResources.wood + inventoryResources.scrap,
    [inventoryResources],
  );

  const handleLeaveAction = async () => {
    if (isLeavingBase) return;
    setBannerFeedback(null);

    if (isMestreAuth && !isInBase) {
      await onLeaveBase();
      return;
    }

    if (!confirmingLeave) {
      setConfirmingLeave(true);
      return;
    }

    const res = await onLeaveBase();
    if (!res.ok) {
      setBannerFeedback({
        type: "error",
        text: res.error || "Não foi possível sair da Base.",
      });
      setConfirmingLeave(false);
    }
  };

  const handleQuickFireplace = async () => {
    if (isSaving) return;
    setBannerFeedback(null);
    const nextLit = !heated;
    const res = await onToggleFireplace(nextLit);
    if (res.ok) {
      setBannerFeedback({
        type: "success",
        text: nextLit
          ? `Lareira acesa (1 Madeira/hora). Temperatura interna regulada em ${BASE_REGULATED_TEMPERATURE_C}°C.`
          : "Lareira apagada.",
      });
    } else {
      setBannerFeedback({
        type: "error",
        text: res.error || "Falha ao alterar a Lareira.",
      });
    }
  };

  const handleQuickCollectWater = async () => {
    if (isSaving) return;
    setBannerFeedback(null);
    const res = await onCollectWater();
    if (res.ok) {
      setBannerFeedback({
        type: "success",
        text: "1× Água Purificada coletada do Filtro de Barro e adicionada à sua maleta.",
      });
    } else {
      setBannerFeedback({
        type: "error",
        text: res.error || "Não foi possível coletar água.",
      });
    }
  };

  return (
    <div
      data-testid="base-view"
      data-in-base={isInBase ? "true" : "false"}
      data-base-heated={heated ? "true" : "false"}
      className="w-full max-w-[1440px] mx-auto px-3 sm:px-5 pt-[4.75rem] sm:pt-16 pb-6 font-mono flex flex-col gap-3"
    >
      {/* Barra superior de comando e recursos sincronizados */}
      <div className="bg-[#0b0b10]/95 border border-[#22222e] border-t-2 border-t-[#b52a30] px-4 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 bg-[#180a0d] border border-[#6e1318] flex items-center justify-center text-[#ef5359] shrink-0">
            <Home size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-[0.2em] text-[#8a8c9e] truncate">
              {isPlayerTempRegulated
                ? `Temperatura Regulada (${BASE_REGULATED_TEMPERATURE_C}°C) · Lareira Ativa`
                : isMestreAuth && !isInBase
                  ? "Operação da Base · Mestre"
                  : "Setor da Base · Sincronizado"}
            </div>
            <div className="flex items-baseline gap-2.5 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold text-white uppercase tracking-[0.14em]">
                Base
              </h1>
              <span className="text-[11px] text-[#9193a6] tabular-nums">
                {unlockedCount}/{totalNodes} módulos ativos
              </span>
            </div>
          </div>
        </div>

        {/* Estoque compartilhado + Ações de Depósito e Sair da Base */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div
            className="flex items-center gap-2 px-3 min-h-[44px] bg-[#08080c] border border-[#232331]"
            title="Madeira armazenada na Base"
          >
            <SurvivalItemIconSvg
              iconId="wood"
              className="w-6 h-4 text-[#d6a46c] shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span className="text-[9px] uppercase tracking-[0.16em] text-[#888a9c]">
                Madeira
              </span>
              <span
                data-testid="base-wood-count"
                className="text-sm font-bold text-white tabular-nums mt-0.5"
              >
                {baseState.resources.wood}
              </span>
            </div>
          </div>

          <div
            className="flex items-center gap-2 px-3 min-h-[44px] bg-[#08080c] border border-[#232331]"
            title="Sucata armazenada na Base"
          >
            <SurvivalItemIconSvg
              iconId="scrap"
              className="w-5 h-5 text-[#9eb0c4] shrink-0"
            />
            <div className="flex flex-col leading-none">
              <span className="text-[9px] uppercase tracking-[0.16em] text-[#888a9c]">
                Sucata
              </span>
              <span
                data-testid="base-scrap-count"
                className="text-sm font-bold text-white tabular-nums mt-0.5"
              >
                {baseState.resources.scrap}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsDepositOpen(true)}
            className="min-h-[44px] px-4 py-2 bg-[#8f171c] hover:bg-[#b52a30] active:scale-[0.99] border border-[#ff8085]/35 text-white text-xs font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2 shrink-0"
          >
            <ArrowDownToLine size={15} />
            <span>Depositar</span>
            {inventoryTotal > 0 && (
              <span className="text-[11px] text-[#ffd4d6] tabular-nums">
                ({inventoryTotal})
              </span>
            )}
          </button>

          {!confirmingLeave ? (
            <button
              type="button"
              data-testid="leave-base-btn"
              onClick={handleLeaveAction}
              disabled={isLeavingBase}
              className="min-h-[44px] px-3.5 py-2 bg-[#12121a] hover:bg-[#1e1014] disabled:opacity-50 border border-[#2e2e3d] hover:border-[#8f171c]/70 text-[#d0d2df] hover:text-white text-xs font-bold uppercase tracking-[0.12em] transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-2 shrink-0"
            >
              {isLeavingBase ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <LogOut size={15} />
              )}
              <span>Sair da Base</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmingLeave(false)}
                disabled={isLeavingBase}
                className="min-h-[44px] px-3 py-2 bg-[#14141c] hover:bg-[#1e1e2a] border border-[#2d2d3b] text-[#c7c8d6] text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation"
              >
                Cancelar
              </button>
              <button
                type="button"
                data-testid="confirm-leave-base-btn"
                onClick={handleLeaveAction}
                disabled={isLeavingBase}
                className="min-h-[44px] px-3.5 py-2 bg-[#8f171c] hover:bg-[#b52a30] disabled:opacity-50 border border-[#ff8085]/40 text-white text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation flex items-center justify-center gap-1.5"
              >
                {isLeavingBase ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <LogOut size={14} />
                )}
                <span>{isLeavingBase ? "Saindo..." : "Confirmar Saída"}</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Barra rápida das instalações operacionais já desbloqueadas */}
      {hasOperationalModules && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {fireplaceUnlocked && (
            <div className="bg-[#0b0b10] border border-[#232331] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Flame
                  size={17}
                  className={
                    heated
                      ? "text-[#f59e0b] shrink-0"
                      : "text-[#6f7185] shrink-0"
                  }
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white uppercase tracking-wider truncate">
                    Lareira · {heated ? "Acesa" : "Apagada"}
                  </div>
                  <div className="text-[11px] text-[#8c8ea1] tabular-nums truncate">
                    {heated
                      ? `Regulada (${BASE_REGULATED_TEMPERATURE_C}°C) · 1 Mad/h`
                      : baseState.resources.wood > 0
                        ? "1 Madeira por hora"
                        : "Sem Madeira na Base"}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleQuickFireplace}
                disabled={isSaving || (!heated && baseState.resources.wood <= 0)}
                className={`min-h-[44px] px-3 text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer touch-manipulation shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                  heated
                    ? "bg-[#1a1414] hover:bg-[#261a1a] border-[#4e3434] text-[#e7d4d4]"
                    : "bg-[#8f171c] hover:bg-[#b52a30] border-[#ff8085]/35 text-white"
                }`}
              >
                {heated ? "Apagar" : "Acender"}
              </button>
            </div>
          )}

          {fridgeLevel > 0 && (
            <div className="bg-[#0b0b10] border border-[#232331] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Snowflake size={17} className="text-[#93c5fd] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white uppercase tracking-wider truncate">
                    Geladeira · Nv.{fridgeLevel}
                  </div>
                  <div className="text-[11px] text-[#8c8ea1] tabular-nums truncate">
                    {baseState.fridgeItems.length}/{fridgeCapacity} comidas armazenadas
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFridgeOpen(true)}
                className="min-h-[44px] px-3 bg-[#131e2c] hover:bg-[#1c2e42] border border-[#2c4663] text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation shrink-0"
              >
                Abrir
              </button>
            </div>
          )}

          {filterLevel > 0 && (
            <div className="bg-[#0b0b10] border border-[#232331] px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Droplets size={17} className="text-[#60a5fa] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white uppercase tracking-wider truncate">
                    Filtro de Barro · {baseState.waterFilter.storedBottles}/
                    {filterMax}
                  </div>
                  <div className="text-[11px] text-[#8c8ea1] tabular-nums truncate">
                    {baseState.waterFilter.storedBottles >= filterMax
                      ? `Cheio · +${filterLevel}/3h`
                      : `+${filterLevel} em ${formatDurationPt(minutesToNextWater)}`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleQuickCollectWater}
                disabled={isSaving || baseState.waterFilter.storedBottles <= 0}
                className="min-h-[44px] px-3 bg-[#131e2c] hover:bg-[#1c2e42] disabled:opacity-40 disabled:cursor-not-allowed border border-[#2c4663] text-white text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation shrink-0"
              >
                Coletar
              </button>
            </div>
          )}
        </div>
      )}

      {bannerFeedback && (
        <div
          role="status"
          className={`px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
            bannerFeedback.type === "success"
              ? "bg-emerald-950/40 border-emerald-700/55 text-emerald-200"
              : "bg-red-950/50 border-red-800/65 text-red-200"
          }`}
        >
          {bannerFeedback.type === "success" ? (
            <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
          ) : (
            <AlertTriangle size={14} className="shrink-0 text-red-400" />
          )}
          <span>{bannerFeedback.text}</span>
        </div>
      )}

      {/* Árvore de Aprimoramentos */}
      <BaseSkillTree
        baseState={baseState}
        isSaving={isSaving}
        syncError={syncError}
        onUnlockNode={onUnlockNode}
        onOpenDeposit={() => setIsDepositOpen(true)}
        onToggleFireplace={onToggleFireplace}
        onCollectWater={onCollectWater}
        onOpenFridge={() => setIsFridgeOpen(true)}
      />

      {/* Último registro sincronizado */}
      {latestActivity && (
        <div className="px-3.5 py-2 bg-[#09090e] border border-[#1d1d28] text-[11px] text-[#8a8c9e] flex items-center justify-between gap-3">
          <span className="truncate">
            <strong className="text-[#d6d7e2] font-bold">
              {latestActivity.actorName}
            </strong>{" "}
            · {latestActivity.summary}
          </span>
          <span className="text-[10px] uppercase tracking-wider text-[#66687a] shrink-0">
            Último registro
          </span>
        </div>
      )}

      {/* Modais da Base */}
      <BaseDepositModal
        isOpen={isDepositOpen}
        onClose={() => setIsDepositOpen(false)}
        baseResources={baseState.resources}
        inventoryResources={inventoryResources}
        isMestreAuth={isMestreAuth}
        isSaving={isSaving}
        syncError={syncError}
        onDeposit={onDepositResources}
        onMasterAdjust={onMasterAdjustResources}
      />

      <BaseFridgeModal
        isOpen={isFridgeOpen}
        onClose={() => setIsFridgeOpen(false)}
        fridgeLevel={fridgeLevel}
        capacity={fridgeCapacity}
        fridgeItems={baseState.fridgeItems}
        inventoryItems={inventoryItems}
        isSaving={isSaving}
        syncError={syncError}
        onStoreFood={onStoreFoodInFridge}
        onWithdrawFood={onWithdrawFoodFromFridge}
      />
    </div>
  );
};
