import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  Users,
  Trash2,
  Maximize2,
  Heart,
  Zap,
  Brain,
  Plus,
  Minus,
  MessageSquare,
  Flame,
  EyeOff,
  Dices,
  X,
} from "lucide-react";
import {
  GameMode,
  StatusEffectItem,
  STATUS_COLOR_PALETTE,
  normalizeStatusEffects,
  PericiaItem,
  VALID_PERICIA_DICE,
  normalizePericias,
} from "../types";
import { StatMathInput } from "./StatMathInput";

const MASTER_QUICK_STATUS_PRESETS: StatusEffectItem[] = [
  { name: "Envenenado", color: "#22c55e" },
  { name: "Atordoado", color: "#eab308" },
  { name: "Sangrando", color: "#ef4444" },
  { name: "Queimando", color: "#f97316" },
  { name: "Amedrontado", color: "#a855f7" },
  { name: "Exausto", color: "#94a3b8" },
  { name: "Fortalecido", color: "#3b82f6" },
  { name: "Cego", color: "#ec4899" },
];

export interface MasterPlayersViewProps {
  players: any[];
  extraFichas: any[];
  initiatives: Record<string, number>;
  onKickPlayer: (player: any) => void;
  onOpenInteractiveSheet: (sheetId: string) => void;
  onUpdateStat: (
    player: any,
    stat: "hp" | "pe" | "sm",
    val: number,
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => void;
  onUpdateStatusEffects?: (
    player: any,
    nextEffects: StatusEffectItem[],
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => void;
  onUpdatePericias?: (
    player: any,
    nextPericias: PericiaItem[],
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => void;
  viewMode?: "grid" | "list";
  onClearChatHistory?: () => void;
  onRollInitiative?: () => void;
  playerModes?: Record<string, GameMode>;
  currentGlobalMode?: GameMode;
  onTogglePlayerMode?: (playerId: string) => void;
}

export function MasterPlayersView({
  players,
  extraFichas,
  initiatives,
  onKickPlayer,
  onOpenInteractiveSheet,
  onUpdateStat,
  onUpdateStatusEffects,
  onUpdatePericias,
  viewMode = "grid",
  onClearChatHistory,
  onRollInitiative,
  playerModes = {},
  currentGlobalMode = "rl",
  onTogglePlayerMode,
}: MasterPlayersViewProps) {
  const isRlGlobal = true;
  const [editingStatusPlayerId, setEditingStatusPlayerId] = useState<string | null>(null);
  const [statusNameInput, setStatusNameInput] = useState("");
  const [statusColorInput, setStatusColorInput] = useState("#ef4444");

  const [editingPericiasPlayerId, setEditingPericiasPlayerId] = useState<string | null>(null);
  const [newPericiaName, setNewPericiaName] = useState("");
  const [newPericiaDesc, setNewPericiaDesc] = useState("");
  const [newPericiaFsBuff, setNewPericiaFsBuff] = useState("");
  const [newPericiaFsDebuff, setNewPericiaFsDebuff] = useState("");
  const [newPericiaMtBuff, setNewPericiaMtBuff] = useState("");
  const [newPericiaMtDebuff, setNewPericiaMtDebuff] = useState("");

  const handleTogglePlayerPericia = (player: any, periciaId: string) => {
    if (!onUpdatePericias) return;
    const current = normalizePericias(player.pericias);
    const next = current.map((item) =>
      item.id === periciaId ? { ...item, active: !item.active } : item,
    );
    onUpdatePericias(player, next, player.isExtraSheet, player.rawExtraSheetId);
  };

  const handleUpdatePlayerPericiaField = (
    player: any,
    periciaId: string,
    field: keyof PericiaItem,
    val: any,
  ) => {
    if (!onUpdatePericias) return;
    const current = normalizePericias(player.pericias);
    const next = current.map((item) =>
      item.id === periciaId ? { ...item, [field]: val } : item,
    );
    onUpdatePericias(player, next, player.isExtraSheet, player.rawExtraSheetId);
  };

  const handleRemovePlayerPericia = (player: any, periciaId: string) => {
    if (!onUpdatePericias) return;
    const current = normalizePericias(player.pericias);
    const next = current.filter((item) => item.id !== periciaId);
    onUpdatePericias(player, next, player.isExtraSheet, player.rawExtraSheetId);
  };

  const handleAddPlayerPericia = (player: any) => {
    if (!onUpdatePericias) return;
    const trimmedName = newPericiaName.trim();
    if (!trimmedName) return;
    const current = normalizePericias(player.pericias);
    const created: PericiaItem = {
      id: `pericia_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: trimmedName,
      desc: newPericiaDesc.trim() || "Condição especial de perícia",
      active: false,
      fsBuff: newPericiaFsBuff,
      fsDebuff: newPericiaFsDebuff,
      mtBuff: newPericiaMtBuff,
      mtDebuff: newPericiaMtDebuff,
    };
    onUpdatePericias(player, [...current, created], player.isExtraSheet, player.rawExtraSheetId);
    setNewPericiaName("");
    setNewPericiaDesc("");
    setNewPericiaFsBuff("");
    setNewPericiaFsDebuff("");
    setNewPericiaMtBuff("");
    setNewPericiaMtDebuff("");
  };

  const handleAddPlayerStatus = (player: any, rawName: string, colorOverride?: string) => {
    if (!onUpdateStatusEffects) return;
    const trimmed = rawName.trim();
    if (!trimmed) return;
    const chosenColor = colorOverride || statusColorInput || "#ef4444";
    const currentList = normalizeStatusEffects(player.statusEffects);
    const existsIndex = currentList.findIndex(
      (item) => item.name.toLowerCase() === trimmed.toLowerCase(),
    );
    let nextList: StatusEffectItem[];
    if (existsIndex >= 0) {
      nextList = currentList.map((item, idx) =>
        idx === existsIndex ? { name: trimmed, color: chosenColor } : item,
      );
    } else {
      nextList = [...currentList, { name: trimmed, color: chosenColor }];
    }
    onUpdateStatusEffects(player, nextList, player.isExtraSheet, player.rawExtraSheetId);
    setStatusNameInput("");
  };

  const handleTogglePresetPlayerStatus = (player: any, preset: StatusEffectItem) => {
    if (!onUpdateStatusEffects) return;
    const currentList = normalizeStatusEffects(player.statusEffects);
    const exists = currentList.some(
      (item) => item.name.toLowerCase() === preset.name.toLowerCase(),
    );
    const nextList = exists
      ? currentList.filter((item) => item.name.toLowerCase() !== preset.name.toLowerCase())
      : [...currentList, { name: preset.name, color: preset.color }];
    onUpdateStatusEffects(player, nextList, player.isExtraSheet, player.rawExtraSheetId);
  };

  const handleRemovePlayerStatus = (player: any, effectName: string) => {
    if (!onUpdateStatusEffects) return;
    const currentList = normalizeStatusEffects(player.statusEffects);
    const nextList = currentList.filter(
      (item) => item.name.toLowerCase() !== effectName.toLowerCase(),
    );
    onUpdateStatusEffects(player, nextList, player.isExtraSheet, player.rawExtraSheetId);
  };

  const renderPlayerStatusSection = (p: any) => {
    const activeStatuses = normalizeStatusEffects(p.statusEffects);
    const playerPericias = normalizePericias(p.pericias);
    const isEditingThis = editingStatusPlayerId === p.id;
    const isEditingPericias = editingPericiasPlayerId === p.id;

    return (
      <div className="mt-2">
        <div className="flex flex-wrap items-center gap-1">
          {activeStatuses.map((effect) => {
            const c = effect.color || "#ef4444";
            return (
              <span
                key={effect.name}
                style={{
                  borderColor: `${c}99`,
                  backgroundColor: `${c}1f`,
                }}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider border text-white rounded-none"
              >
                <span
                  className="w-1.5 h-1.5 shrink-0"
                  style={{
                    backgroundColor: c,
                    boxShadow: `0 0 6px ${c}`,
                  }}
                />
                <span>{effect.name}</span>
                {onUpdateStatusEffects && (
                  <button
                    type="button"
                    onClick={() => handleRemovePlayerStatus(p, effect.name)}
                    className="ml-0.5 text-white/70 hover:text-white cursor-pointer"
                    title={`Remover ${effect.name}`}
                  >
                    <X size={10} />
                  </button>
                )}
              </span>
            );
          })}

          {onUpdateStatusEffects && (
            <button
              type="button"
              onClick={() => {
                setEditingStatusPlayerId(isEditingThis ? null : p.id);
                setStatusNameInput("");
              }}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer rounded-none ${
                isEditingThis
                  ? "bg-[#22080a] border-[#8f171c] text-white"
                  : "bg-[#121218] border-[#262632] text-[#9ca3af] hover:text-white hover:border-[#3e3e50]"
              }`}
              title="Gerenciar status deste participante"
            >
              <Plus size={9} />
              <span>Status</span>
            </button>
          )}

          {onUpdatePericias && (
            <button
              type="button"
              onClick={() => {
                setEditingPericiasPlayerId(isEditingPericias ? null : p.id);
              }}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer rounded-none ${
                isEditingPericias
                  ? "bg-[#2a0c18] border-[#c91a4e] text-white"
                  : "bg-[#121218] border-[#262632] text-[#f472b6] hover:text-white hover:border-[#c91a4e]/60"
              }`}
              title="Editar perícias, buffs e debuffs deste participante"
            >
              <Plus size={9} />
              <span>Perícias ({playerPericias.filter((x) => x.active).length}/{playerPericias.length})</span>
            </button>
          )}
        </div>

        {/* Badges rápidos de Perícias na visão do Mestre */}
        {playerPericias.length > 0 && !isEditingPericias && (
          <div className="flex flex-wrap items-center gap-1 mt-1.5">
            {playerPericias.map((per) => {
              const mods: string[] = [];
              if (per.fsBuff) mods.push(`FS +${per.fsBuff.toUpperCase()}`);
              if (per.fsDebuff) mods.push(`FS -${per.fsDebuff.toUpperCase()}`);
              if (per.mtBuff) mods.push(`MT +${per.mtBuff.toUpperCase()}`);
              if (per.mtDebuff) mods.push(`MT -${per.mtDebuff.toUpperCase()}`);
              return (
                <button
                  key={per.id}
                  type="button"
                  onClick={() => handleTogglePlayerPericia(p, per.id)}
                  title={`${per.name}: ${per.desc || "Sem descrição"} (Clique para ligar/desligar)`}
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border rounded-none cursor-pointer transition-all ${
                    per.active
                      ? "bg-[#380b18] border-[#e11d48] text-white font-bold shadow-[0_0_8px_rgba(225,29,72,0.35)]"
                      : "bg-[#0e0e14] border-[#232330] text-[#7a7b8c] hover:text-gray-300"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-none ${
                      per.active ? "bg-emerald-400 shadow-[0_0_5px_#34d399]" : "bg-[#454654]"
                    }`}
                  />
                  <span>{per.name}</span>
                  {mods.length > 0 && (
                    <span className="text-[8px] opacity-85">({mods.join(", ")})</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Painel do Mestre para editar Perícias do Jogador */}
        {onUpdatePericias && isEditingPericias && (
          <div className="mt-2 p-2.5 bg-[#100d14] border border-[#8f171c]/60 rounded-none space-y-2.5">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ff8085] flex items-center justify-between border-b border-white/10 pb-1">
              <span>Perícias do Agente (Mestre)</span>
              <span className="text-[9px] text-gray-400">Dados 1D4 a 1D20</span>
            </div>

            {playerPericias.length === 0 ? (
              <div className="text-[10px] font-mono text-gray-500 italic">
                Nenhuma perícia cadastrada.
              </div>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                {playerPericias.map((per) => (
                  <div
                    key={per.id}
                    className="p-2 bg-[#09080c] border border-[#26202c] space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleTogglePlayerPericia(p, per.id)}
                        className={`px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase border cursor-pointer shrink-0 ${
                          per.active
                            ? "bg-emerald-950/80 border-emerald-500 text-emerald-300"
                            : "bg-[#16161e] border-[#2e2e3d] text-gray-400"
                        }`}
                      >
                        {per.active ? "ON" : "OFF"}
                      </button>
                      <input
                        type="text"
                        value={per.name}
                        onChange={(e) =>
                          handleUpdatePlayerPericiaField(p, per.id, "name", e.target.value)
                        }
                        placeholder="Nome da Perícia"
                        className="flex-1 min-w-0 h-6 px-1.5 bg-[#121118] border border-[#2c2533] text-[10px] font-mono font-bold text-white outline-none focus:border-[#e11d48]"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemovePlayerPericia(p, per.id)}
                        className="text-gray-500 hover:text-red-400 p-0.5 cursor-pointer"
                        title="Excluir Perícia"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={per.desc}
                      onChange={(e) =>
                        handleUpdatePlayerPericiaField(p, per.id, "desc", e.target.value)
                      }
                      placeholder="Descrição (ex: Quando nas sombras recebe buffs)"
                      className="w-full h-6 px-1.5 bg-[#121118] border border-[#2c2533] text-[10px] font-mono text-gray-300 outline-none focus:border-[#e11d48]"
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
                              handleUpdatePlayerPericiaField(p, per.id, "fsBuff", e.target.value)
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
                              handleUpdatePlayerPericiaField(p, per.id, "fsDebuff", e.target.value)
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
                              handleUpdatePlayerPericiaField(p, per.id, "mtBuff", e.target.value)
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
                              handleUpdatePlayerPericiaField(p, per.id, "mtDebuff", e.target.value)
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
                  </div>
                ))}
              </div>
            )}

            {/* Formulário para adicionar nova perícia */}
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="text-[9px] font-mono uppercase text-gray-400 font-bold">
                + Nova Perícia
              </div>
              <input
                type="text"
                value={newPericiaName}
                onChange={(e) => setNewPericiaName(e.target.value)}
                placeholder="Nome (ex: Ladino)"
                className="w-full h-6 px-2 bg-[#09090d] border border-[#262632] text-[10px] font-mono text-white outline-none focus:border-[#e11d48]"
              />
              <input
                type="text"
                value={newPericiaDesc}
                onChange={(e) => setNewPericiaDesc(e.target.value)}
                placeholder="Descrição (ex: Quando nas sombras recebe buffs)"
                className="w-full h-6 px-2 bg-[#09090d] border border-[#262632] text-[10px] font-mono text-gray-300 outline-none focus:border-[#e11d48]"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <div className="flex gap-1">
                  <select
                    value={newPericiaFsBuff}
                    onChange={(e) => setNewPericiaFsBuff(e.target.value)}
                    className="flex-1 bg-[#09080c] text-emerald-400 border border-[#2a2433] text-[9px] font-mono px-1 py-1 outline-none"
                  >
                    <option value="">FS Buff</option>
                    {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                      <option key={d} value={d}>
                        +{d.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newPericiaFsDebuff}
                    onChange={(e) => setNewPericiaFsDebuff(e.target.value)}
                    className="flex-1 bg-[#09080c] text-red-400 border border-[#2a2433] text-[9px] font-mono px-1 py-1 outline-none"
                  >
                    <option value="">FS Debuff</option>
                    {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                      <option key={d} value={d}>
                        -{d.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-1">
                  <select
                    value={newPericiaMtBuff}
                    onChange={(e) => setNewPericiaMtBuff(e.target.value)}
                    className="flex-1 bg-[#09080c] text-emerald-400 border border-[#2a2433] text-[9px] font-mono px-1 py-1 outline-none"
                  >
                    <option value="">MT Buff</option>
                    {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                      <option key={d} value={d}>
                        +{d.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newPericiaMtDebuff}
                    onChange={(e) => setNewPericiaMtDebuff(e.target.value)}
                    className="flex-1 bg-[#09080c] text-red-400 border border-[#2a2433] text-[9px] font-mono px-1 py-1 outline-none"
                  >
                    <option value="">MT Debuff</option>
                    {VALID_PERICIA_DICE.filter(Boolean).map((d) => (
                      <option key={d} value={d}>
                        -{d.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleAddPlayerPericia(p)}
                disabled={!newPericiaName.trim()}
                className="w-full h-7 bg-[#8f171c] hover:bg-[#a81c22] disabled:opacity-40 text-white text-[10px] font-mono font-bold uppercase tracking-wider border border-[#ff7076]/30 rounded-none cursor-pointer"
              >
                + Adicionar Perícia
              </button>
            </div>
          </div>
        )}

        {onUpdateStatusEffects && isEditingThis && (
          <div className="mt-2 p-2 bg-[#101016] border border-[#262634] rounded-none space-y-2">
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={statusNameInput}
                onChange={(e) => setStatusNameInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddPlayerStatus(p, statusNameInput, statusColorInput);
                  }
                }}
                placeholder="Nome do status..."
                maxLength={28}
                className="flex-1 min-w-0 h-7 px-2 bg-[#09090d] border border-[#242430] text-[11px] font-mono text-white placeholder-[#5e6070] rounded-none focus:outline-none focus:border-[#8f171c]"
              />
              <input
                type="color"
                value={statusColorInput}
                onChange={(e) => setStatusColorInput(e.target.value)}
                className="w-7 h-7 p-0 bg-transparent border border-[#262632] cursor-pointer shrink-0"
                title="Escolher cor personalizada"
              />
              <button
                type="button"
                onClick={() => handleAddPlayerStatus(p, statusNameInput, statusColorInput)}
                disabled={!statusNameInput.trim()}
                className="h-7 px-2 bg-[#8f171c] hover:bg-[#a81c22] disabled:opacity-40 text-white text-[10px] font-mono font-bold uppercase tracking-wider border border-[#ff7076]/30 rounded-none cursor-pointer"
              >
                Add
              </button>
            </div>

            <div className="flex items-center gap-1 flex-wrap">
              {STATUS_COLOR_PALETTE.map((swatch) => {
                const isSelected = statusColorInput.toLowerCase() === swatch.value.toLowerCase();
                return (
                  <button
                    key={swatch.value}
                    type="button"
                    onClick={() => setStatusColorInput(swatch.value)}
                    style={{ backgroundColor: swatch.value }}
                    className={`w-4 h-4 rounded-none border cursor-pointer transition-transform ${
                      isSelected ? "border-white scale-110" : "border-black/60 opacity-80 hover:opacity-100"
                    }`}
                    title={`Cor: ${swatch.label}`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1 pt-1 border-t border-[#1c1c26]">
              {MASTER_QUICK_STATUS_PRESETS.map((preset) => {
                const isActive = activeStatuses.some(
                  (item) => item.name.toLowerCase() === preset.name.toLowerCase(),
                );
                return (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setStatusColorInput(preset.color);
                      handleTogglePresetPlayerStatus(p, preset);
                    }}
                    style={
                      isActive
                        ? {
                            borderColor: preset.color,
                            backgroundColor: `${preset.color}28`,
                            color: "#ffffff",
                          }
                        : undefined
                    }
                    className={`px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider border rounded-none cursor-pointer transition-all flex items-center gap-1 ${
                      isActive
                        ? "font-bold"
                        : "bg-[#0c0c12] border-[#22222e] text-[#8a8c9e] hover:text-white"
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-none"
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
    );
  };

  const renderFloatingInitiativeButton = () => {
    if (!onRollInitiative || typeof document === "undefined") return null;
    return createPortal(
      <button
        type="button"
        onClick={() => {
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            try {
              navigator.vibrate(15);
            } catch {}
          }
          onRollInitiative();
        }}
        style={{
          bottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
        }}
        className="fixed right-5 sm:right-7 z-[90] w-14 h-14 rounded-full flex items-center justify-center cursor-pointer transition-all duration-200 active:scale-90 hover:scale-105 touch-manipulation select-none bg-gradient-to-br from-[#b52a30] to-[#641015] hover:from-[#d13239] hover:to-[#7a1319] text-white border border-[#ff8085]/50 shadow-[0_8px_28px_rgba(181,42,48,0.65)]"
        title="Rolar Iniciativa de Todos (1d20 + AGL)"
        aria-label="Rolar Iniciativa de Todos"
      >
        <Dices size={24} className="transition-transform duration-200 active:rotate-45" />
      </button>,
      document.body
    );
  };
  const syncedExtrasAsPlayers = extraFichas
    .filter((f) => f.synchronized)
    .map((f) => ({
      id: `EXTRA_FICHA_${f.id}`,
      name: f.name || "Ficha Extra",
      hp: f.hp || { current: 0, max: 100 },
      pe: f.pe || { current: 0, max: 100 },
      sm: f.sm || f.san || { current: 100, max: 100 },
      variables: f.variables || {},
      statusEffects: normalizeStatusEffects(f.statusEffects),
      pericias: normalizePericias(f.pericias),
      history: f.history || (f.notes ? [`<span style="color: #888;">${f.notes}</span>`] : []),
      isExtraSheet: true,
      rawExtraSheetId: f.id,
    }));

  const normalizedPlayers = players.map((p) => ({
    ...p,
    statusEffects: normalizeStatusEffects(p.statusEffects),
    pericias: normalizePericias(p.pericias),
  }));

  const combined = [...normalizedPlayers, ...syncedExtrasAsPlayers].sort(
    (a, b) => (initiatives[b.id] ?? -1) - (initiatives[a.id] ?? -1),
  );

  const handleStepStat = (player: any, stat: "hp" | "pe" | "sm", delta: number) => {
    const current = (player[stat]?.current ?? 0) + delta;
    const max = player[stat]?.max ?? 100;
    const clamped = Math.max(0, Math.min(max * 2, current));
    onUpdateStat(player, stat, clamped, player.isExtraSheet, player.rawExtraSheetId);
  };

  if (combined.length === 0) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 text-center flex flex-col items-center justify-center bg-[#0c0c10] border border-[#202028] outline outline-1 outline-[#181820] rounded-none font-mono">
        <Users size={32} className="text-[#626475] mb-3" />
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">
          Nenhum participante conectado
        </h3>
        <p className="text-xs text-[#828392] max-w-sm mt-1 leading-relaxed">
          Jogadores conectados ou fichas extras sincronizadas serão listados aqui.
        </p>

        {onClearChatHistory && (
          <div className="mt-6 pt-6 border-t border-[#1e1e26] w-full flex flex-col items-center">
            <div className="text-[11px] text-[#787989] mb-3">
              Gerenciamento da Sessão
            </div>
            <button
              type="button"
              onClick={onClearChatHistory}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-[#121218] hover:bg-red-950/40 text-[#9ca3af] hover:text-red-400 border border-[#262632] hover:border-red-900/50 outline outline-1 outline-[#181820] text-xs font-mono uppercase tracking-wider transition-all cursor-pointer"
            >
              <Trash2 size={13} className="text-red-500" />
              <span>Limpar Histórico do Chat</span>
            </button>
          </div>
        )}
        {renderFloatingInitiativeButton()}
      </div>
    );
  }

  // MODO LISTA
  if (viewMode === "list") {
    return (
      <div className="max-w-6xl mx-auto px-3 sm:px-4 font-mono my-4">
        <div className="bg-[#0c0c10] border border-[#202028] outline outline-1 outline-[#181820] rounded-none overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#202028] bg-[#101015] text-[11px] uppercase font-bold tracking-wider text-[#828392]">
                <th className="py-3 px-3 sm:px-4 w-16 text-center">Inic</th>
                <th className="py-3 px-3 sm:px-4">Nome</th>
                <th className="py-3 px-3 sm:px-4 w-44">HP</th>
                <th className="py-3 px-3 sm:px-4 w-44">
                  {currentGlobalMode === "rl" ? "SN" : "PE"}
                </th>
                <th className="py-3 px-3 sm:px-4 hidden md:table-cell">Ação recente</th>
                <th className="py-3 px-3 sm:px-4 text-right w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#181820] text-xs">
              {combined.map((p) => {
                const initVal = initiatives[p.id];
                const hpCurrent = p.hp?.current ?? 0;
                const hpMax = p.hp?.max ?? 100;
                const hpPct = Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) || 0;

                const peCurrent = p.pe?.current ?? 0;
                const peMax = p.pe?.max ?? 100;
                const pePct = Math.max(0, Math.min(100, (peCurrent / peMax) * 100)) || 0;

                const smCurrent = p.sm?.current ?? p.san?.current ?? 0;
                const smMax = p.sm?.max ?? p.san?.max ?? 100;
                const smPct = Math.max(0, Math.min(100, (smCurrent / smMax) * 100)) || 0;

                const isPlayerRl = true;

                return (
                  <tr key={p.id} className="hover:bg-[#121217] transition-colors">
                    <td className="py-3 px-3 sm:px-4 text-center">
                      {initVal !== undefined ? (
                        <span className="inline-block px-2 py-0.5 bg-[#121217] border border-[#202028] outline outline-1 outline-[#181820] text-white font-bold text-xs">
                          {initVal}
                        </span>
                      ) : (
                        <span className="text-[#555663]">-</span>
                      )}
                    </td>

                    <td className="py-3 px-3 sm:px-4">
                      <div className="font-bold text-white truncate max-w-[180px] uppercase">
                        {p.name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {p.isExtraSheet ? (
                          <span className="text-[#60a5fa] text-[10px]">NPC</span>
                        ) : (
                          <span className="text-[#4ade80] text-[10px]">Jogador</span>
                        )}
                        <span
                          className="text-[9px] uppercase font-bold px-1 py-0.2 rounded-none border bg-[#8f171c]/20 text-[#ff7076] border-[#8f171c]/40"
                          title="Modo Real L ativo (Demologia proibido no Carnamal)"
                        >
                          Real L
                        </span>
                      </div>
                      {renderPlayerStatusSection(p)}
                    </td>

                    <td className="py-3 px-3 sm:px-4">
                      <div className="flex items-center justify-between text-[11px] text-[#9ca3af] mb-1">
                        <span className="text-[#ef4444] font-bold">HP</span>
                        <span>{hpCurrent}/{hpMax}</span>
                      </div>
                      <div className="h-1.5 w-full bg-[#181820] border border-[#242430] overflow-hidden mb-1.5">
                        <div
                          className="h-full bg-[#8f171c] transition-all duration-200"
                          style={{ width: `${hpPct}%` }}
                        />
                      </div>
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => handleStepStat(p, "hp", -1)}
                          className="w-6 h-6 flex items-center justify-center bg-[#121217] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] rounded-none cursor-pointer text-xs font-bold"
                          title="Diminuir HP"
                        >
                          <Minus size={10} />
                        </button>
                        <StatMathInput
                          value={hpCurrent}
                          onSave={(val) =>
                            onUpdateStat(p, "hp", val, p.isExtraSheet, p.rawExtraSheetId)
                          }
                          className="w-12 h-6 bg-[#0c0c10] border-y border-[#202028] text-center text-xs text-white font-bold outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleStepStat(p, "hp", 1)}
                          className="w-6 h-6 flex items-center justify-center bg-[#121217] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] rounded-none cursor-pointer text-xs font-bold"
                          title="Aumentar HP"
                        >
                          <Plus size={10} />
                        </button>
                      </div>
                    </td>

                    {/* Se RL: SN; Se Demologia: PE */}
                    {isPlayerRl ? (
                      <td className="py-3 px-3 sm:px-4">
                        <div className="flex items-center justify-between text-[11px] text-[#9ca3af] mb-1">
                          <span className="text-[#38bdf8] font-bold flex items-center gap-1">
                            <Brain size={11} /> SN
                          </span>
                          <span>{smCurrent}/{smMax}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#181820] border border-[#242430] overflow-hidden mb-1.5">
                          <div
                            className="h-full bg-gradient-to-r from-[#0369a1] to-[#00b4d8] shadow-[0_0_8px_rgba(0,180,216,0.45)] transition-all duration-200"
                            style={{ width: `${smPct}%` }}
                          />
                        </div>
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => handleStepStat(p, "sm", -1)}
                            className="w-6 h-6 flex items-center justify-center bg-[#121217] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] rounded-none cursor-pointer text-xs font-bold"
                            title="Diminuir SN"
                          >
                            <Minus size={10} />
                          </button>
                          <StatMathInput
                            value={smCurrent}
                            onSave={(val) =>
                              onUpdateStat(p, "sm", val, p.isExtraSheet, p.rawExtraSheetId)
                            }
                            className="w-12 h-6 bg-[#0c0c10] border-y border-[#202028] text-center text-xs text-white font-bold outline-none focus:border-[#38bdf8]"
                          />
                          <button
                            type="button"
                            onClick={() => handleStepStat(p, "sm", 1)}
                            className="w-6 h-6 flex items-center justify-center bg-[#121217] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] rounded-none cursor-pointer text-xs font-bold"
                            title="Aumentar SN"
                          >
                            <Plus size={10} />
                          </button>
                        </div>
                      </td>
                    ) : (
                      <td className="py-3 px-3 sm:px-4">
                        <div className="flex items-center justify-between text-[11px] text-[#9ca3af] mb-1">
                          <span className="text-yellow-500 font-bold flex items-center gap-1">
                            <Zap size={11} /> PE
                          </span>
                          <span>{peCurrent}/{peMax}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#181820] border border-[#242430] overflow-hidden mb-1.5">
                          <div
                            className="h-full bg-yellow-500 transition-all duration-200"
                            style={{ width: `${pePct}%` }}
                          />
                        </div>
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => handleStepStat(p, "pe", -1)}
                            className="w-6 h-6 flex items-center justify-center bg-[#121217] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] rounded-none cursor-pointer text-xs font-bold"
                            title="Diminuir PE"
                          >
                            <Minus size={10} />
                          </button>
                          <StatMathInput
                            value={peCurrent}
                            onSave={(val) =>
                              onUpdateStat(p, "pe", val, p.isExtraSheet, p.rawExtraSheetId)
                            }
                            className="w-12 h-6 bg-[#0c0c10] border-y border-[#202028] text-center text-xs text-white font-bold outline-none focus:border-yellow-500"
                          />
                          <button
                            type="button"
                            onClick={() => handleStepStat(p, "pe", 1)}
                            className="w-6 h-6 flex items-center justify-center bg-[#121217] hover:bg-[#1a1a24] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] rounded-none cursor-pointer text-xs font-bold"
                            title="Aumentar PE"
                          >
                            <Plus size={10} />
                          </button>
                        </div>
                      </td>
                    )}

                    <td className="py-3 px-3 sm:px-4 hidden md:table-cell max-w-[200px]">
                      {p.history && p.history.length > 0 ? (
                        <div
                          className="text-xs text-[#9d9ea9] truncate"
                          dangerouslySetInnerHTML={{ __html: p.history[0] }}
                        />
                      ) : (
                        <span className="text-[#555663] italic">Sem ações recentes</span>
                      )}
                    </td>

                    <td className="py-3 px-3 sm:px-4 text-right">
                      {p.isExtraSheet ? (
                        <button
                          type="button"
                          onClick={() => onOpenInteractiveSheet(p.rawExtraSheetId)}
                          className="p-1.5 bg-[#121217] hover:bg-[#1a1a24] text-[#60a5fa] border border-[#202028] outline outline-1 outline-[#181820] hover:outline-[#3c3c4a] rounded-none transition-all cursor-pointer inline-flex items-center justify-center"
                          title="Abrir ficha"
                        >
                          <Maximize2 size={13} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onKickPlayer(p)}
                          className="p-1.5 bg-[#121217] hover:bg-[#1a1215] text-[#9ca3af] hover:text-[var(--op-red-bright)] border border-[#202028] hover:border-[var(--op-red)] outline outline-1 outline-[#181820] hover:outline-[var(--op-red-bright)]/40 rounded-none transition-all cursor-pointer inline-flex items-center justify-center"
                          title="Remover participante"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {renderFloatingInitiativeButton()}
      </div>
    );
  }

  // MODO GRADE
  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 font-mono my-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {combined.map((p) => {
        const initVal = initiatives[p.id];
        const hpCurrent = p.hp?.current ?? 0;
        const hpMax = p.hp?.max ?? 100;
        const hpPct = Math.max(0, Math.min(100, (hpCurrent / hpMax) * 100)) || 0;

        const peCurrent = p.pe?.current ?? 0;
        const peMax = p.pe?.max ?? 100;
        const pePct = Math.max(0, Math.min(100, (peCurrent / peMax) * 100)) || 0;

        const smCurrent = p.sm?.current ?? p.san?.current ?? 0;
        const smMax = p.sm?.max ?? p.san?.max ?? 100;
        const smPct = Math.max(0, Math.min(100, (smCurrent / smMax) * 100)) || 0;

        const isPlayerRl = true;

        return (
          <div
            key={p.id}
            className="bg-[#0c0c10] border border-[#202028] outline outline-1 outline-[#181820] hover:outline-[#3c3c4a] rounded-none p-3.5 sm:p-4 flex flex-col justify-between transition-all"
          >
            <div>
              {/* Header do Card */}
              <div className="flex justify-between items-center mb-3 gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h4 className="text-white font-bold text-sm truncate uppercase tracking-wider">
                      {p.name}
                    </h4>
                    {p.isExtraSheet ? (
                      <span className="text-[10px] text-[#60a5fa] font-bold uppercase shrink-0">
                        NPC
                      </span>
                    ) : (
                      <span className="text-[10px] text-[#4ade80] font-bold uppercase shrink-0">
                        Jogador
                      </span>
                    )}

                    <span
                      className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded-none border shrink-0 bg-[#8f171c]/20 text-[#ff7076] border-[#8f171c]/40"
                      title="Modo Real L ativo (Demologia proibido no Carnamal)"
                    >
                      Real L
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {initVal !== undefined && (
                    <div className="px-2 py-1 bg-[#121217] border border-[#202028] outline outline-1 outline-[#181820] rounded-none text-center">
                      <span className="text-xs font-bold text-white block leading-none">
                        Inic: {initVal}
                      </span>
                    </div>
                  )}

                  {p.isExtraSheet ? (
                    <button
                      type="button"
                      onClick={() => onOpenInteractiveSheet(p.rawExtraSheetId)}
                      className="p-1.5 text-[#60a5fa] hover:text-white bg-[#121217] hover:bg-[#1a1a24] border border-[#202028] outline outline-1 outline-[#181820] hover:outline-[#3c3c4a] rounded-none transition-all cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center"
                      title="Abrir ficha"
                    >
                      <Maximize2 size={13} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p)}
                      className="p-1.5 text-[#9ca3af] hover:text-[var(--op-red-bright)] bg-[#121217] hover:bg-[#1a1215] border border-[#202028] hover:border-[var(--op-red)] outline outline-1 outline-[#181820] hover:outline-[var(--op-red-bright)]/40 rounded-none transition-all cursor-pointer min-h-[32px] min-w-[32px] flex items-center justify-center"
                      title="Remover da sessão"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="mb-2.5">{renderPlayerStatusSection(p)}</div>

              {/* Status HP e PE/SN (SN substitui PE no modo RL) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                {/* HP */}
                <div className="bg-[#101015] border border-[#202028] outline outline-1 outline-[#181820] rounded-none p-2">
                  <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-1 font-bold uppercase tracking-wider">
                    <span className="text-[#ef4444] flex items-center gap-1">
                      <Heart size={10} /> HP
                    </span>
                    <span>{hpCurrent}/{hpMax}</span>
                  </div>
                  <div className="h-1.5 bg-[#181820] border border-[#242430] overflow-hidden mb-2">
                    <div
                      className="h-full bg-[#8f171c] transition-all duration-200"
                      style={{ width: `${hpPct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => handleStepStat(p, "hp", -1)}
                      className="w-6 h-6 flex items-center justify-center bg-[#14141c] hover:bg-[#1e1e28] active:bg-[#252532] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] text-xs font-bold rounded-none cursor-pointer transition-all"
                      title="Diminuir 1 HP"
                    >
                      <Minus size={10} />
                    </button>
                    <StatMathInput
                      value={hpCurrent}
                      onSave={(val) =>
                        onUpdateStat(p, "hp", val, p.isExtraSheet, p.rawExtraSheetId)
                      }
                      className="w-10 h-6 bg-[#0c0c10] border-y border-[#202028] text-white text-xs font-bold text-center py-0.5 rounded-none outline-none focus:border-[var(--op-red)]"
                    />
                    <button
                      type="button"
                      onClick={() => handleStepStat(p, "hp", 1)}
                      className="w-6 h-6 flex items-center justify-center bg-[#14141c] hover:bg-[#1e1e28] active:bg-[#252532] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] text-xs font-bold rounded-none cursor-pointer transition-all"
                      title="Aumentar 1 HP"
                    >
                      <Plus size={10} />
                    </button>
                  </div>
                </div>

                {/* Se RL: SN; Se Demologia: PE */}
                {isPlayerRl ? (
                  <div className="bg-[#101015] border border-[#0284c7]/40 outline outline-1 outline-[#181820] rounded-none p-2">
                    <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-1 font-bold uppercase tracking-wider">
                      <span className="text-[#38bdf8] flex items-center gap-1">
                        <Brain size={10} /> SN
                      </span>
                      <span>{smCurrent}/{smMax}</span>
                    </div>
                    <div className="h-1.5 bg-[#181820] border border-[#242430] overflow-hidden mb-2">
                      <div
                        className="h-full bg-gradient-to-r from-[#0369a1] to-[#00b4d8] shadow-[0_0_8px_rgba(0,180,216,0.45)] transition-all duration-200"
                        style={{ width: `${smPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => handleStepStat(p, "sm", -1)}
                        className="w-6 h-6 flex items-center justify-center bg-[#14141c] hover:bg-[#1e1e28] active:bg-[#252532] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] text-xs font-bold rounded-none cursor-pointer transition-all"
                        title="Diminuir 1 SN"
                      >
                        <Minus size={10} />
                      </button>
                      <StatMathInput
                        value={smCurrent}
                        onSave={(val) =>
                          onUpdateStat(p, "sm", val, p.isExtraSheet, p.rawExtraSheetId)
                        }
                        className="w-10 h-6 bg-[#0c0c10] border-y border-[#202028] text-white text-xs font-bold text-center py-0.5 rounded-none outline-none focus:border-[#38bdf8]"
                      />
                      <button
                        type="button"
                        onClick={() => handleStepStat(p, "sm", 1)}
                        className="w-6 h-6 flex items-center justify-center bg-[#14141c] hover:bg-[#1e1e28] active:bg-[#252532] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] text-xs font-bold rounded-none cursor-pointer transition-all"
                        title="Aumentar 1 SN"
                      >
                        <Plus size={10} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="bg-[#101015] border border-[#202028] outline outline-1 outline-[#181820] rounded-none p-2">
                    <div className="flex items-center justify-between text-[10px] text-[#9ca3af] mb-1 font-bold uppercase tracking-wider">
                      <span className="text-yellow-500 flex items-center gap-1">
                        <Zap size={10} /> PE
                      </span>
                      <span>{peCurrent}/{peMax}</span>
                    </div>
                    <div className="h-1.5 bg-[#181820] border border-[#242430] overflow-hidden mb-2">
                      <div
                        className="h-full bg-yellow-500 transition-all duration-200"
                        style={{ width: `${pePct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-center">
                      <button
                        type="button"
                        onClick={() => handleStepStat(p, "pe", -1)}
                        className="w-6 h-6 flex items-center justify-center bg-[#14141c] hover:bg-[#1e1e28] active:bg-[#252532] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] text-xs font-bold rounded-none cursor-pointer transition-all"
                        title="Diminuir 1 PE"
                      >
                        <Minus size={10} />
                      </button>
                      <StatMathInput
                        value={peCurrent}
                        onSave={(val) =>
                          onUpdateStat(p, "pe", val, p.isExtraSheet, p.rawExtraSheetId)
                        }
                        className="w-10 h-6 bg-[#0c0c10] border-y border-[#202028] text-white text-xs font-bold text-center py-0.5 rounded-none outline-none focus:border-yellow-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleStepStat(p, "pe", 1)}
                        className="w-6 h-6 flex items-center justify-center bg-[#14141c] hover:bg-[#1e1e28] active:bg-[#252532] text-[#9ca3af] hover:text-white border border-[#202028] outline outline-1 outline-[#181820] text-xs font-bold rounded-none cursor-pointer transition-all"
                        title="Aumentar 1 PE"
                      >
                        <Plus size={10} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Última Ação */}
              {p.history && p.history.length > 0 && (
                <div className="pt-2 border-t border-[#1a1a24]">
                  <div
                    className="text-xs text-[#828392] line-clamp-2 leading-relaxed"
                    dangerouslySetInnerHTML={{ __html: p.history[0] }}
                  />
                </div>
              )}
            </div>

            {p.isExtraSheet && (
              <button
                type="button"
                onClick={() => onOpenInteractiveSheet(p.rawExtraSheetId)}
                className="w-full mt-3 py-2 bg-[#121217] hover:bg-[#181820] border border-[#202028] hover:border-[#32323e] outline outline-1 outline-[#181820] hover:outline-[#3c3c4a] text-[#60a5fa] rounded-none text-xs font-mono font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Maximize2 size={12} /> Abrir Ficha
              </button>
            )}
          </div>
        );
      })}
      </div>
      {renderFloatingInitiativeButton()}
    </div>
  );
}
