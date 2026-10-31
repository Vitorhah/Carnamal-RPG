import React, { useState, useMemo } from "react";
import {
  Search,
  Plus,
  FolderPlus,
  Folder,
  FolderOpen,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Users,
  UserCheck,
  Repeat,
  Lock,
  Unlock,
  X,
  Check,
  Share2,
} from "lucide-react";
import {
  HandoutItem,
  HandoutFolder,
  HandoutType,
  HandoutVisibility,
  HANDOUT_TYPE_META,
} from "../types/handouts";
import {
  HandoutViewerModal,
  getHandoutTypeIcon,
} from "./HandoutViewerModal";
import { HandoutFormModal } from "./HandoutFormModal";

interface HandoutsViewProps {
  handouts: HandoutItem[];
  folders: HandoutFolder[];
  isMestre: boolean;
  userUid: string | null;
  players: { id: string; name?: string }[];
  onSaveHandout: (
    data: Omit<HandoutItem, "id" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => Promise<void> | void;
  onDeleteHandout: (id: string) => Promise<void> | void;
  onToggleRevealSecret: (handout: HandoutItem) => Promise<void> | void;
  onQuickChangeVisibility: (
    handout: HandoutItem,
    visibility: HandoutVisibility,
    sharedWith?: string[]
  ) => Promise<void> | void;
  onCreateFolder: (name: string) => Promise<void> | void;
  onDeleteFolder: (folderId: string) => Promise<void> | void;
  externalSelectedHandoutId?: string | null;
  onClearExternalSelectedHandout?: () => void;
}

export const HandoutsView: React.FC<HandoutsViewProps> = ({
  handouts,
  folders,
  isMestre,
  userUid,
  players,
  onSaveHandout,
  onDeleteHandout,
  onToggleRevealSecret,
  onQuickChangeVisibility,
  onCreateFolder,
  onDeleteFolder,
  externalSelectedHandoutId,
  onClearExternalSelectedHandout,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFolderId, setSelectedFolderId] = useState<string>("ALL");
  const [selectedType, setSelectedType] = useState<HandoutType | "ALL">("ALL");
  const [visibilityFilter, setVisibilityFilter] = useState<
    "ALL" | "PRIVATE" | "SHARED"
  >("ALL");

  const [viewingId, setViewingId] = useState<string | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingHandout, setEditingHandout] = useState<HandoutItem | null>(
    null
  );

  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sharingPopoverId, setSharingPopoverId] = useState<string | null>(null);

  // Respect external handout open trigger (e.g., from notification toast)
  const activeViewingId = externalSelectedHandoutId || viewingId;

  const handleCloseViewer = () => {
    setViewingId(null);
    if (onClearExternalSelectedHandout) {
      onClearExternalSelectedHandout();
    }
  };

  // Filter handouts accessible to the current user
  const accessibleHandouts = useMemo(() => {
    if (isMestre) return handouts;
    return handouts.filter((h) => {
      if (h.visibility === "all") return true;
      if (
        h.visibility === "individual" &&
        userUid &&
        Array.isArray(h.sharedWith) &&
        h.sharedWith.includes(userUid)
      ) {
        return true;
      }
      return false;
    });
  }, [handouts, isMestre, userUid]);

  // Apply search, folder, type, and visibility filters
  const filteredHandouts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accessibleHandouts
      .filter((h) => {
        if (selectedFolderId === "NONE" && h.folderId !== null) return false;
        if (
          selectedFolderId !== "ALL" &&
          selectedFolderId !== "NONE" &&
          h.folderId !== selectedFolderId
        ) {
          return false;
        }
        if (selectedType !== "ALL" && h.type !== selectedType) return false;
        if (isMestre) {
          if (visibilityFilter === "PRIVATE" && h.visibility !== "private")
            return false;
          if (visibilityFilter === "SHARED" && h.visibility === "private")
            return false;
        }
        if (q) {
          const inTitle = h.title.toLowerCase().includes(q);
          const inDesc = (h.description || "").toLowerCase().includes(q);
          const inContent = (h.content || "").toLowerCase().includes(q);
          return inTitle || inDesc || inContent;
        }
        return true;
      })
      .sort((a, b) => (b.updatedAt || b.createdAt) - (a.updatedAt || a.createdAt));
  }, [
    accessibleHandouts,
    searchQuery,
    selectedFolderId,
    selectedType,
    visibilityFilter,
    isMestre,
  ]);

  const folderMap = useMemo(() => {
    const map: Record<string, string> = {};
    folders.forEach((f) => {
      map[f.id] = f.name;
    });
    return map;
  }, [folders]);

  const activeViewingHandout = useMemo(
    () => accessibleHandouts.find((h) => h.id === activeViewingId) || null,
    [accessibleHandouts, activeViewingId]
  );

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim();
    if (!clean) return;
    await onCreateFolder(clean);
    setNewFolderName("");
    setShowNewFolderInput(false);
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-4 lg:px-6 pb-24">
      {/* Compact Header & Controls */}
      <div className="bg-[#0c0c11] border border-[#20202a] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FolderOpen size={17} className="text-[#ff8085]" />
            <h1 className="text-sm sm:text-base font-mono font-bold uppercase tracking-widest text-white">
              Handouts
            </h1>
            <span className="text-[10px] font-mono px-1.5 py-0.5 bg-[#161620] border border-[#2a2a38] text-[#9b9aa8]">
              {filteredHandouts.length}
            </span>
          </div>

          {isMestre && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewFolderInput((v) => !v)}
                className="min-h-[38px] px-2.5 sm:px-3 flex items-center gap-1.5 bg-[#14141d] hover:bg-[#1e1e2b] border border-[#2b2b39] text-gray-200 font-mono text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation"
                title="Criar Pasta"
              >
                <FolderPlus size={14} />
                <span className="hidden xs:inline">Pasta</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingHandout(null);
                  setIsFormOpen(true);
                }}
                className="min-h-[38px] px-3 sm:px-3.5 flex items-center gap-1.5 bg-[#8f171c] hover:bg-[#a81c22] border border-[#ff8085]/50 text-white font-mono text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation shadow-[0_0_12px_rgba(143,23,28,0.3)]"
              >
                <Plus size={14} />
                <span>Novo Handout</span>
              </button>
            </div>
          )}
        </div>

        {/* Inline New Folder Form */}
        {isMestre && showNewFolderInput && (
          <form
            onSubmit={handleCreateFolderSubmit}
            className="flex items-center gap-2 pt-2 border-t border-[#1e1e28]"
          >
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Nome da nova pasta..."
              autoFocus
              className="flex-1 h-9 px-3 bg-[#08080c] border border-[#292936] focus:border-[#8f171c] text-white text-xs font-mono outline-none"
            />
            <button
              type="submit"
              className="h-9 px-3 bg-[#8f171c] hover:bg-[#a81c22] border border-[#ff8085]/40 text-white font-mono text-xs font-bold uppercase cursor-pointer"
            >
              Criar
            </button>
            <button
              type="button"
              onClick={() => {
                setShowNewFolderInput(false);
                setNewFolderName("");
              }}
              className="w-9 h-9 flex items-center justify-center bg-[#14141c] border border-[#282834] text-gray-400 hover:text-white cursor-pointer"
            >
              <X size={14} />
            </button>
          </form>
        )}

        {/* Search + Type & Visibility Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6e6d7a] pointer-events-none"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar título, descrição ou texto..."
              className="w-full h-10 pl-9 pr-8 bg-[#08080c] border border-[#23232f] focus:border-[#8f171c] text-white text-xs font-mono outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center text-gray-400 hover:text-white cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedType}
              onChange={(e) =>
                setSelectedType(e.target.value as HandoutType | "ALL")
              }
              className="h-10 px-2.5 bg-[#08080c] border border-[#23232f] focus:border-[#8f171c] text-gray-200 text-xs font-mono outline-none cursor-pointer flex-1 sm:flex-initial"
              aria-label="Filtrar por tipo"
            >
              <option value="ALL">Todos os Tipos</option>
              {(Object.keys(HANDOUT_TYPE_META) as HandoutType[]).map((t) => (
                <option key={t} value={t}>
                  {HANDOUT_TYPE_META[t].shortLabel}
                </option>
              ))}
            </select>

            {isMestre && (
              <select
                value={visibilityFilter}
                onChange={(e) =>
                  setVisibilityFilter(
                    e.target.value as "ALL" | "PRIVATE" | "SHARED"
                  )
                }
                className="h-10 px-2.5 bg-[#08080c] border border-[#23232f] focus:border-[#8f171c] text-gray-200 text-xs font-mono outline-none cursor-pointer flex-1 sm:flex-initial"
                aria-label="Filtrar por visibilidade"
              >
                <option value="ALL">Visibilidade: Todos</option>
                <option value="SHARED">Compartilhados</option>
                <option value="PRIVATE">Privados</option>
              </select>
            )}
          </div>
        </div>

        {/* Folder Bar */}
        {(folders.length > 0 || isMestre) && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-0.5 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedFolderId("ALL")}
              className={`min-h-[34px] px-2.5 py-1 flex items-center gap-1.5 border font-mono text-[11px] uppercase tracking-wider shrink-0 transition-colors cursor-pointer ${
                selectedFolderId === "ALL"
                  ? "bg-[#1a0b0e] border-[#8f171c] text-white font-bold"
                  : "bg-[#09090d] border-[#20202a] text-[#8e8d9a] hover:text-gray-200"
              }`}
            >
              <span>Todas</span>
            </button>

            {folders.map((folder) => {
              const active = selectedFolderId === folder.id;
              return (
                <div
                  key={folder.id}
                  className={`min-h-[34px] flex items-center border shrink-0 transition-colors ${
                    active
                      ? "bg-[#1a0b0e] border-[#8f171c] text-white"
                      : "bg-[#09090d] border-[#20202a] text-[#8e8d9a] hover:text-gray-200"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className="px-2.5 py-1 flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider cursor-pointer"
                  >
                    <Folder size={12} />
                    <span>{folder.name}</span>
                  </button>
                  {isMestre && (
                    <button
                      type="button"
                      onClick={() => onDeleteFolder(folder.id)}
                      className="px-1.5 py-1 text-gray-500 hover:text-red-400 border-l border-white/10 cursor-pointer"
                      title={`Remover pasta ${folder.name}`}
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              );
            })}

            {folders.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedFolderId("NONE")}
                className={`min-h-[34px] px-2.5 py-1 flex items-center gap-1.5 border font-mono text-[11px] uppercase tracking-wider shrink-0 transition-colors cursor-pointer ${
                  selectedFolderId === "NONE"
                    ? "bg-[#1a0b0e] border-[#8f171c] text-white font-bold"
                    : "bg-[#09090d] border-[#20202a] text-[#8e8d9a] hover:text-gray-200"
                }`}
              >
                <span>Sem Pasta</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Handouts Grid / List */}
      {filteredHandouts.length === 0 ? (
        <div className="mt-4 p-8 bg-[#0c0c11] border border-dashed border-[#242430] text-center">
          <p className="text-xs font-mono text-[#7c7b8a]">
            {isMestre
              ? "Nenhum Handout encontrado com os filtros atuais."
              : "Nenhum Handout compartilhado com você até o momento."}
          </p>
        </div>
      ) : (
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredHandouts.map((item) => {
            const hasBack =
              Boolean(item.hasBackSide) &&
              Boolean(item.backText?.trim() || item.backImageUrl?.trim());
            const hasSecret = Boolean(
              item.secretText?.trim() || item.secretImageUrl?.trim()
            );
            const fName = item.folderId ? folderMap[item.folderId] : undefined;
            const isConfirmingDelete = confirmDeleteId === item.id;
            const isSharingOpen = sharingPopoverId === item.id;

            return (
              <div
                key={item.id}
                className="bg-[#0c0c11] border border-[#22222d] hover:border-[#8f171c]/60 flex flex-col justify-between transition-colors group"
              >
                {/* Clickable Area to Open Viewer */}
                <div
                  onClick={() => setViewingId(item.id)}
                  className="p-3.5 flex-1 flex flex-col gap-2.5 cursor-pointer"
                >
                  {/* Top Row: Type Icon + Title + Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 flex items-center justify-center bg-[#180a0d] border border-[#8f171c]/60 text-[#ff8085] shrink-0">
                        {getHandoutTypeIcon(item.type, 14)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wide text-white truncate">
                          {item.title}
                        </h3>
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <span className="text-[9px] font-mono uppercase text-[#8e8d9a]">
                            {HANDOUT_TYPE_META[item.type]?.shortLabel}
                          </span>
                          {fName && (
                            <span className="text-[9px] font-mono uppercase px-1 bg-[#161620] border border-[#282836] text-[#9e9dab]">
                              {fName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Flip / Secret Indicators */}
                    <div className="flex items-center gap-1 shrink-0">
                      {hasBack && (
                        <span
                          className="px-1.5 py-0.5 text-[9px] font-mono uppercase bg-[#161620] border border-[#2e2e3d] text-[#c4c3d0] flex items-center gap-1"
                          title="Possui frente e verso (virar papel)"
                        >
                          <Repeat size={10} />
                          <span>Verso</span>
                        </span>
                      )}

                      {hasSecret && (isMestre || item.secretRevealed) && (
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase border flex items-center gap-1 ${
                            item.secretRevealed
                              ? "bg-emerald-950/70 border-emerald-500/50 text-emerald-300"
                              : "bg-amber-950/70 border-amber-500/50 text-amber-300"
                          }`}
                          title={
                            item.secretRevealed
                              ? "Segredo revelado"
                              : "Segredo oculto"
                          }
                        >
                          {item.secretRevealed ? (
                            <Unlock size={10} />
                          ) : (
                            <Lock size={10} />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Image Preview (if present) */}
                  {item.imageUrl?.trim() && (
                    <div className="w-full h-32 bg-[#07070a] border border-[#1a1a24] overflow-hidden flex items-center justify-center">
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="w-full h-full object-cover opacity-90 group-hover:opacity-100 transition-opacity"
                      />
                    </div>
                  )}

                  {/* Description or Content Snippet */}
                  {(item.description || item.content) && (
                    <p className="text-xs text-[#9b9aa8] font-mono line-clamp-2 leading-relaxed">
                      {item.description || item.content}
                    </p>
                  )}
                </div>

                {/* Master Action Bar */}
                {isMestre ? (
                  <div className="px-3 py-2 bg-[#09090d] border-t border-[#1c1c26] flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-1.5">
                      {/* Visibility Button */}
                      <button
                        type="button"
                        onClick={() =>
                          setSharingPopoverId(isSharingOpen ? null : item.id)
                        }
                        className={`min-h-[32px] px-2 py-1 flex items-center gap-1.5 border font-mono text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                          item.visibility === "all"
                            ? "bg-[#8f171c]/30 border-[#b52a30] text-[#ff9ea2]"
                            : item.visibility === "individual"
                            ? "bg-amber-950/50 border-amber-500/50 text-amber-300"
                            : "bg-[#14141d] border-[#282836] text-gray-400"
                        }`}
                        title="Alterar compartilhamento"
                      >
                        {item.visibility === "all" ? (
                          <>
                            <Users size={11} />
                            <span>Todos</span>
                          </>
                        ) : item.visibility === "individual" ? (
                          <>
                            <UserCheck size={11} />
                            <span>Indiv. ({item.sharedWith?.length || 0})</span>
                          </>
                        ) : (
                          <>
                            <EyeOff size={11} />
                            <span>Privado</span>
                          </>
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        {/* Quick Reveal Secret Toggle */}
                        {hasSecret && (
                          <button
                            type="button"
                            onClick={() => onToggleRevealSecret(item)}
                            className={`min-h-[32px] px-2 flex items-center gap-1 border font-mono text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                              item.secretRevealed
                                ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-300"
                                : "bg-amber-950/60 hover:bg-amber-900/70 border-amber-500/60 text-amber-200"
                            }`}
                            title={
                              item.secretRevealed
                                ? "Ocultar Segredo"
                                : "Revelar Segredo aos Jogadores"
                            }
                          >
                            {item.secretRevealed ? (
                              <>
                                <EyeOff size={11} />
                                <span>Ocultar</span>
                              </>
                            ) : (
                              <>
                                <Eye size={11} />
                                <span>Revelar</span>
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setEditingHandout(item);
                            setIsFormOpen(true);
                          }}
                          className="w-8 h-8 flex items-center justify-center bg-[#14141d] hover:bg-[#20202e] border border-[#282836] text-gray-300 hover:text-white cursor-pointer"
                          title="Editar Handout"
                        >
                          <Edit2 size={13} />
                        </button>

                        {isConfirmingDelete ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteHandout(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-8 px-2 bg-red-800 hover:bg-red-700 text-white font-mono text-[10px] font-bold uppercase cursor-pointer"
                              title="Confirmar exclusão"
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="w-8 h-8 flex items-center justify-center bg-[#161620] text-gray-400 hover:text-white cursor-pointer"
                              title="Cancelar"
                            >
                              <X size={12} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="w-8 h-8 flex items-center justify-center bg-[#14141d] hover:bg-red-950/60 border border-[#282836] hover:border-red-800/60 text-gray-400 hover:text-red-300 cursor-pointer"
                            title="Excluir Handout"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Quick Sharing Selector Drawer */}
                    {isSharingOpen && (
                      <div className="pt-2 border-t border-white/10 space-y-2">
                        <div className="grid grid-cols-3 gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onQuickChangeVisibility(item, "private", []);
                              setSharingPopoverId(null);
                            }}
                            className={`h-8 text-[10px] font-mono uppercase font-bold border cursor-pointer ${
                              item.visibility === "private"
                                ? "bg-[#1e1e2a] border-white/60 text-white"
                                : "bg-[#0c0c12] border-[#242430] text-gray-400"
                            }`}
                          >
                            Privado
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickChangeVisibility(item, "all", []);
                              setSharingPopoverId(null);
                            }}
                            className={`h-8 text-[10px] font-mono uppercase font-bold border cursor-pointer ${
                              item.visibility === "all"
                                ? "bg-[#8f171c] border-[#ff8085] text-white"
                                : "bg-[#0c0c12] border-[#242430] text-gray-400"
                            }`}
                          >
                            Todos
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onQuickChangeVisibility(
                                item,
                                "individual",
                                item.sharedWith || []
                              );
                            }}
                            className={`h-8 text-[10px] font-mono uppercase font-bold border cursor-pointer ${
                              item.visibility === "individual"
                                ? "bg-amber-900/70 border-amber-400 text-amber-100"
                                : "bg-[#0c0c12] border-[#242430] text-gray-400"
                            }`}
                          >
                            Individual
                          </button>
                        </div>

                        {item.visibility === "individual" && (
                          <div className="space-y-1 max-h-28 overflow-y-auto pt-1">
                            {players.length === 0 ? (
                              <div className="text-[10px] font-mono text-gray-500">
                                Nenhum jogador conectado.
                              </div>
                            ) : (
                              players.map((pl) => {
                                const isSel = (item.sharedWith || []).includes(
                                  pl.id
                                );
                                return (
                                  <button
                                    key={pl.id}
                                    type="button"
                                    onClick={() => {
                                      const currentList = item.sharedWith || [];
                                      const nextList = isSel
                                        ? currentList.filter(
                                            (id) => id !== pl.id
                                          )
                                        : [...currentList, pl.id];
                                      onQuickChangeVisibility(
                                        item,
                                        "individual",
                                        nextList
                                      );
                                    }}
                                    className={`w-full h-7 px-2 flex items-center justify-between border text-[10px] font-mono cursor-pointer ${
                                      isSel
                                        ? "bg-[#8f171c]/30 border-[#b52a30] text-white"
                                        : "bg-[#0c0c12] border-[#20202a] text-gray-400"
                                    }`}
                                  >
                                    <span className="truncate">
                                      {pl.name || `Agente (${pl.id.slice(0, 5)})`}
                                    </span>
                                    {isSel && <Check size={11} />}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div
                    onClick={() => setViewingId(item.id)}
                    className="px-3.5 py-2 bg-[#09090d] border-t border-[#1c1c26] flex items-center justify-between text-[10px] font-mono text-[#7c7b8a] group-hover:text-gray-200 cursor-pointer"
                  >
                    <span>
                      {item.visibility === "individual"
                        ? "Compartilhado com você"
                        : "Compartilhado com a mesa"}
                    </span>
                    <span className="uppercase font-bold text-[#ff8085]">
                      Abrir
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Viewer Modal */}
      <HandoutViewerModal
        handout={activeViewingHandout}
        folderName={
          activeViewingHandout?.folderId
            ? folderMap[activeViewingHandout.folderId]
            : undefined
        }
        isMestre={isMestre}
        onClose={handleCloseViewer}
        onToggleRevealSecret={
          isMestre ? (h) => onToggleRevealSecret(h) : undefined
        }
        onEditHandout={
          isMestre
            ? (h) => {
                handleCloseViewer();
                setEditingHandout(h);
                setIsFormOpen(true);
              }
            : undefined
        }
      />

      {/* Create / Edit Modal (Master only) */}
      {isMestre && (
        <HandoutFormModal
          isOpen={isFormOpen}
          editingItem={editingHandout}
          folders={folders}
          defaultFolderId={
            selectedFolderId !== "ALL" && selectedFolderId !== "NONE"
              ? selectedFolderId
              : null
          }
          players={players}
          onClose={() => {
            setIsFormOpen(false);
            setEditingHandout(null);
          }}
          onSave={onSaveHandout}
        />
      )}
    </div>
  );
};
