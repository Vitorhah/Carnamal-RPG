import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Dices, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import type {
  PendingDailySurvivalCheck,
  SurvivalBarKind,
  SurvivalBarsState,
} from "../types/survivalBars";
import {
  SURVIVAL_RULES_REFERENCE,
  getAutomaticOtherSurvivalEffect,
  getSurvivalStageRule,
  getSurvivalTestFormula,
  switchPendingCheckKind,
} from "../utils/survivalBars";
import { HungerIconSvg, ThirstIconSvg } from "./SurvivalIcons";
import { MotionModalBackdrop, MotionSheetPanel } from "./MotionPrimitives";

export interface DailySurvivalRollDisplayResult {
  success: boolean;
  kind: SurvivalBarKind;
  targetStage: 1 | 2 | 3;
  rollTotal: number;
  difficulty: number;
  details: string;
  formula: string;
  penaltySummary: string | null;
  autoAppliedOtherSummary?: string | null;
}

export interface SurvivalDailyCheckModalProps {
  isOpen: boolean;
  survival: SurvivalBarsState;
  pendingCheck: PendingDailySurvivalCheck | null;
  lastResult: DailySurvivalRollDisplayResult | null;
  onRoll: (chosenKind?: SurvivalBarKind) => void;
  onClose: () => void;
}

