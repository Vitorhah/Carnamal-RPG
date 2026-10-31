import React, { useState } from "react";
import {
  Files,
  Plus,
  Trash2,
  Copy,
  Cloud,
  CloudOff,
  Maximize2,
  Heart,
  Zap,
  Brain,
  FileText,
  Edit2,
  X,
  Shield,
  Activity,
  Check,
} from "lucide-react";
import { StatMathInput } from "./StatMathInput";
import {
  StatusEffectItem,
  STATUS_COLOR_PALETTE,
  normalizeStatusEffects,
  PericiaItem,
  VALID_PERICIA_DICE,
  normalizePericias,
  DEFAULT_PERICIAS,
} from "../types";

const QUICK_STATUS_PRESETS: StatusEffectItem[] = [
  { name: "Envenenado", color: "#22c55e" },
  { name: "Atordoado", color: "#eab308" },
  { name: "Sangrando", color: "#ef4444" },
  { name: "Queimando", color: "#f97316" },
  { name: "Amedrontado", color: "#a855f7" },
  { name: "Exausto", color: "#94a3b8" },
  { name: "Fortalecido", color: "#3b82f6" },
  { name: "Cego", color: "#ec4899" },
];

export interface MasterExtrasViewProps {
  extraFichas: any[];
  setExtraFichas: React.Dispatch<React.SetStateAction<any[]>>;
  defaultState: any;
  activeFichaId: string;
  setActiveFichaId: (id: string) => void;
  setCurrentPage: (page: string) => void;
  setMestreTab: (tab: "fichas" | "ost" | "extras" | "handouts") => void;
  toggleFichaSync: (ficha: any) => void;
  supabase: any;
  currentGlobalMode?: "demologia" | "rl";
}

