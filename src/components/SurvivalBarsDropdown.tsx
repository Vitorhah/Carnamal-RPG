import React, { useState } from "react";
import { ChevronDown, Dices, Minus, Plus } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { SurvivalBarKind, SurvivalBarsState } from "../types/survivalBars";
import {
  adjustSurvivalBarValue,
  getSurvivalStageRule,
  toggleSurvivalBarSquare,
} from "../utils/survivalBars";
import { HungerIconSvg, ThirstIconSvg } from "./SurvivalIcons";
import { CLINICAL_EASE } from "./MotionPrimitives";

export interface SurvivalBarsDropdownProps {
  survival: SurvivalBarsState;
  onChange: (next: SurvivalBarsState) => void;
  onOpenPendingCheck?: () => void;
  isRlMode?: boolean;
}

interface SurvivalRowConfig {
  kind: SurvivalBarKind;
  label: string;
  icon: React.ReactNode;
  accentTextClass: string;
  fillClass: string;
  activeBorderClass: string;
}

const SURVIVAL_ROWS: SurvivalRowConfig[] = [
  {
    kind: "hunger",
    label: "Fome",
    icon: <HungerIconSvg size={15} />,
    accentTextClass: "text-[#fb923c]",
    fillClass: "bg-[#f97316] border-[#fdba74]/70",
    activeBorderClass: "hover:border-[#f97316]/70",
  },
  {
    kind: "thirst",
    label: "Sede",
    icon: <ThirstIconSvg size={15} />,
    accentTextClass: "text-[#7dd3fc]",
    fillClass: "bg-[#38bdf8] border-[#bae6fd]/75",
    activeBorderClass: "hover:border-[#38bdf8]/70",
  },
];

/**
 * Barras de Fome (laranja) e Sede (azul claro) em quadrados segmentados no estilo dos timers,
 * posicionadas diretamente abaixo do indicador de Dias na ficha e recolhidas por padrão por uma flecha.
 */