export const SurvivalDailyCheckModal: React.FC<SurvivalDailyCheckModalProps> =
  React.memo(function SurvivalDailyCheckModal({
    isOpen,
    survival,
    pendingCheck,
    lastResult,
    onRoll,
    onClose,
  }) {
    const [selectedTieKind, setSelectedTieKind] = useState<SurvivalBarKind>(
      pendingCheck?.kind ?? "thirst",
    );

    useEffect(() => {
      if (pendingCheck) {
        setSelectedTieKind(pendingCheck.kind);
      }
    }, [pendingCheck?.day, pendingCheck?.kind, pendingCheck?.createdAt]);

    const activeCheck =
      pendingCheck && pendingCheck.tied
        ? switchPendingCheckKind(
            pendingCheck,
            survival.conditions,
            selectedTieKind,
          )
        : pendingCheck;
    const autoOtherPreview =
      activeCheck && activeCheck.tied && !lastResult
        ? getAutomaticOtherSurvivalEffect(activeCheck, survival.conditions)
        : null;

    const displayKind: SurvivalBarKind =
      lastResult?.kind ?? activeCheck?.kind ?? "thirst";
    const displayStage: 1 | 2 | 3 =
      lastResult?.targetStage ?? activeCheck?.targetStage ?? 1;
    const rule = getSurvivalStageRule(displayKind, displayStage);
    const kindRef = SURVIVAL_RULES_REFERENCE[displayKind];
    const formula = getSurvivalTestFormula(displayKind);
    const isHunger = displayKind === "hunger";

    const accentColorClass = isHunger ? "text-[#fb923c]" : "text-[#7dd3fc]";
    const accentBorderClass = isHunger
      ? "border-[#f97316]/60"
      : "border-[#38bdf8]/60";

    const showModal = isOpen && (Boolean(activeCheck) || Boolean(lastResult));

    return (
      <AnimatePresence>
        {showModal && (
          <MotionModalBackdrop
            className="fixed inset-0 z-[360] flex items-end sm:items-center justify-center p-0 sm:p-4 font-mono"
            onClick={onClose}
          >
            <MotionSheetPanel
              role="dialog"
              aria-modal="true"
              aria-labelledby="survival-daily-check-title"
              data-testid="survival-daily-check-modal"
              className="bg-[#0a0a0e]/95 border-t sm:border border-[#2e2e3c] rounded-none w-full max-w-md flex flex-col overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.92)]"
              style={{
                paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0.75rem))",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Faixa superior clínica */}
              <div
                className="h-[2px] w-full shrink-0"
                style={{
                  backgroundColor: isHunger ? "#f97316" : "#38bdf8",
                }}
              />

              <div className="p-4 sm:p-5 flex flex-col gap-3.5">
                {/* Cabeçalho */}
                <div className="flex items-start justify-between gap-2 border-b border-[#1f1f2b] pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 shrink-0 bg-[#12121a] border ${accentBorderClass} flex items-center justify-center ${accentColorClass}`}
                    >
                      {isHunger ? (
                        <HungerIconSvg size={20} />
                      ) : (
                        <ThirstIconSvg size={20} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-[0.2em] text-[#8c8e9e] tabular-nums">
                        {activeCheck
                          ? `Dia ${activeCheck.day} · 06:00+`
                          : "Rolagem Diária · 06:00+"}
                      </div>
                      <h3
                        id="survival-daily-check-title"
                        className="text-sm sm:text-base font-bold text-white uppercase tracking-wider truncate"
                      >
                        Teste de {kindRef.name} ({kindRef.attribute})
                      </h3>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar teste diário de sobrevivência"
                    className="min-w-[44px] min-h-[44px] -mt-1 -mr-1 flex items-center justify-center text-[#9a9cad] hover:text-white cursor-pointer touch-manipulation shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Leitura das duas barras (mostrando qual é a menor) */}
                <div className="grid grid-cols-2 gap-2">
                  <div
                    className={`px-2.5 py-2 bg-[#0d0d14] border flex items-center justify-between gap-2 ${
                      displayKind === "hunger"
                        ? "border-[#f97316]/75"
                        : "border-[#22222f]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#fb923c]">
                      <HungerIconSvg size={13} />
                      <span>Fome</span>
                    </span>
                    <span className="text-xs font-bold text-white tabular-nums">
                      {survival.hunger.current}/{survival.hunger.max}
                    </span>
                  </div>
                  <div
                    className={`px-2.5 py-2 bg-[#0d0d14] border flex items-center justify-between gap-2 ${
                      displayKind === "thirst"
                        ? "border-[#38bdf8]/75"
                        : "border-[#22222f]"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#7dd3fc]">
                      <ThirstIconSvg size={13} />
                      <span>Sede</span>
                    </span>
                    <span className="text-xs font-bold text-white tabular-nums">
                      {survival.thirst.current}/{survival.thirst.max}
                    </span>
                  </div>
                </div>

                {/* Se houver empate entre Fome e Sede abaixo do máximo, permite escolher qual resistir (o outro efeito aplica automaticamente) */}
                {activeCheck && activeCheck.tied && !lastResult && (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-[#9a9cad]">
                      Empate entre barras — escolha o teste de resistência:
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        data-testid="survival-tie-choose-thirst"
                        onClick={() => setSelectedTieKind("thirst")}
                        className={`min-h-[40px] px-2.5 py-1.5 border text-xs font-bold uppercase tracking-wider cursor-pointer touch-manipulation transition-colors ${
                          selectedTieKind === "thirst"
                            ? "bg-[#0d1c27] border-[#38bdf8] text-[#bae6fd]"
                            : "bg-[#12121a] border-[#282836] text-[#9a9cad] hover:text-white"
                        }`}
                      >
                        Sede (VIT)
                      </button>
                      <button
                        type="button"
                        data-testid="survival-tie-choose-hunger"
                        onClick={() => setSelectedTieKind("hunger")}
                        className={`min-h-[40px] px-2.5 py-1.5 border text-xs font-bold uppercase tracking-wider cursor-pointer touch-manipulation transition-colors ${
                          selectedTieKind === "hunger"
                            ? "bg-[#251409] border-[#f97316] text-[#fed7aa]"
                            : "bg-[#12121a] border-[#282836] text-[#9a9cad] hover:text-white"
                        }`}
                      >
                        Fome (SAN)
                      </button>
                    </div>
                    {autoOtherPreview && (
                      <div
                        data-testid="survival-auto-other-preview"
                        className="px-2.5 py-2 bg-[#1c0c10] border border-[#991b1b]/65 text-[11px] leading-snug text-[#fecaca]"
                      >
                        <span className="uppercase tracking-wider text-[10px] text-[#f87171] font-bold">
                          Efeito automático:{" "}
                        </span>
                        <strong className="text-white font-semibold">
                          {autoOtherPreview.rule.label} ({autoOtherPreview.rule.severity})
                        </strong>{" "}
                        — {autoOtherPreview.rule.penalty}
                      </div>
                    )}
                  </div>
                )}

                {/* Estágio em teste, Dificuldade e Consequência oficial */}
                <div className="bg-[#111118] border border-[#252533] p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-bold uppercase tracking-wider ${accentColorClass}`}>
                      {rule.label} — {rule.severity}
                    </span>
                    <span
                      data-testid="survival-check-difficulty"
                      className="text-xs font-bold text-white tabular-nums"
                    >
                      DIF. {rule.difficulty}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#c2c3d2] leading-snug">
                    <span className="text-[#8c8e9e] uppercase">Falha: </span>
                    <strong className="text-white font-semibold">
                      {rule.penalty}
                    </strong>
                  </div>

                  {/* Tabela compacta dos 3 níveis oficiais */}
                  <div className="grid grid-cols-3 gap-1 pt-2 border-t border-[#1e1e2a] text-[10px] tabular-nums">
                    {kindRef.stages.map((st) => {
                      const isTarget = st.level === displayStage;
                      return (
                        <div
                          key={st.level}
                          className={`px-2 py-1 border text-center ${
                            isTarget
                              ? isHunger
                                ? "bg-[#241309] border-[#f97316]/80 text-[#fed7aa] font-bold"
                                : "bg-[#0d1c27] border-[#38bdf8]/80 text-[#bae6fd] font-bold"
                              : "bg-[#0b0b10] border-[#1f1f2b] text-[#7a7c8c]"
                          }`}
                        >
                          <div>{st.label}</div>
                          <div>Dif. {st.difficulty}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Resultado da rolagem após clicar em Rolar */}
                {lastResult && (
                  <div
                    data-testid="survival-check-outcome"
                    data-success={lastResult.success ? "true" : "false"}
                    className={`p-3 border flex flex-col gap-1.5 ${
                      lastResult.success
                        ? "bg-emerald-950/55 border-emerald-600/75 text-emerald-200"
                        : "bg-[#250a0e]/90 border-[#991b1b] text-red-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider">
                        {lastResult.success ? (
                          <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
                        ) : (
                          <AlertTriangle size={14} className="text-red-400 shrink-0" />
                        )}
                        <span>
                          {lastResult.success
                            ? "Resistiu ao Dia"
                            : `Falha · ${rule.label}`}
                        </span>
                      </span>
                      <span className="text-sm font-bold text-white tabular-nums">
                        {lastResult.rollTotal}{" "}
                        <span className="text-[11px] text-[#b4b6c6]">
                          {lastResult.success ? "≥" : "<"} {lastResult.difficulty}
                        </span>
                      </span>
                    </div>
                    <div className="text-[11px] opacity-85">
                      {lastResult.formula}: {lastResult.details}
                    </div>
                    {lastResult.penaltySummary && (
                      <div className="text-[11px] font-bold text-[#fca5a5] pt-1 border-t border-red-900/60">
                        Aplicado: {lastResult.penaltySummary}
                      </div>
                    )}
                    {lastResult.autoAppliedOtherSummary && (
                      <div
                        data-testid="survival-auto-other-applied"
                        className={`text-[11px] font-bold pt-1 border-t ${
                          lastResult.success
                            ? "text-[#fed7aa] border-emerald-700/50"
                            : "text-[#fca5a5] border-red-900/60"
                        }`}
                      >
                        Efeito automático: {lastResult.autoAppliedOtherSummary}
                      </div>
                    )}
                  </div>
                )}

                {/* Ações */}
                <div className="flex items-center gap-2 pt-0.5">
                  {activeCheck && !lastResult ? (
                    <>
                      <button
                        type="button"
                        onClick={onClose}
                        className="btn-menu !min-h-[44px] !py-2 !px-3 text-xs shrink-0"
                      >
                        Depois
                      </button>
                      <button
                        type="button"
                        data-testid="survival-roll-check-btn"
                        onClick={() =>
                          onRoll(activeCheck.tied ? selectedTieKind : activeCheck.kind)
                        }
                        className="flex-1 min-h-[44px] px-4 py-2.5 bg-gradient-to-r from-[#8f171c] to-[#5c0e12] hover:from-[#b52a30] hover:to-[#7a1319] active:scale-[0.98] border border-[#ff8085]/35 text-white text-xs font-bold uppercase tracking-wider rounded-none flex items-center justify-center gap-2 cursor-pointer touch-manipulation transition-all"
                      >
                        <Dices size={15} />
                        <span>Rolar {formula.toUpperCase()}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-testid="survival-check-close-btn"
                      onClick={onClose}
                      className="btn-menu w-full !min-h-[44px] !py-2.5 text-xs"
                    >
                      Continuar
                    </button>
                  )}
                </div>
              </div>
            </MotionSheetPanel>
          </MotionModalBackdrop>
        )}
      </AnimatePresence>
    );
  });