export function MasterExtrasView({
  extraFichas,
  setExtraFichas,
  defaultState,
  activeFichaId,
  setActiveFichaId,
  setCurrentPage,
  setMestreTab,
  toggleFichaSync,
  supabase,
  currentGlobalMode = "demologia",
}: MasterExtrasViewProps) {
  const [deletingFichaId, setDeletingFichaId] = useState<string | null>(null);
  const [editingStatusFichaId, setEditingStatusFichaId] = useState<string | null>(null);
  const [statusNameInput, setStatusNameInput] = useState("");
  const [statusColorInput, setStatusColorInput] = useState("#ef4444");
  const [editingPericiaKey, setEditingPericiaKey] = useState<{ fichaId: string; periciaId: string } | null>(null);

  const handleAddNew = () => {
    setExtraFichas([
      {
        ...defaultState,
        id: Date.now().toString(),
        name: `Ficha Extra ${extraFichas.length + 1}`,
        notes: "",
        statusEffects: [],
        pericias: DEFAULT_PERICIAS.map((p) => ({
          ...p,
          id: `pericia_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        })),
      },
      ...extraFichas,
    ]);
  };

  const handleDuplicate = (ficha: any) => {
    const cloned = {
      ...defaultState,
      ...ficha,
      id: Date.now().toString() + Math.random().toString(36).substring(2, 6),
      name: `${ficha.name || "Extra"} (Cópia)`,
      statusEffects: normalizeStatusEffects(ficha.statusEffects),
      pericias: normalizePericias(ficha.pericias).map((p) => ({
        ...p,
        id: `pericia_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      })),
      synchronized: false,
      last_local_edit: undefined,
    };
    setExtraFichas([cloned, ...extraFichas]);
  };

  const handleDeleteConfirm = async (ficha: any) => {
    if (ficha.synchronized) {
      await supabase
        .from("players")
        .delete()
        .eq("id", `EXTRA_FICHA_${ficha.id}`)
        .catch(console.error);
    }
    setExtraFichas(extraFichas.filter((f) => f.id !== ficha.id));
    if (activeFichaId === ficha.id) {
      setActiveFichaId("main");
      setCurrentPage("mestre");
    }
    setDeletingFichaId(null);
  };

  const handleUpdateFichaStatusEffects = (fichaId: string, nextEffects: StatusEffectItem[]) => {
    setExtraFichas((prev) =>
      prev.map((f) =>
        f.id === fichaId
          ? {
              ...f,
              statusEffects: nextEffects,
              last_local_edit: f.synchronized ? Date.now() : undefined,
            }
          : f,
      ),
    );
  };

  const handleTogglePresetStatus = (ficha: any, preset: StatusEffectItem) => {
    const current = normalizeStatusEffects(ficha.statusEffects);
    const exists = current.some((s) => s.name.toLowerCase() === preset.name.toLowerCase());
    const next = exists
      ? current.filter((s) => s.name.toLowerCase() !== preset.name.toLowerCase())
      : [...current, { name: preset.name, color: preset.color }];
    handleUpdateFichaStatusEffects(ficha.id, next);
  };

  const handleAddCustomStatus = (ficha: any) => {
    const trimmed = statusNameInput.trim();
    if (!trimmed) return;
    const current = normalizeStatusEffects(ficha.statusEffects);
    const existsIndex = current.findIndex((s) => s.name.toLowerCase() === trimmed.toLowerCase());
    const color = statusColorInput || "#ef4444";
    let next: StatusEffectItem[];
    if (existsIndex >= 0) {
      next = current.map((s, idx) => (idx === existsIndex ? { name: trimmed, color } : s));
    } else {
      next = [...current, { name: trimmed, color }];
    }
    handleUpdateFichaStatusEffects(ficha.id, next);
    setStatusNameInput("");
  };

  const handleRemoveStatus = (ficha: any, name: string) => {
    const current = normalizeStatusEffects(ficha.statusEffects);
    const next = current.filter((s) => s.name.toLowerCase() !== name.toLowerCase());
    handleUpdateFichaStatusEffects(ficha.id, next);
  };

  const handleUpdateFichaPericias = (fichaId: string, nextPericias: PericiaItem[]) => {
    setExtraFichas((prev) =>
      prev.map((f) =>
        f.id === fichaId
          ? {
              ...f,
              pericias: nextPericias,
              last_local_edit: f.synchronized ? Date.now() : undefined,
            }
          : f,
      ),
    );
  };

  const handleTogglePericiaActive = (ficha: any, periciaId: string) => {
    const current = normalizePericias(ficha.pericias);
    const next = current.map((p) =>
      p.id === periciaId ? { ...p, active: !p.active } : p,
    );
    handleUpdateFichaPericias(ficha.id, next);
  };

  const handleAddPericiaToFicha = (ficha: any) => {
    const current = normalizePericias(ficha.pericias);
    const newId = `pericia_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const created: PericiaItem = {
      id: newId,
      name: "Nova Perícia",
      desc: "Quando a condição for cumprida recebe buffs/debuffs",
      active: false,
      fsBuff: "1d4",
      fsDebuff: "",
      mtBuff: "",
      mtDebuff: "",
    };
    handleUpdateFichaPericias(ficha.id, [...current, created]);
    setEditingPericiaKey({ fichaId: ficha.id, periciaId: newId });
  };

  const handleUpdatePericiaField = (
    ficha: any,
    periciaId: string,
    field: keyof PericiaItem,
    val: any,
  ) => {
    const current = normalizePericias(ficha.pericias);
    const next = current.map((p) =>
      p.id === periciaId ? { ...p, [field]: val } : p,
    );
    handleUpdateFichaPericias(ficha.id, next);
  };

  const handleRemovePericiaFromFicha = (ficha: any, periciaId: string) => {
    const current = normalizePericias(ficha.pericias);
    const next = current.filter((p) => p.id !== periciaId);
    handleUpdateFichaPericias(ficha.id, next);
    if (editingPericiaKey?.fichaId === ficha.id && editingPericiaKey?.periciaId === periciaId) {
      setEditingPericiaKey(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto flex flex-col gap-4 px-3 sm:px-4 font-mono my-4">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-[#0c0c10] border border-[#202028] rounded-none p-4">
        <div>
          <h2 className="text-sm font-bold text-white uppercase tracking-wider">
            Fichas Extras e NPCs
          </h2>
          <p className="text-xs text-[#828392] mt-0.5">
            Fichas complementares para NPCs e criaturas com suporte a sincronização.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[var(--op-red)] hover:bg-[var(--op-red-bright)] active:scale-95 text-white text-xs font-mono font-bold uppercase tracking-wider rounded-none transition-all cursor-pointer shrink-0 min-h-[44px] touch-manipulation border border-[#ff8085]/30"
        >
          <Plus size={15} />
          <span>Nova Ficha Extra</span>
        </button>
      </div>

      {/* Grid de Fichas Extras */}
      {extraFichas.length === 0 ? (
        <div className="py-14 text-center flex flex-col items-center justify-center bg-[#0c0c10] border border-[#202028] rounded-none">
          <Files size={32} className="text-[#626475] mb-2.5 opacity-60" />
          <h4 className="text-sm font-bold text-white uppercase tracking-wider">
            Nenhuma ficha extra cadastrada
          </h4>
          <p className="text-xs text-[#828392] max-w-xs mt-1">
            Toque no botão acima para adicionar uma ficha de NPC ou personagem secundário.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {extraFichas.map((ficha) => {
            const hpCurrent = ficha.hp?.current ?? ficha.hpCurrent ?? 100;
            const hpMax = ficha.hp?.max ?? ficha.hpMax ?? 100;
            const hpPct = Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) || 0;

            const peCurrent = ficha.pe?.current ?? 60;
            const peMax = ficha.pe?.max ?? 60;
            const pePct = Math.max(0, Math.min(100, (peCurrent / peMax) * 100)) || 0;

            const smCurrent = ficha.sm?.current ?? ficha.san?.current ?? 100;
            const smMax = ficha.sm?.max ?? ficha.san?.max ?? 100;
            const smPct = Math.max(0, Math.min(100, (smCurrent / smMax) * 100)) || 0;

            const skillsCount = ficha.skills?.length ?? 0;
            const variablesCount = Object.keys(ficha.variables || {}).length;

            return (
              <div
                key={ficha.id}
                className={`bg-[#0c0c10] border rounded-none p-4 flex flex-col justify-between transition-all ${
                  ficha.synchronized
                    ? "border-[var(--op-red)]/60"
                    : "border-[#202028] hover:border-[#2c2c38]"
                }`}
              >
                <div>
                  {/* Topo do Card */}
                  <div className="flex justify-between items-start mb-3 gap-2">
                    <div className="flex-1 min-w-0">
                      {ficha.synchronized && (
                        <span className="inline-flex items-center gap-1.5 text-[10px] text-[var(--op-red-bright)] font-bold uppercase tracking-wider mb-1">
                          <span className="w-1.5 h-1.5 bg-[var(--op-red-bright)] rounded-full" />
                          Sincronizado
                        </span>
                      )}

                      <input
                        type="text"
                        value={ficha.name}
                        onChange={(e) => {
                          const newName = e.target.value;
                          setExtraFichas(
                            extraFichas.map((f) =>
                              f.id === ficha.id
                                ? {
                                    ...f,
                                    name: newName,
                                    last_local_edit: f.synchronized ? Date.now() : undefined,
                                  }
                                : f,
                            ),
                          );
                        }}
                        className="bg-transparent text-white font-bold text-sm border-b border-transparent focus:border-[var(--op-red)] outline-none w-full min-w-0 pb-1 uppercase tracking-wider"
                        placeholder="Nome da ficha..."
                      />
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleFichaSync(ficha)}
                        title={ficha.synchronized ? "Desativar sincronização" : "Sincronizar com a sessão"}
                        className={`p-2 rounded-none transition-all cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center active:scale-95 border ${
                          ficha.synchronized
                            ? "text-[#ff8085] bg-[#1e0a0d] border-[var(--op-red)]/60"
                            : "text-[#828392] hover:text-white bg-[#14141c] border-[#242430]"
                        }`}
                      >
                        {ficha.synchronized ? <Cloud size={14} /> : <CloudOff size={14} />}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDuplicate(ficha)}
                        title="Duplicar ficha"
                        className="p-2 text-[#828392] hover:text-white bg-[#14141c] border border-[#242430] rounded-none transition-all cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center active:scale-95"
                      >
                        <Copy size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingFichaId(ficha.id)}
                        className="p-2 text-[#828392] hover:text-red-400 bg-[#14141c] hover:bg-red-950/35 border border-[#242430] hover:border-red-900/50 rounded-none transition-all cursor-pointer min-h-[38px] min-w-[38px] flex items-center justify-center active:scale-95"
                        title="Excluir ficha"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {/* HP & Status Condicional */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                    {/* HP */}
                    <div className="bg-[#111117] border border-[#1e1e28] rounded-none p-2.5">
                      <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-1 font-bold uppercase tracking-wider">
                        <span className="text-[var(--op-red-bright)] flex items-center gap-1">
                          <Heart size={10} /> HP
                        </span>
                        <span>{hpCurrent}/{hpMax}</span>
                      </div>
                      <div className="h-1.5 bg-[#181820] rounded-none overflow-hidden mb-2">
                        <div
                          className="h-full bg-[var(--op-red)] transition-all duration-200"
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                      <div className="flex gap-1.5">
                        <div className="w-1/2">
                          <StatMathInput
                            value={hpCurrent}
                            onSave={(val) => {
                              setExtraFichas(
                                extraFichas.map((f) =>
                                  f.id === ficha.id
                                    ? {
                                        ...f,
                                        hp: { ...f.hp, current: val },
                                        last_local_edit: f.synchronized ? Date.now() : undefined,
                                      }
                                    : f,
                                ),
                              );
                            }}
                            className="w-full min-h-[34px] bg-[#0c0c10] border border-[#202028] focus:border-[var(--op-red)] text-white text-xs text-center py-1 rounded-none outline-none font-bold"
                            placeholder="Atual"
                          />
                        </div>
                        <div className="w-1/2">
                          <StatMathInput
                            value={hpMax}
                            onSave={(val) => {
                              setExtraFichas(
                                extraFichas.map((f) =>
                                  f.id === ficha.id
                                    ? {
                                        ...f,
                                        hp: { ...f.hp, max: val },
                                        last_local_edit: f.synchronized ? Date.now() : undefined,
                                      }
                                    : f,
                                ),
                              );
                            }}
                            className="w-full min-h-[34px] bg-[#0c0c10] border border-[#202028] focus:border-[var(--op-red)] text-[#828392] text-xs text-center py-1 rounded-none outline-none font-bold"
                            placeholder="Máx"
                          />
                        </div>
                      </div>
                    </div>

                    {currentGlobalMode === "rl" ? (
                      <div className="bg-[#08131c] border border-[#0284c7]/40 rounded-none p-2.5">
                        <div className="flex items-center justify-between text-[10px] text-[#7dd3fc] mb-1 font-bold uppercase tracking-wider">
                          <span className="text-[#38bdf8] flex items-center gap-1">
                            <Brain size={10} /> SN
                          </span>
                          <span>{smCurrent}/{smMax}</span>
                        </div>
                        <div className="h-1.5 bg-[#181820] rounded-none overflow-hidden mb-2">
                          <div
                            className="h-full bg-gradient-to-r from-[#0369a1] to-[#00b4d8] transition-all duration-200"
                            style={{ width: `${smPct}%` }}
                          />
                        </div>
                        <div className="flex gap-1.5">
                          <div className="w-1/2">
                            <StatMathInput
                              value={smCurrent}
                              onSave={(val) => {
                                setExtraFichas(
                                  extraFichas.map((f) =>
                                    f.id === ficha.id
                                      ? {
                                          ...f,
                                          sm: { ...(f.sm || f.san), current: val },
                                          san: { ...(f.sm || f.san), current: val },
                                          last_local_edit: f.synchronized ? Date.now() : undefined,
                                        }
                                      : f,
                                  ),
                                );
                              }}
                              className="w-full min-h-[34px] bg-[#0c0c10] border border-[#0284c7]/40 focus:border-[#38bdf8] text-white text-xs text-center py-1 rounded-none outline-none font-bold"
                              placeholder="Atual"
                            />
                          </div>
                          <div className="w-1/2">
                            <StatMathInput
                              value={smMax}
                              onSave={(val) => {
                                setExtraFichas(
                                  extraFichas.map((f) =>
                                    f.id === ficha.id
                                      ? {
                                          ...f,
                                          sm: { ...(f.sm || f.san), max: val },
                                          san: { ...(f.sm || f.san), max: val },
                                          last_local_edit: f.synchronized ? Date.now() : undefined,
                                        }
                                      : f,
                                  ),
                                );
                              }}
                              className="w-full min-h-[34px] bg-[#0c0c10] border border-[#0284c7]/40 focus:border-[#38bdf8] text-[#828392] text-xs text-center py-1 rounded-none outline-none font-bold"
                              placeholder="Máx"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-[#111117] border border-[#1e1e28] rounded-none p-2.5">
                        <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-1 font-bold uppercase tracking-wider">
                          <span className="text-yellow-500 flex items-center gap-1">
                            <Zap size={10} /> PE
                          </span>
                          <span>{peCurrent}/{peMax}</span>
                        </div>
                        <div className="h-1.5 bg-[#181820] rounded-none overflow-hidden mb-2">
                          <div
                            className="h-full bg-yellow-500 transition-all duration-200"
                            style={{ width: `${pePct}%` }}
                          />
                        </div>
                        <div className="flex gap-1.5">
                          <div className="w-1/2">
                            <StatMathInput
                              value={peCurrent}
                              onSave={(val) => {
                                setExtraFichas(
                                  extraFichas.map((f) =>
                                    f.id === ficha.id
                                      ? {
                                          ...f,
                                          pe: { ...f.pe, current: val },
                                          last_local_edit: f.synchronized ? Date.now() : undefined,
                                        }
                                      : f,
                                  ),
                                );
                              }}
                              className="w-full min-h-[34px] bg-[#0c0c10] border border-[#202028] focus:border-yellow-500 text-white text-xs text-center py-1 rounded-none outline-none font-bold"
                              placeholder="Atual"
                            />
                          </div>
                          <div className="w-1/2">
                            <StatMathInput
                              value={peMax}
                              onSave={(val) => {
                                setExtraFichas(
                                  extraFichas.map((f) =>
                                    f.id === ficha.id
                                      ? {
                                          ...f,
                                          pe: { ...f.pe, max: val },
                                          last_local_edit: f.synchronized ? Date.now() : undefined,
                                        }
                                      : f,
                                  ),
                                );
                              }}
                              className="w-full min-h-[34px] bg-[#0c0c10] border border-[#202028] focus:border-yellow-500 text-[#828392] text-xs text-center py-1 rounded-none outline-none font-bold"
                              placeholder="Máx"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Status Effects da Ficha Extra / NPC */}
                  {(() => {
                    const activeStatuses = normalizeStatusEffects(ficha.statusEffects);
                    const isEditingStatus = editingStatusFichaId === ficha.id;
                    const periciasList = normalizePericias(ficha.pericias);

                    return (
                      <>
                        <div className="mb-3 p-2.5 bg-[#0e0d14] border border-[#221e2a] rounded-none">
                          <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-1.5 font-bold uppercase tracking-wider">
                            <span className="text-white flex items-center gap-1">
                              <Activity size={11} className="text-red-400" /> Status ({activeStatuses.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingStatusFichaId(isEditingStatus ? null : ficha.id);
                                setStatusNameInput("");
                              }}
                              className="inline-flex items-center gap-1 text-[9px] text-[#ff8085] hover:text-white uppercase tracking-wider cursor-pointer"
                            >
                              <Plus size={10} />
                              <span>Status</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1">
                            {activeStatuses.length === 0 && !isEditingStatus && (
                              <span className="text-[10px] text-gray-500 italic">Nenhum status ativo</span>
                            )}
                            {activeStatuses.map((effect) => {
                              const c = effect.color || "#ef4444";
                              return (
                                <span
                                  key={effect.name}
                                  style={{ borderColor: `${c}80`, backgroundColor: `${c}1f` }}
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider border text-white rounded-none"
                                >
                                  <span
                                    className="w-1.5 h-1.5 shrink-0"
                                    style={{ backgroundColor: c, boxShadow: `0 0 5px ${c}` }}
                                  />
                                  <span>{effect.name}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveStatus(ficha, effect.name)}
                                    className="text-white/60 hover:text-white cursor-pointer ml-0.5"
                                    title={`Remover ${effect.name}`}
                                  >
                                    <X size={10} />
                                  </button>
                                </span>
                              );
                            })}
                          </div>

                          {isEditingStatus && (
                            <div className="mt-2 pt-2 border-t border-[#1e1a24] space-y-2">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={statusNameInput}
                                  onChange={(e) => setStatusNameInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleAddCustomStatus(ficha);
                                    }
                                  }}
                                  placeholder="Nome do status..."
                                  className="flex-1 min-w-0 h-6 px-1.5 bg-[#09080c] border border-[#2b2432] text-[10px] font-mono text-white placeholder-gray-500 outline-none focus:border-[#8f171c]"
                                />
                                <input
                                  type="color"
                                  value={statusColorInput}
                                  onChange={(e) => setStatusColorInput(e.target.value)}
                                  className="w-6 h-6 p-0 bg-transparent border border-[#2b2432] cursor-pointer shrink-0"
                                  title="Escolher cor"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddCustomStatus(ficha)}
                                  disabled={!statusNameInput.trim()}
                                  className="h-6 px-2 bg-[#8f171c] hover:bg-[#a81c22] disabled:opacity-40 text-white text-[9px] font-mono font-bold uppercase tracking-wider border border-[#ff7076]/30 cursor-pointer"
                                >
                                  Add
                                </button>
                              </div>

                              {/* Paleta de Cores Rápidas */}
                              <div className="flex items-center gap-1 flex-wrap">
                                {STATUS_COLOR_PALETTE.map((swatch) => (
                                  <button
                                    key={swatch.value}
                                    type="button"
                                    onClick={() => setStatusColorInput(swatch.value)}
                                    style={{ backgroundColor: swatch.value }}
                                    className={`w-3.5 h-3.5 border cursor-pointer ${
                                      statusColorInput.toLowerCase() === swatch.value.toLowerCase()
                                        ? "border-white scale-110"
                                        : "border-black/60 opacity-80"
                                    }`}
                                    title={swatch.label}
                                  />
                                ))}
                              </div>

                              {/* Presets de Status */}
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-white/5">
                                {QUICK_STATUS_PRESETS.map((preset) => {
                                  const isActive = activeStatuses.some(
                                    (s) => s.name.toLowerCase() === preset.name.toLowerCase(),
                                  );
                                  return (
                                    <button
                                      key={preset.name}
                                      type="button"
                                      onClick={() => handleTogglePresetStatus(ficha, preset)}
                                      style={
                                        isActive
                                          ? { borderColor: preset.color, backgroundColor: `${preset.color}25`, color: "#fff" }
                                          : undefined
                                      }
                                      className={`px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border cursor-pointer flex items-center gap-1 ${
                                        isActive
                                          ? "font-bold"
                                          : "bg-[#14121a] border-[#25202c] text-[#8e8d9a] hover:text-white"
                                      }`}
                                    >
                                      <span
                                        className="w-1.5 h-1.5"
                                        style={{ backgroundColor: preset.color }}
                                      />
                                      {preset.name}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Perícias da Ficha Extra / NPC */}
                        <div className="mb-3 p-2.5 bg-[#0e0d14] border border-[#221e2a] rounded-none">
                          <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-2 font-bold uppercase tracking-wider">
                            <span className="text-white flex items-center gap-1">
                              <Shield size={11} className="text-[#f472b6]" /> Perícias ({periciasList.filter((p) => p.active).length}/{periciasList.length})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAddPericiaToFicha(ficha)}
                              className="inline-flex items-center gap-1 text-[9px] text-[#f472b6] hover:text-white uppercase tracking-wider cursor-pointer"
                              title="Adicionar nova perícia a esta ficha"
                            >
                              <Plus size={10} />
                              <span>Nova Perícia</span>
                            </button>
                          </div>

                          {periciasList.length === 0 ? (
                            <div className="text-[10px] text-gray-500 italic py-1">
                              Nenhuma perícia cadastrada
                            </div>
                          ) : (
                            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                              {periciasList.map((per) => {
                                const isEditingThisPericia =
                                  editingPericiaKey?.fichaId === ficha.id &&
                                  editingPericiaKey?.periciaId === per.id;
                                const mods: string[] = [];
                                if (per.fsBuff) mods.push(`FS +${per.fsBuff.toUpperCase()}`);
                                if (per.fsDebuff) mods.push(`FS -${per.fsDebuff.toUpperCase()}`);
                                if (per.mtBuff) mods.push(`MT +${per.mtBuff.toUpperCase()}`);
                                if (per.mtDebuff) mods.push(`MT -${per.mtDebuff.toUpperCase()}`);

                                return (
                                  <div
                                    key={per.id}
                                    className={`p-2 border transition-colors ${
                                      per.active
                                        ? "bg-[#240a12]/90 border-[#8f171c]"
                                        : "bg-[#121017] border-[#231e2b]"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-1.5">
                                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                        <button
                                          type="button"
                                          onClick={() => handleTogglePericiaActive(ficha, per.id)}
                                          title={per.active ? "Desativar perícia" : "Ativar perícia"}
                                          className={`px-1.5 py-0.5 text-[8px] font-mono font-bold uppercase border cursor-pointer shrink-0 ${
                                            per.active
                                              ? "bg-emerald-950/80 border-emerald-400 text-emerald-300"
                                              : "bg-[#09080c] border-[#2f2738] text-gray-400"
                                          }`}
                                        >
                                          {per.active ? "ON" : "OFF"}
                                        </button>
                                        <span className="font-bold text-[11px] text-white truncate uppercase font-mono">
                                          {per.name || "Perícia"}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setEditingPericiaKey(
                                              isEditingThisPericia
                                                ? null
                                                : { fichaId: ficha.id, periciaId: per.id },
                                            )
                                          }
                                          className="p-1 text-gray-400 hover:text-white cursor-pointer"
                                          title="Editar perícia"
                                        >
                                          <Edit2 size={11} />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleRemovePericiaFromFicha(ficha, per.id)}
                                          className="p-1 text-gray-500 hover:text-red-400 cursor-pointer"
                                          title="Excluir perícia"
                                        >
                                          <Trash2 size={11} />
                                        </button>
                                      </div>
                                    </div>

                                    {per.desc && (
                                      <p className="text-[10px] text-gray-300 mt-1 font-mono leading-tight">
                                        "{per.desc}"
                                      </p>
                                    )}

                                    {mods.length > 0 && (
                                      <div className="mt-1 flex flex-wrap gap-1">
                                        {mods.map((m, mIdx) => (
                                          <span
                                            key={mIdx}
                                            className="px-1.5 py-0.2 text-[8px] font-mono font-bold uppercase border bg-[#191420] border-[#382a44] text-[#ff8085]"
                                          >
                                            {m}
                                          </span>
                                        ))}
                                      </div>
                                    )}

                                    {/* Painel de Edição do Mestre */}
                                    {isEditingThisPericia && (
                                      <div className="mt-2 pt-2 border-t border-white/10 space-y-1.5 bg-[#0a080d] p-2">
                                        <input
                                          type="text"
                                          value={per.name}
                                          onChange={(e) =>
                                            handleUpdatePericiaField(ficha, per.id, "name", e.target.value)
                                          }
                                          placeholder="Nome da perícia"
                                          className="w-full h-6 px-1.5 bg-[#121017] border border-[#2d2536] text-[10px] font-mono font-bold text-white outline-none focus:border-[#e11d48]"
                                        />
                                        <input
                                          type="text"
                                          value={per.desc}
                                          onChange={(e) =>
                                            handleUpdatePericiaField(ficha, per.id, "desc", e.target.value)
                                          }
                                          placeholder="Descrição (ex: quando nas sombras recebe buffs)"
                                          className="w-full h-6 px-1.5 bg-[#121017] border border-[#2d2536] text-[10px] font-mono text-gray-300 outline-none focus:border-[#e11d48]"
                                        />
                                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                                          <div className="bg-[#121017] p-1 border border-[#241f2b]">
                                            <div className="text-[8px] font-mono uppercase text-gray-400 font-bold mb-0.5">
                                              Físico (FS)
                                            </div>
                                            <div className="flex gap-1">
                                              <select
                                                value={per.fsBuff || ""}
                                                onChange={(e) =>
                                                  handleUpdatePericiaField(ficha, per.id, "fsBuff", e.target.value)
                                                }
                                                className="flex-1 bg-[#09080c] text-emerald-400 border border-[#2a2433] text-[9px] font-mono px-1 py-0.5 outline-none"
                                                title="Buff em Físico"
                                              >
                                                <option value="">Buff: 0</option>
                                                {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                                                  <option key={d} value={d}>
                                                    +{d.toUpperCase()}
                                                  </option>
                                                ))}
                                              </select>
                                              <select
                                                value={per.fsDebuff || ""}
                                                onChange={(e) =>
                                                  handleUpdatePericiaField(ficha, per.id, "fsDebuff", e.target.value)
                                                }
                                                className="flex-1 bg-[#09080c] text-red-400 border border-[#2a2433] text-[9px] font-mono px-1 py-0.5 outline-none"
                                                title="Debuff em Físico"
                                              >
                                                <option value="">Debuff: 0</option>
                                                {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                                                  <option key={d} value={d}>
                                                    -{d.toUpperCase()}
                                                  </option>
                                                ))}
                                              </select>
                                            </div>
                                          </div>
                                          <div className="bg-[#121017] p-1 border border-[#241f2b]">
                                            <div className="text-[8px] font-mono uppercase text-gray-400 font-bold mb-0.5">
                                              Mental (MT)
                                            </div>
                                            <div className="flex gap-1">
                                              <select
                                                value={per.mtBuff || ""}
                                                onChange={(e) =>
                                                  handleUpdatePericiaField(ficha, per.id, "mtBuff", e.target.value)
                                                }
                                                className="flex-1 bg-[#09080c] text-emerald-400 border border-[#2a2433] text-[9px] font-mono px-1 py-0.5 outline-none"
                                                title="Buff em Mental"
                                              >
                                                <option value="">Buff: 0</option>
                                                {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                                                  <option key={d} value={d}>
                                                    +{d.toUpperCase()}
                                                  </option>
                                                ))}
                                              </select>
                                              <select
                                                value={per.mtDebuff || ""}
                                                onChange={(e) =>
                                                  handleUpdatePericiaField(ficha, per.id, "mtDebuff", e.target.value)
                                                }
                                                className="flex-1 bg-[#09080c] text-red-400 border border-[#2a2433] text-[9px] font-mono px-1 py-0.5 outline-none"
                                                title="Debuff em Mental"
                                              >
                                                <option value="">Debuff: 0</option>
                                                {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                                                  <option key={d} value={d}>
                                                    -{d.toUpperCase()}
                                                  </option>
                                                ))}
                                              </select>
                                            </div>
                                          </div>
                                        </div>
                                        <div className="flex justify-end pt-1">
                                          <button
                                            type="button"
                                            onClick={() => setEditingPericiaKey(null)}
                                            className="px-2 py-0.5 bg-[#1b1722] hover:bg-[#282233] text-white text-[9px] font-mono font-bold uppercase border border-white/20 cursor-pointer"
                                          >
                                            Concluir
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </>
                    );
                  })()}

                  {/* Resumo */}
                  <div className="grid grid-cols-2 gap-2 mb-2.5">
                    <div className="bg-[#111117] border border-[#1e1e28] rounded-none py-1.5 text-center">
                      <span className="text-xs font-bold text-white block">
                        {skillsCount}
                      </span>
                      <span className="text-[#828392] text-[10px] uppercase tracking-wider">
                        Habilidades
                      </span>
                    </div>
                    <div className="bg-[#111117] border border-[#1e1e28] rounded-none py-1.5 text-center">
                      <span className="text-xs font-bold text-white block">
                        {variablesCount}
                      </span>
                      <span className="text-[#828392] text-[10px] uppercase tracking-wider">
                        Variáveis
                      </span>
                    </div>
                  </div>

                  {/* Notas */}
                  <div className="pt-2 border-t border-[#1e1e28]">
                    <div className="text-[10px] text-[#828392] font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
                      <FileText size={11} /> Anotações:
                    </div>
                    <textarea
                      value={ficha.notes || ""}
                      onChange={(e) => {
                        const newNotes = e.target.value;
                        setExtraFichas(
                          extraFichas.map((f) =>
                            f.id === ficha.id
                              ? {
                                  ...f,
                                  notes: newNotes,
                                  last_local_edit: f.synchronized ? Date.now() : undefined,
                                }
                              : f,
                          ),
                        );
                      }}
                      rows={2}
                      className="w-full bg-[#111117] border border-[#1e1e28] focus:border-[var(--op-red)] outline-none rounded-none p-2.5 text-xs text-[#c4c5d0] resize-none"
                      placeholder="Observações do mestre..."
                    />
                  </div>
                </div>

                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFichaId(ficha.id);
                      setCurrentPage("ficha_extra");
                      setMestreTab("fichas");
                    }}
                    className="flex-1 min-h-[44px] py-2 bg-[#121218] hover:bg-[#191922] active:scale-95 border border-[#22222c] hover:border-[#343444] text-[#60a5fa] rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <Maximize2 size={14} />
                    <span>Abrir ficha completa</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL DE CONFIRMAÇÃO PARA EXCLUIR FICHA EXTRA */}
      {deletingFichaId !== null &&
        (() => {
          const fichaToDelete = extraFichas.find((f) => f.id === deletingFichaId);
          if (!fichaToDelete) return null;
          return (
            <div
              className="fixed inset-0 z-[350] modal-backdrop-blur flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setDeletingFichaId(null)}
            >
              <div
                className="w-full sm:max-w-sm bg-[#0c0c10]/95 border-t sm:border border-[#2b2b36] rounded-none p-5 sm:p-6 shadow-[0_24px_60px_rgba(0,0,0,0.9)] relative overflow-hidden animate-sheet-up"
                style={{
                  paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))",
                }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="h-[2px] w-full bg-[var(--op-red)] absolute top-0 left-0" />
                <div className="sm:hidden flex justify-center -mt-1 pb-3">
                  <div className="w-10 h-1 bg-[#32323e] rounded-none" />
                </div>

                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-red-950/60 border border-red-800/60 flex items-center justify-center text-red-400 shrink-0">
                    <Trash2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                      Apagar Ficha Extra?
                    </h3>
                    <p className="text-xs text-gray-400 truncate mt-0.5">
                      {fichaToDelete.name || "Ficha Extra"}
                    </p>
                  </div>
                </div>

                <p className="text-xs text-[#9ca3af] leading-relaxed mb-5 border-b border-[#1c1c26] pb-3.5 font-sans">
                  Deseja realmente apagar esta ficha extra?
                </p>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeletingFichaId(null)}
                    className="flex-1 min-h-[44px] bg-[#16161e] hover:bg-[#20202b] active:scale-95 border border-[#2c2c38] text-gray-300 hover:text-white font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-4 rounded-none transition-all cursor-pointer touch-manipulation"
                  >
                    Não
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteConfirm(fichaToDelete)}
                    className="flex-1 min-h-[44px] bg-gradient-to-r from-[#b52a30] to-[#7a1015] hover:brightness-110 active:scale-95 border border-[#ff8085]/40 text-white font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-4 rounded-none shadow-[0_0_16px_rgba(181,42,48,0.4)] transition-all cursor-pointer touch-manipulation"
                  >
                    Sim
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
