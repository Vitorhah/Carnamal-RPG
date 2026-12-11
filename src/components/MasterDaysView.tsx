import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import type { UseDayCycleSyncReturn } from "../services/useDayCycleSync";
import {
  DAY_CYCLE_QUICK_ADVANCE_HOURS,
  DAY_CYCLE_QUICK_REWIND_HOURS,
  MINUTES_PER_DAY,
  RS_CHRISTMAS_SUNRISE_MINUTES,
  RS_CHRISTMAS_SUNSET_MINUTES,
  formatBrasiliaTime,
  formatDurationPt,
} from "../utils/dayCycle";
import { DayIconSvg, NightIconSvg } from "./DayNightIcons";
import { TemperatureConditionIconSvg } from "./TemperatureIcons";
import { CLINICAL_EASE } from "./MotionPrimitives";

export interface MasterDaysViewProps {
  dayCycle: UseDayCycleSyncReturn;
}

export const MasterDaysView: React.FC<MasterDaysViewProps> = ({ dayCycle }) => {
  const {
    state,
    isNight,
    formattedTime,
    temperature,
    nextTransition,
    isSaving,
    syncError,
  } = dayCycle;

  const [manualHour, setManualHour] = useState(() =>
    Math.floor(state.minuteOfDay / 60),
  );
  const [manualMinute, setManualMinute] = useState(() => state.minuteOfDay % 60);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setManualHour(Math.floor(state.minuteOfDay / 60));
    setManualMinute(state.minuteOfDay % 60);
  }, [state.minuteOfDay]);

  const handleAction = async (
    action: () => Promise<{ ok: boolean; error?: string }>,
    successText: string,
  ) => {
    setFeedback(null);
    const res = await action();
    if (!res.ok) {
      setFeedback({
        type: "error",
        text: res.error || "Não foi possível sincronizar a alteração.",
      });
    } else {
      setFeedback({ type: "success", text: successText });
    }
  };

  const handleApplyManualTime = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Math.min(23, Math.floor(manualHour)));
    const m = Math.max(0, Math.min(59, Math.floor(manualMinute)));
    await handleAction(
      () => dayCycle.setTime(h, m),
      `Horário atualizado para ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")} BRT.`,
    );
  };

  const handleConfirmReset = async () => {
    setConfirmingReset(false);
    await handleAction(
      () => dayCycle.resetDays(),
      "Contagem resetada para o Dia 1 no horário atual de Brasília.",
    );
  };

  // Percentuais para a barra cronológica de 24h (00:00 -> 24:00)
  const sunrisePct = (RS_CHRISTMAS_SUNRISE_MINUTES / MINUTES_PER_DAY) * 100;
  const sunsetPct = (RS_CHRISTMAS_SUNSET_MINUTES / MINUTES_PER_DAY) * 100;
  const currentPct = (state.minuteOfDay / MINUTES_PER_DAY) * 100;

  return (
    <div
      data-testid="master-days-view"
      className="max-w-4xl mx-auto flex flex-col gap-4 px-3 sm:px-4 font-mono my-4"
    >
      {/* CABEÇALHO + CONTADOR DE DIAS EM DESTAQUE */}
      <section
        aria-label="Status Atual do Sistema de Dias"
        className={`bg-[#0c0c10] border rounded-none p-4 sm:p-6 relative overflow-hidden transition-colors duration-300 ${
          isNight ? "border-[#2f3a5c]" : "border-[#8f171c]/55"
        }`}
      >
        <div
          className={`h-[2px] w-full absolute top-0 left-0 transition-colors duration-300 ${
            isNight ? "bg-[#6d85c7]" : "bg-[var(--op-red-bright)]"
          }`}
          aria-hidden="true"
        />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          {/* Bloco Principal: Ícone + Dia Destacado + Estado Dia/Noite */}
          <div className="flex items-center gap-4 min-w-0">
            <div
              data-testid="master-days-period-icon"
              className={`w-16 h-16 sm:w-20 sm:h-20 border flex items-center justify-center shrink-0 transition-colors duration-300 ${
                isNight
                  ? "bg-[#0d1122] border-[#3d4d7a] text-[#b4c6fa]"
                  : "bg-[#1a0d0e] border-[#8f171c]/70 text-[#e9c46a]"
              }`}
            >
              {isNight ? <NightIconSvg size={36} /> : <DayIconSvg size={36} />}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] uppercase tracking-[0.2em] text-[#8c8d9c]">
                  Ciclo da Campanha
                </span>
                <span
                  data-testid="master-days-period-badge"
                  className={`text-[10px] px-2 py-0.5 border uppercase tracking-[0.18em] font-bold ${
                    isNight
                      ? "bg-[#121830] border-[#4b5e94] text-[#c7d6ff]"
                      : "bg-[#22110b] border-[#b58732]/70 text-[#f3d27a]"
                  }`}
                >
                  {isNight ? "Noite" : "Dia"}
                </span>
              </div>

              <div className="flex items-baseline gap-3 mt-1 flex-wrap">
                <h2
                  data-testid="master-days-counter"
                  className="text-3xl sm:text-4xl font-bold text-white uppercase tracking-wider tabular-nums leading-none"
                >
                  Dia {state.day}
                </h2>
                <span
                  data-testid="master-days-clock"
                  className={`text-lg sm:text-xl font-bold tabular-nums ${
                    isNight ? "text-[#9fb5f0]" : "text-[#e9c46a]"
                  }`}
                >
                  {formattedTime} <span className="text-xs text-[#787989]">BRT</span>
                </span>
                <span
                  data-testid="master-days-temperature"
                  className={`inline-flex items-center gap-1.5 text-sm sm:text-base font-bold tabular-nums px-2 py-0.5 border ${
                    temperature.condition === "cold"
                      ? "bg-[#0c1626] border-[#3b82f6]/45 text-[#bfdbfe]"
                      : temperature.condition === "warm"
                        ? "bg-[#221409] border-[#f59e0b]/50 text-[#fde68a]"
                        : "bg-[#13141c] border-[#2e3040] text-[#e2e4ee]"
                  }`}
                  title={`Temperatura ambiente: ${temperature.formatted} · ${temperature.conditionLabel} (${temperature.phaseLabel})`}
                >
                  <TemperatureConditionIconSvg
                    condition={temperature.condition}
                    size={15}
                  />
                  <span>{temperature.formatted}</span>
                  <span className="text-[10px] uppercase tracking-wider opacity-80">
                    {temperature.conditionLabel}
                  </span>
                </span>
              </div>

              <p className="text-xs text-[#8c8d9c] mt-1.5">
                {nextTransition.nextPeriod === "night"
                  ? `Anoitece às ${formatBrasiliaTime(RS_CHRISTMAS_SUNSET_MINUTES)} (em ${formatDurationPt(nextTransition.remainingMinutes)})`
                  : `Amanhece às ${formatBrasiliaTime(RS_CHRISTMAS_SUNRISE_MINUTES)} (em ${formatDurationPt(nextTransition.remainingMinutes)})`}
              </p>
            </div>
          </div>

          {/* Controle Rápido de Dia (- / +) */}
          <div className="flex items-center gap-1.5 self-start md:self-center shrink-0">
            <button
              type="button"
              disabled={isSaving || state.day <= 1}
              onClick={() =>
                handleAction(
                  () => dayCycle.setDay(state.day - 1),
                  `Dia ajustado para Dia ${Math.max(1, state.day - 1)}.`,
                )
              }
              aria-label="Diminuir 1 dia"
              className="min-w-[44px] min-h-[44px] bg-[#13131b] hover:bg-[#1d1d29] disabled:opacity-40 disabled:cursor-not-allowed border border-[#2a2a36] text-[#d4d4df] hover:text-white flex items-center justify-center rounded-none cursor-pointer touch-manipulation transition-colors"
            >
              <Minus size={15} />
            </button>
            <div className="min-h-[44px] px-3 bg-[#09090d] border border-[#22222c] flex flex-col items-center justify-center min-w-[68px]">
              <span className="text-[9px] uppercase tracking-widest text-[#787989]">
                Dia
              </span>
              <span className="text-sm font-bold text-white tabular-nums leading-tight">
                {state.day}
              </span>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={() =>
                handleAction(
                  () => dayCycle.setDay(state.day + 1),
                  `Dia ajustado para Dia ${state.day + 1}.`,
                )
              }
              aria-label="Aumentar 1 dia"
              className="min-w-[44px] min-h-[44px] bg-[#13131b] hover:bg-[#1d1d29] disabled:opacity-40 disabled:cursor-not-allowed border border-[#2a2a36] text-[#d4d4df] hover:text-white flex items-center justify-center rounded-none cursor-pointer touch-manipulation transition-colors"
            >
              <Plus size={15} />
            </button>
          </div>
        </div>

        {/* Linha do Tempo 24h (Referência Natal no Rio Grande do Sul - BRT) */}
        <div className="mt-5 pt-4 border-t border-[#1c1c24]">
          <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-[#828392] mb-2 flex-wrap">
            <span>Horário de Brasília (BRT) · Referência Natal / RS</span>
            <span className="tabular-nums">
              Amanhecer 05:20 · Anoitecer 19:30
            </span>
          </div>

          <div
            className="relative h-3 w-full bg-[#090b15] border border-[#24283a] overflow-hidden"
            aria-hidden="true"
          >
            {/* Faixa diurna (05:20 -> 19:30) */}
            <div
              className="absolute top-0 bottom-0 bg-gradient-to-r from-[#6d2424] via-[#b57a30] to-[#6d2424] opacity-75"
              style={{
                left: `${sunrisePct}%`,
                width: `${sunsetPct - sunrisePct}%`,
              }}
            />
            {/* Marcador do horário atual */}
            <div
              className="absolute top-0 bottom-0 w-[3px] bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] transition-all duration-300"
              style={{ left: `calc(${currentPct}% - 1.5px)` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-[#6d6e7c] tabular-nums mt-1">
            <span>00:00</span>
            <span>05:20</span>
            <span>12:00</span>
            <span>19:30</span>
            <span>23:59</span>
          </div>
        </div>
      </section>

      {/* BOTÕES RÁPIDOS DE AJUSTE (-7h, -1h, +1h, +2h, +5h, +7h, +12h, +24h) */}
      <section
        aria-label="Ajustar Horas Rapidamente"
        className="bg-[#0c0c10] border border-[#202028] rounded-none p-4 sm:p-5 flex flex-col gap-3.5"
      >
        <div className="flex items-center justify-between gap-2 border-b border-[#1c1c24] pb-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Clock size={15} className="text-[var(--op-red-bright)]" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Ajustar Tempo
            </h3>
          </div>
          <span className="text-[10px] uppercase tracking-wider text-[#787989]">
            -1 Fome / 4h · -1 Sede / 2h · Teste diário às 06:00+
          </span>
        </div>

        <div className="grid grid-cols-4 lg:grid-cols-8 gap-2">
          {DAY_CYCLE_QUICK_REWIND_HOURS.map((hours) => {
            const absHours = Math.abs(hours);
            const isAtFloor = state.day <= 1 && state.minuteOfDay === 0;
            return (
              <button
                key={hours}
                type="button"
                disabled={isSaving || isAtFloor}
                data-testid={`day-rewind-${absHours}h`}
                onClick={() =>
                  handleAction(
                    () => dayCycle.advanceHours(hours),
                    `Tempo retrocedido em -${absHours}h.`,
                  )
                }
                className="min-h-[52px] px-2 py-2 bg-[#0f111a] hover:bg-[#151a2c] active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed border border-[#2c3248] hover:border-[#6d85c7]/80 text-[#dce6ff] rounded-none flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-manipulation transition-all"
              >
                <span className="text-sm font-bold tabular-nums">-{absHours}h</span>
                <span className="text-[9px] uppercase tracking-wider text-[#7f8ca8]">
                  Voltar
                </span>
              </button>
            );
          })}
          {DAY_CYCLE_QUICK_ADVANCE_HOURS.map((hours) => (
            <button
              key={hours}
              type="button"
              disabled={isSaving}
              data-testid={`day-advance-${hours}h`}
              onClick={() =>
                handleAction(
                  () => dayCycle.advanceHours(hours),
                  `Tempo avançado em +${hours}h.`,
                )
              }
              className="min-h-[52px] px-2 py-2 bg-[#12121a] hover:bg-[#1e1217] active:scale-[0.97] disabled:opacity-50 disabled:cursor-not-allowed border border-[#2a2a36] hover:border-[#8f171c]/80 text-white rounded-none flex flex-col items-center justify-center gap-0.5 cursor-pointer touch-manipulation transition-all"
            >
              <span className="text-sm font-bold tabular-nums">+{hours}h</span>
              <span className="text-[9px] uppercase tracking-wider text-[#828392]">
                {hours === 24 ? "+1 Dia" : hours === 12 ? "Meio Dia" : "Avançar"}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ATALHOS DE PERÍODO, AJUSTE MANUAL E RESET */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Período & Horário de Brasília */}
        <section
          aria-label="Atalhos de Período e Horário"
          className="bg-[#0c0c10] border border-[#202028] rounded-none p-4 sm:p-5 flex flex-col gap-3.5"
        >
          <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-[#1c1c24] pb-2.5">
            Definir Período / Horário (BRT)
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={isSaving}
              data-testid="day-preset-day"
              onClick={() =>
                handleAction(
                  () => dayCycle.setPeriodPreset("day"),
                  "Período alterado para Dia (08:00 BRT).",
                )
              }
              className={`min-h-[46px] px-3 py-2 border rounded-none flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider cursor-pointer touch-manipulation transition-all disabled:opacity-50 ${
                !isNight
                  ? "bg-[#22120d] border-[#c9972c]/80 text-[#f5d580]"
                  : "bg-[#12121a] border-[#282834] hover:border-[#c9972c]/50 text-[#c2c3d0] hover:text-white"
              }`}
            >
              <DayIconSvg size={16} />
              <span>Dia (08:00)</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              data-testid="day-preset-night"
              onClick={() =>
                handleAction(
                  () => dayCycle.setPeriodPreset("night"),
                  "Período alterado para Noite (20:00 BRT).",
                )
              }
              className={`min-h-[46px] px-3 py-2 border rounded-none flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-wider cursor-pointer touch-manipulation transition-all disabled:opacity-50 ${
                isNight
                  ? "bg-[#121830] border-[#5f76b8] text-[#cfe0ff]"
                  : "bg-[#12121a] border-[#282834] hover:border-[#5f76b8]/60 text-[#c2c3d0] hover:text-white"
              }`}
            >
              <NightIconSvg size={16} />
              <span>Noite (20:00)</span>
            </button>
          </div>

          <button
            type="button"
            disabled={isSaving}
            data-testid="day-sync-brasilia-btn"
            onClick={() =>
              handleAction(
                () => dayCycle.syncToBrasiliaNow(),
                "Relógio sincronizado com o horário atual de Brasília (BRT).",
              )
            }
            className="min-h-[44px] w-full px-3 py-2 bg-[#14141d] hover:bg-[#1d1d2a] border border-[#2d2d3d] hover:border-white/30 text-[#d4d4df] hover:text-white text-xs font-bold uppercase tracking-wider rounded-none flex items-center justify-center gap-2 cursor-pointer touch-manipulation transition-colors disabled:opacity-50"
          >
            <RefreshCw size={14} />
            <span>Usar Horário Atual de Brasília</span>
          </button>

          <form
            onSubmit={handleApplyManualTime}
            className="flex items-center gap-2 pt-1"
          >
            <div className="flex-1 flex items-center gap-1.5">
              <label htmlFor="master-days-manual-hour" className="sr-only">
                Hora (BRT 24h)
              </label>
              <select
                id="master-days-manual-hour"
                value={manualHour}
                onChange={(e) => setManualHour(Number(e.target.value))}
                disabled={isSaving}
                className="flex-1 min-h-[44px] bg-[#08080b] border border-[#262632] focus:border-[var(--op-red-bright)] text-white text-sm font-mono px-2.5 rounded-none outline-none tabular-nums cursor-pointer"
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h} className="bg-[#0c0c10] text-white">
                    {String(h).padStart(2, "0")}h
                  </option>
                ))}
              </select>
              <span className="text-[#787989] font-bold">:</span>
              <label htmlFor="master-days-manual-minute" className="sr-only">
                Minuto (BRT)
              </label>
              <select
                id="master-days-manual-minute"
                value={manualMinute}
                onChange={(e) => setManualMinute(Number(e.target.value))}
                disabled={isSaving}
                className="flex-1 min-h-[44px] bg-[#08080b] border border-[#262632] focus:border-[var(--op-red-bright)] text-white text-sm font-mono px-2.5 rounded-none outline-none tabular-nums cursor-pointer"
              >
                {Array.from({ length: 12 }, (_, idx) => {
                  const m = idx * 5;
                  return (
                    <option key={m} value={m} className="bg-[#0c0c10] text-white">
                      {String(m).padStart(2, "0")}min
                    </option>
                  );
                })}
                {manualMinute % 5 !== 0 && (
                  <option value={manualMinute} className="bg-[#0c0c10] text-white">
                    {String(manualMinute).padStart(2, "0")}min
                  </option>
                )}
              </select>
            </div>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-[44px] px-4 bg-[#1a0d10] hover:bg-[#2a1216] border border-[#8f171c]/60 text-white text-xs font-bold uppercase tracking-wider rounded-none cursor-pointer touch-manipulation transition-colors disabled:opacity-50 shrink-0"
            >
              Aplicar
            </button>
          </form>
        </section>

        {/* Resetar Dias */}
        <section
          aria-label="Resetar Contagem de Dias"
          className="bg-[#0c0c10] border border-[#202028] rounded-none p-4 sm:p-5 flex flex-col justify-between gap-4"
        >
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider border-b border-[#1c1c24] pb-2.5">
              Resetar Contagem de Dias
            </h3>
            <p className="text-xs text-[#8c8d9c] mt-3 leading-relaxed">
              Reinicia a campanha para o <strong className="text-white">Dia 1</strong> ajustado ao horário atual de Brasília, atualizando imediatamente todos os jogadores conectados à sala ({dayCycle.roomId}).
            </p>
          </div>

          <div className="flex flex-col gap-2">
            {!confirmingReset ? (
              <button
                type="button"
                disabled={isSaving}
                data-testid="day-reset-btn"
                onClick={() => {
                  setFeedback(null);
                  setConfirmingReset(true);
                }}
                className="min-h-[44px] w-full px-4 py-2.5 bg-gradient-to-r from-[#8f171c] to-[#5c0e12] hover:from-[#b52a30] hover:to-[#7a1319] active:scale-[0.98] disabled:opacity-50 border border-[#ff8085]/35 text-white text-xs font-bold uppercase tracking-wider rounded-none flex items-center justify-center gap-2 cursor-pointer touch-manipulation transition-all"
              >
                {isSaving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RotateCcw size={14} />
                )}
                <span>Resetar Dias</span>
              </button>
            ) : (
              <div className="bg-[#190a0d] border border-[#8f171c]/80 p-3 flex flex-col gap-2.5">
                <p className="text-xs text-[#ffc9cc]">
                  Confirmar reset para o <strong>Dia 1</strong> para toda a mesa?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmingReset(false)}
                    className="flex-1 min-h-[44px] px-3 bg-[#14141c] hover:bg-[#1f1f2c] border border-[#2c2c38] text-[#c4c5d2] text-xs font-bold uppercase tracking-wider rounded-none cursor-pointer touch-manipulation"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    data-testid="day-reset-confirm-btn"
                    onClick={handleConfirmReset}
                    className="flex-1 min-h-[44px] px-3 bg-[#b52a30] hover:bg-[#cf343b] border border-[#ff8085]/45 text-white text-xs font-bold uppercase tracking-wider rounded-none cursor-pointer touch-manipulation"
                  >
                    Confirmar Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* FEEDBACK DE SINCRONIZAÇÃO */}
      <AnimatePresence initial={false}>
        {(feedback || syncError) && (
          <motion.div
            key={feedback?.text || syncError}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: CLINICAL_EASE }}
            role="status"
            className={`px-3.5 py-2.5 text-xs border flex items-center gap-2 ${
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
    </div>
  );
};
