import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  Edit2,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type {
  SurvivalChestItemEntry,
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
import {
  type CatalogItemDraft,
  createChestItemEntryFromCatalog,
} from "../utils/survivalItemsCatalog";
import type { ChestActionResult } from "../services/useSurvivalChestSync";
import type { LibraryPlayerTarget } from "./MasterLibrarySendModal";
import { SurvivalItemIconSvg } from "./SurvivalItemIcons";

export interface MasterLibraryItemsTabProps {
  catalogItems: readonly SurvivalItemCatalogEntry[];
  players: LibraryPlayerTarget[];
  isSavingCatalog: boolean;
  isSendingChest: boolean;
  onSaveCatalogItem: (draft: CatalogItemDraft) => Promise<ChestActionResult>;
  onDeleteCatalogItem: (catalogId: string) => Promise<ChestActionResult>;
  onResetCatalogDefaults: () => Promise<ChestActionResult>;
  onSendChestToPlayers: (params: {
    title: string;
    description?: string;
    items: SurvivalChestItemEntry[];
    targetPlayerIds: string[];
    localTestPreview?: boolean;
  }) => Promise<ChestActionResult>;
}

type EditorEffectMode =
  | "none"
  | "restore_hunger"
  | "restore_thirst"
  | "restore_hunger_thirst"
  | "heal_hp"
  | "restore_sm"
  | "roll_formula";

export const MasterLibraryItemsTab: React.FC<MasterLibraryItemsTabProps> = ({
  catalogItems,
  players,
  isSavingCatalog,
  isSendingChest,
  onSaveCatalogItem,
  onDeleteCatalogItem,
  onResetCatalogDefaults,
  onSendChestToPlayers,
}) => {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | SurvivalItemCategory
  >("all");
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Estado do Editor de Item Padrão / Novo Item
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingCatalogId, setEditingCatalogId] = useState<string | undefined>(
    undefined,
  );
  const [draftName, setDraftName] = useState("");
  const [draftDesc, setDraftDesc] = useState("");
  const [draftCategory, setDraftCategory] =
    useState<SurvivalItemCategory>("resource");
  const [draftIcon, setDraftIcon] = useState<SurvivalItemIconId>("generic");
  const [draftWidth, setDraftWidth] = useState(1);
  const [draftHeight, setDraftHeight] = useState(1);
  const [draftQty, setDraftQty] = useState(1);
  const [draftConsumable, setDraftConsumable] = useState(false);
  const [effectMode, setEffectMode] = useState<EditorEffectMode>("none");
  const [effectAmount, setEffectAmount] = useState(2);
  const [effectSecondAmount, setEffectSecondAmount] = useState(2);
  const [effectFormula, setEffectFormula] = useState("1d6+FOR");

  // Estado do Montador de Baú (Estilo RE4)
  const [chestTitle, setChestTitle] = useState("Baú de Suprimentos");
  const [chestDesc, setChestDesc] = useState("");
  const [chestItems, setChestItems] = useState<SurvivalChestItemEntry[]>([]);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [includeLocalPreview, setIncludeLocalPreview] = useState(false);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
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
  }, [catalogItems, categoryFilter, search]);

  const validPlayerIdsSet = useMemo(
    () => new Set(players.map((p) => p.id)),
    [players],
  );
  const effectiveSelectedPlayers = useMemo(
    () => selectedPlayerIds.filter((id) => validPlayerIdsSet.has(id)),
    [selectedPlayerIds, validPlayerIdsSet],
  );

  const openNewEditor = () => {
    setFeedback(null);
    setEditingCatalogId(undefined);
    setDraftName("");
    setDraftDesc("");
    setDraftCategory("resource");
    setDraftIcon("generic");
    setDraftWidth(1);
    setDraftHeight(1);
    setDraftQty(1);
    setDraftConsumable(false);
    setEffectMode("none");
    setEffectAmount(2);
    setEffectSecondAmount(2);
    setEffectFormula("1d6+FOR");
    setIsEditorOpen(true);
  };

  const openEditEditor = (entry: SurvivalItemCatalogEntry) => {
    setFeedback(null);
    setEditingCatalogId(entry.catalogId);
    setDraftName(entry.name);
    setDraftDesc(entry.description);
    setDraftCategory(entry.category);
    setDraftIcon(entry.iconId);
    setDraftWidth(entry.baseWidth);
    setDraftHeight(entry.baseHeight);
    setDraftQty(entry.defaultQuantity);
    setDraftConsumable(entry.consumableOnUse);

    const eff = entry.effect;
    if (eff.type === "restore_hunger") {
      setEffectMode("restore_hunger");
      setEffectAmount(eff.amount);
    } else if (eff.type === "restore_thirst") {
      setEffectMode("restore_thirst");
      setEffectAmount(eff.amount);
    } else if (eff.type === "restore_hunger_thirst") {
      setEffectMode("restore_hunger_thirst");
      setEffectAmount(eff.hunger);
      setEffectSecondAmount(eff.thirst);
    } else if (eff.type === "heal_hp") {
      setEffectMode("heal_hp");
      setEffectAmount(eff.amount);
    } else if (eff.type === "restore_sm") {
      setEffectMode("restore_sm");
      setEffectAmount(eff.amount);
    } else if (eff.type === "roll_formula") {
      setEffectMode("roll_formula");
      setEffectFormula(eff.formula);
    } else {
      setEffectMode("none");
    }
    setIsEditorOpen(true);
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    let effect: SurvivalItemEffect = { type: "none" };
    if (effectMode === "restore_hunger") {
      effect = { type: "restore_hunger", amount: Math.max(1, effectAmount) };
    } else if (effectMode === "restore_thirst") {
      effect = { type: "restore_thirst", amount: Math.max(1, effectAmount) };
    } else if (effectMode === "restore_hunger_thirst") {
      effect = {
        type: "restore_hunger_thirst",
        hunger: Math.max(0, effectAmount),
        thirst: Math.max(0, effectSecondAmount),
      };
    } else if (effectMode === "heal_hp") {
      effect = { type: "heal_hp", amount: Math.max(1, effectAmount) };
    } else if (effectMode === "restore_sm") {
      effect = { type: "restore_sm", amount: Math.max(1, effectAmount) };
    } else if (effectMode === "roll_formula" && effectFormula.trim()) {
      effect = {
        type: "roll_formula",
        formula: effectFormula.trim(),
        label: draftName.trim(),
      };
    }

    const res = await onSaveCatalogItem({
      catalogId: editingCatalogId,
      name: draftName,
      description: draftDesc,
      category: draftCategory,
      iconId: draftIcon,
      baseWidth: draftWidth,
      baseHeight: draftHeight,
      defaultQuantity: draftQty,
      consumableOnUse:
        effectMode === "restore_hunger" ||
        effectMode === "restore_thirst" ||
        effectMode === "restore_hunger_thirst" ||
        effectMode === "heal_hp" ||
        effectMode === "restore_sm"
          ? true
          : draftConsumable,
      effect,
    });

    if (!res.ok) {
      setFeedback({ type: "err", text: res.error || "Erro ao salvar item." });
      return;
    }

    setFeedback({
      type: "ok",
      text: editingCatalogId
        ? `Item "${draftName}" atualizado no catálogo do Mestre.`
        : `Item "${draftName}" criado na Biblioteca.`,
    });
    setIsEditorOpen(false);
  };

  const handleAddToChest = (entry: SurvivalItemCatalogEntry) => {
    setFeedback(null);
    setChestItems((prev) => [...prev, createChestItemEntryFromCatalog(entry)]);
  };

  const handleSendChest = async () => {
    setFeedback(null);
    if (chestItems.length === 0) {
      setFeedback({
        type: "err",
        text: "Adicione ao menos 1 item ao Baú antes de enviar.",
      });
      return;
    }
    if (effectiveSelectedPlayers.length === 0 && !includeLocalPreview) {
      setFeedback({
        type: "err",
        text: "Selecione pelo menos 1 jogador (ou ative 'Testar na Minha Tela').",
      });
      return;
    }

    const res = await onSendChestToPlayers({
      title: chestTitle,
      description: chestDesc,
      items: chestItems,
      targetPlayerIds: effectiveSelectedPlayers,
      localTestPreview: includeLocalPreview,
    });

    if (!res.ok) {
      setFeedback({
        type: "err",
        text: res.error || "Não foi possível enviar o baú.",
      });
      return;
    }

    setFeedback({
      type: "ok",
      text: `Baú "${chestTitle.trim() || "Baú de Suprimentos"}" (${chestItems.length} item(ns)) enviado com sucesso.`,
    });
    setChestItems([]);
    setChestDesc("");
  };

  return (
    <div
      className="flex flex-col gap-4"
      data-testid="master-library-items-tab"
    >
      {feedback && (
        <div
          role={feedback.type === "err" ? "alert" : "status"}
          data-testid="master-items-feedback"
          className={`px-3.5 py-2.5 text-xs border flex items-center justify-between gap-2 ${
            feedback.type === "err"
              ? "bg-red-950/45 border-red-700/60 text-red-300"
              : "bg-emerald-950/40 border-emerald-600/50 text-emerald-300"
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            {feedback.type === "err" ? (
              <AlertTriangle size={14} className="shrink-0 text-red-400" />
            ) : (
              <CheckCircle2 size={14} className="shrink-0 text-emerald-400" />
            )}
            <span className="truncate">{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-white/60 hover:text-white cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-4 items-start">
        {/* COLUNA PRINCIPAL: CATÁLOGO EDITÁVEL DO MESTRE */}
        <div className="bg-[#0c0c10] border border-[#202028] p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#202028] pb-3">
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Catálogo de Itens do Mestre ({catalogItems.length})
              </h3>
              <p className="text-[11px] text-[#8e90a0]">
                Edite os itens padrões, crie novos e monte baús RE4 para enviar aos jogadores. Jogadores não têm acesso aos templates prontos.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="master-items-reset-btn"
                onClick={async () => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    return;
                  }
                  setConfirmReset(false);
                  const res = await onResetCatalogDefaults();
                  if (res.ok) {
                    setFeedback({
                      type: "ok",
                      text: "Itens padrões restaurados na Biblioteca.",
                    });
                  }
                }}
                className={`min-h-[40px] px-3 border text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                  confirmReset
                    ? "bg-[#7f1d1d] border-[#ef4444] text-white"
                    : "bg-[#14141c] hover:bg-[#1c1c28] border-[#282834] text-[#9ca3af] hover:text-white"
                }`}
              >
                <RotateCcw size={13} />
                <span>{confirmReset ? "Confirmar Reset" : "Restaurar Padrões"}</span>
              </button>

              <button
                type="button"
                data-testid="master-items-create-btn"
                onClick={openNewEditor}
                className="min-h-[40px] px-3.5 bg-[var(--op-red)] hover:bg-[var(--op-red-bright)] border border-[#ff8085]/40 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <Plus size={14} />
                <span>Novo Item</span>
              </button>
            </div>
          </div>

          {/* EDITOR INLINE QUANDO ABERTO */}
          {isEditorOpen && (
            <form
              onSubmit={handleSaveEditor}
              data-testid="master-item-editor-form"
              className="bg-[#09090d] border border-[#8f171c]/70 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-[#22222c] pb-2">
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  {editingCatalogId
                    ? "Editar Item do Catálogo"
                    : "Criar Novo Item na Biblioteca"}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="text-[#9ca3af] hover:text-white cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                    Nome do Item *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    data-testid="master-item-name-input"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Ex: Revólver .38"
                    className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] focus:border-[var(--op-red-bright)] text-white text-sm px-3 rounded-none outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                    Categoria
                  </label>
                  <select
                    value={draftCategory}
                    onChange={(e) =>
                      setDraftCategory(e.target.value as SurvivalItemCategory)
                    }
                    className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] focus:border-[var(--op-red-bright)] text-white text-sm px-3 rounded-none outline-none"
                  >
                    {VALID_ITEM_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {SURVIVAL_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                  Descrição
                </label>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  placeholder="Efeitos narrativos, observações de sobrevivência..."
                  className="w-full bg-[#060609] border border-[#2a2a36] focus:border-[var(--op-red-bright)] text-white text-sm p-2.5 rounded-none outline-none resize-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                    Largura
                  </label>
                  <select
                    value={draftWidth}
                    onChange={(e) => setDraftWidth(Number(e.target.value))}
                    className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-2.5 rounded-none"
                  >
                    {[1, 2, 3, 4, 5, 6].map((w) => (
                      <option key={w} value={w}>
                        {w} cél.
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                    Altura
                  </label>
                  <select
                    value={draftHeight}
                    onChange={(e) => setDraftHeight(Number(e.target.value))}
                    className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-2.5 rounded-none"
                  >
                    {[1, 2, 3, 4, 5].map((h) => (
                      <option key={h} value={h}>
                        {h} cél.
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                    Qtd Padrão
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={draftQty}
                    onChange={(e) =>
                      setDraftQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-2.5 rounded-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                    Ação / Efeito
                  </label>
                  <select
                    value={effectMode}
                    onChange={(e) =>
                      setEffectMode(e.target.value as EditorEffectMode)
                    }
                    className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-2.5 rounded-none"
                  >
                    <option value="none">Passivo / Sem ação direta</option>
                    <option value="restore_hunger">Restaurar Fome</option>
                    <option value="restore_thirst">Restaurar Sede</option>
                    <option value="restore_hunger_thirst">
                      Restaurar Fome e Sede
                    </option>
                    <option value="heal_hp">Curar PV</option>
                    <option value="restore_sm">Restaurar Sanidade (SM)</option>
                    <option value="roll_formula">Rolar Fórmula</option>
                  </select>
                </div>

                {effectMode === "roll_formula" ? (
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                      Fórmula
                    </label>
                    <input
                      type="text"
                      value={effectFormula}
                      onChange={(e) => setEffectFormula(e.target.value)}
                      className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-3 rounded-none"
                    />
                  </div>
                ) : effectMode === "restore_hunger_thirst" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                        +Fome
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={effectAmount}
                        onChange={(e) =>
                          setEffectAmount(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-2.5 rounded-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                        +Sede
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={12}
                        value={effectSecondAmount}
                        onChange={(e) =>
                          setEffectSecondAmount(
                            Math.max(0, Number(e.target.value) || 0),
                          )
                        }
                        className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-2.5 rounded-none"
                      />
                    </div>
                  </div>
                ) : effectMode !== "none" ? (
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
                      Valor (+N)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={effectAmount}
                      onChange={(e) =>
                        setEffectAmount(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="w-full min-h-[42px] bg-[#060609] border border-[#2a2a36] text-white text-sm px-3 rounded-none"
                    />
                  </div>
                ) : null}
              </div>

              {/* Ícone SVG */}
              <div>
                <span className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1.5">
                  Ícone do Item
                </span>
                <div className="grid grid-cols-7 sm:grid-cols-13 gap-1">
                  {VALID_ITEM_ICON_IDS.map((iconId) => (
                    <button
                      key={iconId}
                      type="button"
                      onClick={() => setDraftIcon(iconId)}
                      aria-label={`Ícone ${iconId}`}
                      className={`aspect-square p-1.5 border flex items-center justify-center cursor-pointer ${
                        draftIcon === iconId
                          ? "bg-[#241116] border-[#f87171] text-white"
                          : "bg-[#0a0a0f] border-[#252530] text-[#9ca3af] hover:text-white"
                      }`}
                    >
                      <SurvivalItemIconSvg
                        iconId={iconId}
                        className="w-full h-full"
                      />
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(false)}
                  className="btn-menu !min-h-[40px] !py-1.5 !px-4 text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingCatalog}
                  data-testid="master-item-save-btn"
                  className="min-h-[40px] px-4 bg-[#8f171c] hover:bg-[#a91c22] border border-[#ff8085]/40 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                >
                  {isSavingCatalog && (
                    <Loader2 size={13} className="animate-spin" />
                  )}
                  <span>Salvar Item</span>
                </button>
              </div>
            </form>
          )}

          {/* BUSCA + FILTROS */}
          <div className="flex flex-col gap-2">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6e7080]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar no catálogo de itens..."
                className="w-full min-h-[42px] bg-[#08080c] border border-[#282834] focus:border-[var(--op-red-bright)] text-white text-xs pl-9 pr-3 rounded-none outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className={`px-2.5 py-1.5 text-[10px] uppercase tracking-wider border cursor-pointer ${
                  categoryFilter === "all"
                    ? "bg-[#221014] border-[#b52a30] text-white font-bold"
                    : "bg-[#121218] border-[#262632] text-[#9ca3af] hover:text-white"
                }`}
              >
                Todos ({catalogItems.length})
              </button>
              {VALID_ITEM_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1.5 text-[10px] uppercase tracking-wider border cursor-pointer ${
                    categoryFilter === cat
                      ? "bg-[#221014] border-[#b52a30] text-white font-bold"
                      : "bg-[#121218] border-[#262632] text-[#9ca3af] hover:text-white"
                  }`}
                >
                  {SURVIVAL_CATEGORY_META[cat].label}
                </button>
              ))}
            </div>
          </div>

          {/* LISTA DE ITENS DO MESTRE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {filteredItems.map((entry) => {
              const meta = SURVIVAL_CATEGORY_META[entry.category];
              const effText = formatEffectSummary(entry.effect);
              const isConfirmingDel = confirmDeleteId === entry.catalogId;

              return (
                <div
                  key={entry.catalogId}
                  data-testid={`master-catalog-card-${entry.catalogId}`}
                  className="bg-[#09090d] border border-[#242430] p-3 flex flex-col gap-2.5"
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className="w-11 h-11 shrink-0 border flex items-center justify-center p-1.5"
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
                      <div className="text-[10px] text-[#8f91a0] flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span style={{ color: meta.accentColor }}>
                          {meta.label}
                        </span>
                        {effText && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#e2e8f0]">{effText}</span>
                          </>
                        )}
                      </div>
                      <p className="text-[11px] text-[#7c7e8e] mt-1 line-clamp-2 leading-snug">
                        {entry.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 border-t border-[#1b1b24]">
                    <button
                      type="button"
                      data-testid={`master-add-to-chest-${entry.catalogId}`}
                      onClick={() => handleAddToChest(entry)}
                      className="flex-1 min-h-[36px] px-2 bg-[#1a130b] hover:bg-[#271b0d] border border-[#b45309]/70 text-[#fde68a] text-[11px] font-bold uppercase tracking-wider flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Archive size={12} />
                      <span>+ Baú</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`master-edit-item-${entry.catalogId}`}
                      onClick={() => openEditEditor(entry)}
                      aria-label={`Editar ${entry.name}`}
                      className="min-h-[36px] px-2.5 bg-[#121218] hover:bg-[#1c1c26] border border-[#2a2a36] text-[#d4d4d8] text-[11px] flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 size={12} />
                      <span>Editar</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`master-delete-item-${entry.catalogId}`}
                      onClick={async () => {
                        if (!isConfirmingDel) {
                          setConfirmDeleteId(entry.catalogId);
                          return;
                        }
                        setConfirmDeleteId(null);
                        await onDeleteCatalogItem(entry.catalogId);
                      }}
                      aria-label={`Excluir ${entry.name}`}
                      className={`min-h-[36px] px-2 border text-[11px] flex items-center justify-center cursor-pointer ${
                        isConfirmingDel
                          ? "bg-[#7f1d1d] border-[#ef4444] text-white font-bold"
                          : "bg-[#121218] hover:bg-[#221014] border-[#2a2a36] text-[#f87171]"
                      }`}
                    >
                      {isConfirmingDel ? "Confirmar" : <Trash2 size={12} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* COLUNA DIREITA: MONTADOR DE BAÚ (ESTILO RE4) */}
        <div
          className="bg-[#0c0c10] border border-[#3a2626] border-t-2 border-t-[#d97706] p-4 flex flex-col gap-3"
          data-testid="master-chest-builder"
        >
          <div className="flex items-center gap-2 border-b border-[#22222c] pb-2.5">
            <Archive size={18} className="text-[#fbbf24] shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Enviar como Baú (RE4)
              </h3>
              <p className="text-[11px] text-[#8e90a0]">
                Os jogadores recebem uma HUD estilo RE4 para organizar e coletar.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
              Título do Baú
            </label>
            <input
              type="text"
              maxLength={64}
              data-testid="chest-builder-title"
              value={chestTitle}
              onChange={(e) => setChestTitle(e.target.value)}
              placeholder="Ex: Baú da Enfermaria"
              className="w-full min-h-[40px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-3 rounded-none outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#b4b6c4] mb-1">
              Observação / Contexto (opcional)
            </label>
            <input
              type="text"
              maxLength={280}
              data-testid="chest-builder-desc"
              value={chestDesc}
              onChange={(e) => setChestDesc(e.target.value)}
              placeholder="Ex: Caixa trancada atrás do balcão..."
              className="w-full min-h-[40px] bg-[#08080c] border border-[#2a2a36] text-white text-xs px-3 rounded-none outline-none"
            />
          </div>

          {/* ITENS NO BAÚ */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#d4d4d8] font-bold">
              <span>Itens no Baú ({chestItems.length})</span>
              {chestItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setChestItems([])}
                  className="text-[10px] text-[#f87171] hover:underline cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>

            {chestItems.length === 0 ? (
              <div className="border border-dashed border-[#2b2b36] bg-[#08080c] p-4 text-center text-[11px] text-[#7c7e8e]">
                Clique em <strong className="text-[#fde68a]">+ Baú</strong> nos itens ao lado para montar o conteúdo.
              </div>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-[260px] overflow-y-auto">
                {chestItems.map((ci) => {
                  const meta = SURVIVAL_CATEGORY_META[ci.category];
                  return (
                    <div
                      key={ci.chestItemId}
                      className="bg-[#09090d] border border-[#242430] p-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className="w-8 h-8 shrink-0 border flex items-center justify-center p-1"
                          style={{
                            background: meta.tileBg,
                            borderColor: meta.borderColor,
                            color: meta.accentColor,
                          }}
                        >
                          <SurvivalItemIconSvg
                            iconId={ci.iconId}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {ci.name}
                          </div>
                          <div className="text-[10px] text-[#8a8b99]">
                            {ci.baseWidth}×{ci.baseHeight}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setChestItems((prev) =>
                              prev.map((x) =>
                                x.chestItemId === ci.chestItemId
                                  ? { ...x, quantity: Math.max(1, x.quantity - 1) }
                                  : x,
                              ),
                            )
                          }
                          className="w-7 h-7 bg-[#14141c] border border-[#2a2a36] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Minus size={11} />
                        </button>
                        <span className="w-6 text-center text-xs font-bold text-white tabular-nums">
                          {ci.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setChestItems((prev) =>
                              prev.map((x) =>
                                x.chestItemId === ci.chestItemId
                                  ? { ...x, quantity: Math.min(99, x.quantity + 1) }
                                  : x,
                              ),
                            )
                          }
                          className="w-7 h-7 bg-[#14141c] border border-[#2a2a36] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus size={11} />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setChestItems((prev) =>
                              prev.filter((x) => x.chestItemId !== ci.chestItemId),
                            )
                          }
                          className="w-7 h-7 bg-[#1a0d10] border border-[#3a1f24] text-[#f87171] flex items-center justify-center cursor-pointer ml-0.5"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* DESTINATÁRIOS */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] uppercase tracking-wider text-[#d4d4d8] font-bold">
                Destinatários ({effectiveSelectedPlayers.length})
              </span>
              {players.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPlayerIds(players.map((p) => p.id))
                    }
                    className="px-2 py-0.5 text-[10px] uppercase border border-[#2c2c38] bg-[#121218] text-[#d4d4d8] cursor-pointer"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedPlayerIds([])}
                    className="px-2 py-0.5 text-[10px] uppercase border border-[#2c2c38] bg-[#121218] text-[#9ca3af] cursor-pointer"
                  >
                    Limpar
                  </button>
                </div>
              )}
            </div>

            {players.length === 0 ? (
              <div className="border border-dashed border-[#2b2b36] bg-[#08080c] p-2.5 text-[11px] text-[#7c7e8e]">
                Nenhum jogador conectado no momento.
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {players.map((p) => {
                  const checked = effectiveSelectedPlayers.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      data-testid={`chest-target-player-${p.id}`}
                      onClick={() =>
                        setSelectedPlayerIds((prev) =>
                          prev.includes(p.id)
                            ? prev.filter((id) => id !== p.id)
                            : [...prev, p.id],
                        )
                      }
                      className={`min-h-[36px] px-2.5 py-1 border text-[11px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                        checked
                          ? "bg-[#1a130b] border-[#d97706] text-white font-bold"
                          : "bg-[#101016] border-[#262632] text-[#a1a1aa]"
                      }`}
                    >
                      <span
                        className={`w-3.5 h-3.5 border flex items-center justify-center ${
                          checked
                            ? "border-[#fbbf24] bg-[#b45309]/40 text-white"
                            : "border-[#3f3f46]"
                        }`}
                      >
                        {checked && <Check size={10} />}
                      </span>
                      <span>{p.name || p.id.slice(0, 8)}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Opção para o Mestre testar/abrir o Baú na própria tela também */}
            <label className="flex items-center gap-2 pt-1 text-[11px] text-[#b4b6c4] cursor-pointer select-none">
              <input
                type="checkbox"
                data-testid="chest-local-preview-checkbox"
                checked={includeLocalPreview}
                onChange={(e) => setIncludeLocalPreview(e.target.checked)}
                className="accent-[#d97706]"
              />
              <span>Abrir Baú na minha ficha também (teste local)</span>
            </label>
          </div>

          <button
            type="button"
            disabled={isSendingChest || chestItems.length === 0}
            data-testid="chest-send-btn"
            onClick={handleSendChest}
            className="min-h-[44px] w-full px-4 py-2.5 bg-[#92400e] hover:bg-[#b45309] disabled:opacity-45 border border-[#fbbf24]/40 text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {isSendingChest ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Send size={14} />
            )}
            <span>
              {isSendingChest
                ? "Enviando Baú..."
                : "Enviar Baú aos Jogadores"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
