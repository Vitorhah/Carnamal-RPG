import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, PackageOpen, Plus, Search, X } from "lucide-react";
import { AnimatePresence } from "motion/react";
import type {
  SurvivalItemCatalogEntry,
  SurvivalItemCategory,
  SurvivalItemEffect,
  SurvivalItemIconId,
} from "../types/survivalInventory";
import {
  SURVIVAL_CATEGORY_META,
  VALID_ITEM_CATEGORIES,
  VALID_ITEM_ICON_IDS,
  formatEffectSummary,
} from "../utils/survivalInventory";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";
import { MotionModalBackdrop, MotionSheetPanel } from "./MotionPrimitives";

export interface SurvivalInventoryAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogItems?: readonly SurvivalItemCatalogEntry[];
  onAddFromCatalog: (entry: SurvivalItemCatalogEntry) => {
    ok: boolean;
    error?: string;
  };
  onAddCustom: (draft: {
    name: string;
    description: string;
    category: SurvivalItemCategory;
    iconId: SurvivalItemIconId;
    baseWidth: number;
    baseHeight: number;
    quantity: number;
    consumableOnUse: boolean;
    effect: SurvivalItemEffect;
  }) => { ok: boolean; error?: string };
}

type EffectMode =
  | "none"
  | "restore_hunger"
  | "restore_thirst"
  | "heal_hp"
  | "restore_sm"
  | "roll_formula";

export const SurvivalInventoryAddModal: React.FC<
  SurvivalInventoryAddModalProps