export const SurvivalBarsDropdown: React.FC<SurvivalBarsDropdownProps> = ({
  survival,
  onChange,
  onOpenPendingCheck,
  isRlMode = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const pendingCheck = survival.pendingCheck ?? null;
  const conditions = survival.conditions;

  return (
    <div
      data-testid="survival-bars-widget"
      className="flex flex-col items-end pointer-events-auto"
    >
      {/* Flecha minimalista por padrão escondendo as barras */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="survival-bars-panel"
        aria-label={
          pendingCheck
            ? `Teste diário pendente (Dia ${pendingCheck.day}) — ${isOpen ? "Ocultar" : "Mostrar"} barras de Fome e Sede`
            : isOpen
              ? "Ocultar barras de Fome e Sede"
              : "Mostrar barras de Fome e Sede"
        }
        title={
          pendingCheck
            ? `Teste diário pendente (Dia ${pendingCheck.day} · 06:00+)`
            : isOpen
              ? "Ocultar Fome e Sede"
              : "Fome e Sede"
        }
        data-testid="survival-bars-toggle"
        data-has-pending-check={pendingCheck ? "true" : "false"}
        className={`relative min-w-[44px] min-h-[26px] px-1.5 flex items-center justify-center bg-transparent border-0 hover:text-white active:scale-95 transition-all cursor-pointer select-none touch-manipulation drop-shadow-[0_2px_5px_rgba(0,0,0,0.95)] ${
          pendingCheck
            ? pendingCheck.kind === "hunger"
              ? "text-[#fb923c]"
              : "text-[#7dd3fc]"
            : "text-[#c9cbd8]"
        }`}
      >
        <ChevronDown
          size={17}
          className={`transition-transform duration-200 ${
            isOpen ? "rotate-180 text-white" : ""
          }`}
        />
        {pendingCheck && !isOpen && (
          <span
            aria-hidden="true"
            className="w-1.5 h-1.5 rounded-full bg-[#ef4444] absolute top-1 right-2 animate-pulse"
          />
        )}
      </button>

      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            id="survival-bars-panel"
            data-testid="survival-bars-panel"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: CLINICAL_EASE }}
            className={`mt-1 w-[248px] sm:w-[268px] bg-[#0a0a0f]/95 border rounded-none p-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.88)] font-mono flex flex-col gap-2.5 ${
              isRlMode ? "border-[#6e1a21]/80" : "border-[#282836]"
            }`}
          >
            {SURVIVAL_ROWS.map((row) => {
              const metric = survival[row.kind];
              const stageLevel =
                row.kind === "hunger"
                  ? conditions?.hungerStage ?? 0
                  : conditions?.thirstStage ?? 0;
              const stageRule =
                stageLevel > 0
                  ? getSurvivalStageRule(row.kind, stageLevel as 1 | 2 | 3)
                  : null;

              return (
                <div
                  key={row.kind}
                  data-testid={`survival-bar-${row.kind}`}
                  className="bg-[#08080c] border border-[#22222e] px-2.5 py-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className={`shrink-0 ${row.accentTextClass}`}>
                        {row.icon}
                      </span>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                        {row.label}
                      </span>
                      {stageRule && (
                        <span
                          data-testid={`survival-${row.kind}-stage`}
                          title={`${stageRule.label} (${stageRule.severity}): ${stageRule.penalty}`}
                          className={`text-[9px] font-bold uppercase px-1 py-0.5 border leading-none ${
                            stageLevel === 3
                              ? "bg-[#2a0a0f] border-[#ef4444]/80 text-[#fca5a5]"
                              : row.kind === "hunger"
                                ? "bg-[#241309] border-[#f97316]/70 text-[#fed7aa]"
                                : "bg-[#0d1c27] border-[#38bdf8]/70 text-[#bae6fd]"
                          }`}
                        >
                          {stageLevel === 1 ? "I" : stageLevel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={metric.current <= 0}
                        onClick={() =>
                          onChange(adjustSurvivalBarValue(survival, row.kind, -1))
                        }
                        aria-label={`Diminuir ${row.label}`}
                        data-testid={`survival-${row.kind}-minus`}
                        className="w-6 h-6 bg-[#12121a] hover:bg-[#1c1c28] disabled:opacity-35 disabled:cursor-not-allowed border border-[#262634] text-[#b4b6c6] hover:text-white flex items-center justify-center rounded-none cursor-pointer touch-manipulation transition-colors"
                      >
                        <Minus size={11} />
                      </button>

                      <span
                        data-testid={`survival-${row.kind}-count`}
                        className={`text-[11px] font-bold tabular-nums min-w-[28px] text-center ${row.accentTextClass}`}
                      >
                        {metric.current}/{metric.max}
                      </span>

                      <button
                        type="button"
                        disabled={metric.current >= metric.max}
                        onClick={() =>
                          onChange(adjustSurvivalBarValue(survival, row.kind, 1))
                        }
                        aria-label={`Aumentar ${row.label}`}
                        data-testid={`survival-${row.kind}-plus`}
                        className="w-6 h-6 bg-[#12121a] hover:bg-[#1c1c28] disabled:opacity-35 disabled:cursor-not-allowed border border-[#262634] text-[#b4b6c6] hover:text-white flex items-center justify-center rounded-none cursor-pointer touch-manipulation transition-colors"
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </div>

                  {/* Quadrados no mesmo estilo dos timers (Relógios de Tensão) */}
                  <div
                    className="grid gap-1"
                    style={{
                      gridTemplateColumns: `repeat(${metric.max}, minmax(0, 1fr))`,
                    }}
                    role="group"
                    aria-label={`Barra de ${row.label}: ${metric.current} de ${metric.max}`}
                  >
                    {Array.from({ length: metric.max }).map((_, idx) => {
                      const isFilled = idx < metric.current;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            onChange(
                              toggleSurvivalBarSquare(survival, row.kind, idx),
                            )
                          }
                          aria-label={`${row.label} quadrado ${idx + 1} de ${metric.max}`}
                          aria-pressed={isFilled}
                          data-testid={`survival-${row.kind}-square-${idx}`}
                          data-filled={isFilled ? "true" : "false"}
                          className="group py-1.5 -my-1 flex items-center justify-center bg-transparent border-0 cursor-pointer touch-manipulation focus:outline-none"
                        >
                          <span
                            className={`w-full h-2.5 border transition-colors ${
                              isFilled
                                ? row.fillClass
                                : `bg-[#12121a] border-[#262634] ${row.activeBorderClass}`
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {pendingCheck && onOpenPendingCheck && (
              <button
                type="button"
                data-testid="survival-open-pending-check-btn"
                onClick={() => {
                  setIsOpen(false);
                  onOpenPendingCheck();
                }}
                className="w-full min-h-[38px] px-2.5 py-1.5 bg-[#1e0b0e] hover:bg-[#2d1014] border border-[#8f171c]/80 text-[#fecaca] text-[10px] font-bold uppercase tracking-wider flex items-center justify-between gap-2 cursor-pointer touch-manipulation transition-colors"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Dices size={12} className="shrink-0 text-[#ef4444]" />
                  <span>
                    Teste Dia {pendingCheck.day} ({pendingCheck.attribute})
                  </span>
                </span>
                <span className="tabular-nums text-white shrink-0">
                  Dif. {pendingCheck.difficulty}
                </span>
              </button>
            )}

            <div className="pt-1 border-t border-[#1e1e29] flex items-center justify-between text-[10px] text-[#7c7e8f] tabular-nums">
              <span>-1 Fome / 4h</span>
              <span>-1 Sede / 2h</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