> = ({ isOpen, onClose, catalogItems = [], onAddFromCatalog, onAddCustom }) => {
  const [tab, setTab] = useState<"catalog" | "custom">(
    catalogItems.length > 0 ? "catalog" : "custom",
  );
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | SurvivalItemCategory
  >("all");
  const [query, setQuery] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setErrorMsg(null);
      setTab(catalogItems.length > 0 ? "catalog" : "custom");
    }
  }, [isOpen, catalogItems.length]);

  // Estado do formulário personalizado
  const [customName, setCustomName] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [customCategory, setCustomCategory] =
    useState<SurvivalItemCategory>("resource");
  const [customIcon, setCustomIcon] = useState<SurvivalItemIconId>("generic");
  const [customWidth, setCustomWidth] = useState(1);
  const [customHeight, setCustomHeight] = useState(1);
  const [customQty, setCustomQty] = useState(1);
  const [effectMode, setEffectMode] = useState<EffectMode>("none");
  const [effectAmount, setEffectAmount] = useState(2);
  const [effectFormula, setEffectFormula] = useState("1d6+FOR");

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalogItems.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [catalogItems, categoryFilter, query]);

  const handleCatalogPick = (entry: SurvivalItemCatalogEntry) => {
    setErrorMsg(null);
    const res = onAddFromCatalog(entry);
    if (!res.ok) {
      setErrorMsg(res.error || "Sem espaço livre na grade para este item.");
      return;
    }
    onClose();
  };

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = customName.trim();
    if (!cleanName) {
      setErrorMsg("Informe um nome para o item.");
      return;
    }

    let effect: SurvivalItemEffect = { type: "none" };
    let consumableOnUse = false;
    if (effectMode === "restore_hunger") {
      effect = { type: "restore_hunger", amount: Math.max(1, effectAmount) };
      consumableOnUse = true;
    } else if (effectMode === "restore_thirst") {
      effect = { type: "restore_thirst", amount: Math.max(1, effectAmount) };
      consumableOnUse = true;
    } else if (effectMode === "heal_hp") {
      effect = { type: "heal_hp", amount: Math.max(1, effectAmount) };
      consumableOnUse = true;
    } else if (effectMode === "restore_sm") {
      effect = { type: "restore_sm", amount: Math.max(1, effectAmount) };
      consumableOnUse = true;
    } else if (effectMode === "roll_formula" && effectFormula.trim()) {
      effect = {
        type: "roll_formula",
        formula: effectFormula.trim(),
        label: cleanName,
      };
    }

    const res = onAddCustom({
      name: cleanName,
      description: customDesc.trim(),
      category: customCategory,
      iconId: customIcon,
      baseWidth: customWidth,
      baseHeight: customHeight,
      quantity: Math.max(1, customQty),
      consumableOnUse,
      effect,
    });
    if (!res.ok) {
      setErrorMsg(res.error || "Sem espaço na grade para este tamanho de item.");
      return;
    }
    setCustomName("");
    setCustomDesc("");
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <MotionModalBackdrop
          className="fixed inset-0 z-[360] flex items-end sm:items-center justify-center p-0 sm:p-4 font-mono"
          onClick={onClose}
        >
          <MotionSheetPanel
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-survival-item-title"
            data-testid="survival-add-modal"
            className="w-full sm:max-w-2xl max-h-[90dvh] bg-[#0c0c10] border-t sm:border border-[#30303a] rounded-none shadow-[0_24px_60px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[2px] w-full bg-[var(--op-red)] shrink-0" />

            {/* Cabeçalho */}
            <div className="px-4 py-3 border-b border-[#22222c] flex items-center justify-between gap-2 bg-[#101016]">
              <div>
                <h2
                  id="add-survival-item-title"
                  className="text-sm sm:text-base font-bold text-white uppercase tracking-wider"
                >
                  Adicionar à Maleta
                </h2>
                <p className="text-[11px] text-[#8a8b99] mt-0.5">
                  Escolha um suprimento de sobrevivência ou registre um item personalizado.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar janela"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#9ca3af] hover:text-white hover:bg-white/[0.06] cursor-pointer touch-manipulation"
              >
                <X size={18} />
              </button>
            </div>

            {/* Abas Catálogo / Personalizado */}
            <div className="px-4 pt-3 pb-2 flex items-center gap-2 border-b border-[#1c1c24] bg-[#0e0e13]">
              <button
                type="button"
                onClick={() => {
                  setTab("catalog");
                  setErrorMsg(null);
                }}
                data-testid="add-modal-tab-catalog"
                className={`btn-menu flex-1 !min-h-[40px] !py-2 text-xs ${
                  tab === "catalog"
                    ? "!border-[var(--op-red-bright)] !text-white"
                    : "opacity-75"
                }`}
              >
                Catálogo de Sobrevivência
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("custom");
                  setErrorMsg(null);
                }}
                data-testid="add-modal-tab-custom"
                className={`btn-menu flex-1 !min-h-[40px] !py-2 text-xs ${
                  tab === "custom"
                    ? "!border-[var(--op-red-bright)] !text-white"
                    : "opacity-75"
                }`}
              >
                Item Personalizado
              </button>
            </div>

            {errorMsg && (
              <div
                role="alert"
                data-testid="add-modal-error"
                className="mx-4 mt-3 px-3 py-2 bg-red-950/55 border border-red-600/70 text-red-200 text-xs flex items-center gap-2"
              >
                <AlertTriangle size={14} className="shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Conteúdo */}
            <div className="flex-1 overflow-y-auto p-4">
              {tab === "catalog" ? (
                <div className="flex flex-col gap-3">
                  {/* Busca + Filtro por Categoria */}
                  <div className="flex flex-col gap-2">
                    <div className="relative">
                      <Search
                        size={14}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6e7080]"
                      />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Buscar item por nome ou efeito..."
                        className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] focus:border-[var(--op-red-bright)] text-white text-sm pl-9 pr-3 rounded-none outline-none"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setCategoryFilter("all")}
                        className={`px-2.5 py-1.5 min-h-[34px] text-[11px] uppercase tracking-wider border cursor-pointer touch-manipulation ${
                          categoryFilter === "all"
                            ? "bg-[#221014] border-[#b52a30] text-white font-bold"
                            : "bg-[#121218] border-[#262632] text-[#9ca3af] hover:text-white"
                        }`}
                      >
                        Todos
                      </button>
                      {VALID_ITEM_CATEGORIES.map((cat) => {
                        const meta = SURVIVAL_CATEGORY_META[cat];
                        const active = categoryFilter === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategoryFilter(cat)}
                            className={`px-2.5 py-1.5 min-h-[34px] text-[11px] uppercase tracking-wider border cursor-pointer touch-manipulation ${
                              active
                                ? "bg-[#221014] border-[#b52a30] text-white font-bold"
                                : "bg-[#121218] border-[#262632] text-[#9ca3af] hover:text-white"
                            }`}
                          >
                            {meta.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Lista de Itens */}
                  {catalogItems.length === 0 ? (
                    <div
                      data-testid="catalog-empty-state"
                      className="border border-dashed border-[#2b2b36] bg-[#08080c] p-6 text-center space-y-2"
                    >
                      <PackageOpen
                        size={26}
                        className="mx-auto text-[#7c7e8e]"
                      />
                      <p className="text-xs font-bold uppercase tracking-wider text-white">
                        Sem templates disponíveis
                      </p>
                      <p className="text-[11px] text-[#8a8b99] max-w-md mx-auto leading-relaxed">
                        Os modelos prontos estão vazios para jogadores. Crie um{" "}
                        <button
                          type="button"
                          onClick={() => setTab("custom")}
                          className="text-[#fca5a5] underline cursor-pointer"
                        >
                          Item Personalizado
                        </button>{" "}
                        ou aguarde baús e suprimentos enviados pelo Mestre.
                      </p>
                    </div>
                  ) : filteredCatalog.length === 0 ? (
                    <div className="border border-dashed border-[#2b2b36] bg-[#08080c] p-5 text-center text-xs text-[#8a8b99]">
                      Nenhum item encontrado para o filtro atual.
                    </div>
                  ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {filteredCatalog.map((entry) => {
                      const meta = SURVIVAL_CATEGORY_META[entry.category];
                      const effectText = formatEffectSummary(entry.effect);
                      return (
                        <button
                          key={entry.catalogId}
                          type="button"
                          data-testid={`catalog-item-${entry.catalogId}`}
                          onClick={() => handleCatalogPick(entry)}
                          className="text-left bg-[#09090e] hover:bg-[#141118] border border-[#262632] hover:border-[#b52a30]/80 p-3 flex items-start gap-3 cursor-pointer touch-manipulation transition-colors"
                        >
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
                              <span className="text-[10px] text-[#9ca3af] tabular-nums shrink-0">
                                {entry.baseWidth}×{entry.baseHeight}
                              </span>
                            </div>
                            <div className="text-[10px] text-[#8f91a0] mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span style={{ color: meta.accentColor }}>
                                {meta.label}
                              </span>
                              {effectText && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#e2e8f0]">
                                    {effectText}
                                  </span>
                                </>
                              )}
                              {entry.defaultQuantity > 1 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>×{entry.defaultQuantity}</span>
                                </>
                              )}
                            </div>
                            <p className="text-[11px] text-[#7c7e8e] mt-1 line-clamp-2 leading-snug">
                              {entry.description}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleCreateCustom} className="flex flex-col gap-3">
                  <div>
                    <label
                      htmlFor="custom-item-name"
                      className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                    >
                      Nome do Item
                    </label>
                    <input
                      id="custom-item-name"
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Ex: Sinalizador de Emergência"
                      className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] focus:border-[var(--op-red-bright)] text-white text-sm px-3 rounded-none outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <label
                        htmlFor="custom-item-category"
                        className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                      >
                        Categoria
                      </label>
                      <select
                        id="custom-item-category"
                        value={customCategory}
                        onChange={(e) =>
                          setCustomCategory(e.target.value as SurvivalItemCategory)
                        }
                        className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-2 rounded-none"
                      >
                        {VALID_ITEM_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {SURVIVAL_CATEGORY_META[c].label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="custom-item-width"
                        className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                      >
                        Largura (Células)
                      </label>
                      <select
                        id="custom-item-width"
                        value={customWidth}
                        onChange={(e) => setCustomWidth(Number(e.target.value))}
                        className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-2 rounded-none tabular-nums"
                      >
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n} value={n}>
                            {n} célula{n > 1 ? "s" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="custom-item-height"
                        className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                      >
                        Altura (Células)
                      </label>
                      <select
                        id="custom-item-height"
                        value={customHeight}
                        onChange={(e) => setCustomHeight(Number(e.target.value))}
                        className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-2 rounded-none tabular-nums"
                      >
                        {[1, 2, 3].map((n) => (
                          <option key={n} value={n}>
                            {n} célula{n > 1 ? "s" : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="custom-item-qty"
                        className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                      >
                        Quantidade
                      </label>
                      <input
                        id="custom-item-qty"
                        type="number"
                        min={1}
                        max={99}
                        value={customQty}
                        onChange={(e) => setCustomQty(Number(e.target.value) || 1)}
                        className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-2.5 rounded-none tabular-nums"
                      />
                    </div>
                  </div>

                  {/* Seletor de Ícone SVG */}
                  <div>
                    <span className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1.5">
                      Ícone do Item
                    </span>
                    <div className="grid grid-cols-6 sm:grid-cols-9 gap-1.5">
                      {VALID_ITEM_ICON_IDS.map((iconId) => (
                        <button
                          key={iconId}
                          type="button"
                          onClick={() => setCustomIcon(iconId)}
                          aria-label={`Ícone ${iconId}`}
                          className={`min-h-[40px] p-1.5 border flex items-center justify-center cursor-pointer touch-manipulation ${
                            customIcon === iconId
                              ? "bg-[#241115] border-[#ef4444] text-white"
                              : "bg-[#09090e] border-[#262632] text-[#8e90a0] hover:text-white"
                          }`}
                        >
                          <SurvivalItemIconSvg
                            iconId={iconId}
                            className="w-full h-full max-h-[24px]"
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Efeito / Ação Contextual */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor="custom-item-effect"
                        className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                      >
                        Ação Contextual
                      </label>
                      <select
                        id="custom-item-effect"
                        value={effectMode}
                        onChange={(e) =>
                          setEffectMode(e.target.value as EffectMode)
                        }
                        className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-2.5 rounded-none"
                      >
                        <option value="none">Nenhuma (Apenas item/evidência)</option>
                        <option value="restore_hunger">Consumir: Recuperar Fome</option>
                        <option value="restore_thirst">Beber: Recuperar Sede</option>
                        <option value="heal_hp">Curar HP (Vida)</option>
                        <option value="restore_sm">Recuperar SM (Sanidade)</option>
                        <option value="roll_formula">Rolar Dado / Ataque</option>
                      </select>
                    </div>

                    {effectMode === "roll_formula" ? (
                      <div>
                        <label
                          htmlFor="custom-item-formula"
                          className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                        >
                          Fórmula de Dado
                        </label>
                        <input
                          id="custom-item-formula"
                          type="text"
                          value={effectFormula}
                          onChange={(e) => setEffectFormula(e.target.value)}
                          placeholder="Ex: 1d8+FOR"
                          className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-sm px-3 rounded-none"
                        />
                      </div>
                    ) : effectMode !== "none" ? (
                      <div>
                        <label
                          htmlFor="custom-item-amount"
                          className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                        >
                          Valor Recuperado
                        </label>
                        <input
                          id="custom-item-amount"
                          type="number"
                          min={1}
                          max={100}
                          value={effectAmount}
                          onChange={(e) =>
                            setEffectAmount(Number(e.target.value) || 1)
                          }
                          className="w-full min-h-[44px] bg-[#08080c] border border-[#2a2a36] text-white text-sm px-3 rounded-none tabular-nums"
                        />
                      </div>
                    ) : null}
                  </div>

                  <div>
                    <label
                      htmlFor="custom-item-desc"
                      className="block text-[11px] uppercase tracking-wider text-[#9ca3af] mb-1"
                    >
                      Descrição
                    </label>
                    <textarea
                      id="custom-item-desc"
                      rows={2}
                      value={customDesc}
                      onChange={(e) => setCustomDesc(e.target.value)}
                      placeholder="Estado do item, detalhes de uso ou anotações..."
                      className="w-full bg-[#08080c] border border-[#2a2a36] focus:border-[var(--op-red-bright)] text-white text-sm p-2.5 rounded-none outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    data-testid="custom-item-submit-btn"
                    className="btn-menu w-full !min-h-[46px] flex items-center justify-center gap-2 text-xs mt-1"
                  >
                    <Plus size={15} />
                    <span>
                      Adicionar ({customWidth}×{customHeight}) à Maleta
                    </span>
                  </button>
                </form>
              )}
            </div>
          </MotionSheetPanel>
        </MotionModalBackdrop>
      )}
    </AnimatePresence>
  );
};
