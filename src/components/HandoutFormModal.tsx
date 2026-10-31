import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Upload,
  Trash2,
  Repeat,
  Lock,
  Unlock,
  Users,
  UserCheck,
  EyeOff,
  Check,
} from "lucide-react";
import {
  HandoutItem,
  HandoutFolder,
  HandoutType,
  HandoutVisibility,
  HANDOUT_TYPE_META,
} from "../types/handouts";

interface HandoutFormModalProps {
  isOpen: boolean;
  editingItem: HandoutItem | null;
  folders: HandoutFolder[];
  defaultFolderId: string | null;
  players: { id: string; name?: string }[];
  onClose: () => void;
  onSave: (
    data: Omit<HandoutItem, "id" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => Promise<void> | void;
}

const compressImageFileToDataUrl = (
  file: File,
  maxWidth = 1280,
  quality = 0.8
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const src = ev.target?.result as string;
      if (!src) {
        reject(new Error("Falha ao ler arquivo"));
        return;
      }
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth || height > maxWidth) {
          if (width > height) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          } else {
            width = Math.round((width * maxWidth) / height);
            height = maxWidth;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = () => resolve(src);
      img.src = src;
    };
    reader.onerror = () => reject(new Error("Erro ao processar imagem"));
    reader.readAsDataURL(file);
  });
};

export const HandoutFormModal: React.FC<HandoutFormModalProps> = ({
  isOpen,
  editingItem,
  folders,
  defaultFolderId,
  players,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<HandoutType>("documento");
  const [folderId, setFolderId] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const [hasBackSide, setHasBackSide] = useState(false);
  const [backText, setBackText] = useState("");
  const [backImageUrl, setBackImageUrl] = useState("");

  const [hasSecret, setHasSecret] = useState(false);
  const [secretText, setSecretText] = useState("");
  const [secretImageUrl, setSecretImageUrl] = useState("");
  const [secretRevealed, setSecretRevealed] = useState(false);

  const [visibility, setVisibility] = useState<HandoutVisibility>("private");
  const [sharedWith, setSharedWith] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const frontFileRef = useRef<HTMLInputElement>(null);
  const backFileRef = useRef<HTMLInputElement>(null);
  const secretFileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingItem) {
      setTitle(editingItem.title || "");
      setDescription(editingItem.description || "");
      setType(editingItem.type || "documento");
      setFolderId(editingItem.folderId || null);
      setContent(editingItem.content || "");
      setImageUrl(editingItem.imageUrl || "");
      setHasBackSide(Boolean(editingItem.hasBackSide));
      setBackText(editingItem.backText || "");
      setBackImageUrl(editingItem.backImageUrl || "");
      const secretExists = Boolean(
        editingItem.secretText?.trim() || editingItem.secretImageUrl?.trim()
      );
      setHasSecret(secretExists);
      setSecretText(editingItem.secretText || "");
      setSecretImageUrl(editingItem.secretImageUrl || "");
      setSecretRevealed(Boolean(editingItem.secretRevealed));
      setVisibility(editingItem.visibility || "private");
      setSharedWith(
        Array.isArray(editingItem.sharedWith) ? editingItem.sharedWith : []
      );
    } else {
      setTitle("");
      setDescription("");
      setType("documento");
      setFolderId(defaultFolderId || null);
      setContent("");
      setImageUrl("");
      setHasBackSide(false);
      setBackText("");
      setBackImageUrl("");
      setHasSecret(false);
      setSecretText("");
      setSecretImageUrl("");
      setSecretRevealed(false);
      setVisibility("private");
      setSharedWith([]);
    }
  }, [isOpen, editingItem, defaultFolderId]);

  if (!isOpen) return null;

  const handleFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: "front" | "back" | "secret"
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      if (target === "front") setImageUrl(dataUrl);
      if (target === "back") setBackImageUrl(dataUrl);
      if (target === "secret") setSecretImageUrl(dataUrl);
    } catch {
      setErrorMsg("Não foi possível carregar a imagem selecionada.");
    } finally {
      e.target.value = "";
    }
  };

  const togglePlayerShare = (playerId: string) => {
    setSharedWith((prev) =>
      prev.includes(playerId)
        ? prev.filter((id) => id !== playerId)
        : [...prev, playerId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg("Informe um título para o Handout.");
      return;
    }
    if (visibility === "individual" && sharedWith.length === 0) {
      setErrorMsg("Selecione pelo menos um jogador para o compartilhamento individual.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      await onSave(
        {
          title: cleanTitle,
          description: description.trim(),
          type,
          folderId: folderId || null,
          content,
          imageUrl: imageUrl.trim(),
          hasBackSide,
          backText: hasBackSide ? backText : "",
          backImageUrl: hasBackSide ? backImageUrl.trim() : "",
          secretText: hasSecret ? secretText : "",
          secretImageUrl: hasSecret ? secretImageUrl.trim() : "",
          secretRevealed: hasSecret ? secretRevealed : false,
          visibility,
          sharedWith: visibility === "individual" ? sharedWith : [],
          sharedAt:
            visibility !== "private"
              ? editingItem?.sharedAt || Date.now()
              : undefined,
          secretRevealedAt:
            hasSecret && secretRevealed
              ? editingItem?.secretRevealedAt || Date.now()
              : undefined,
        },
        editingItem?.id
      );
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || "Erro ao salvar Handout.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 modal-backdrop-blur z-[95] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0.75rem))",
        }}
        className="bg-[#0a0a0e] border-t sm:border border-[#282834] w-full max-w-2xl max-h-[92dvh] flex flex-col shadow-[0_24px_70px_rgba(0,0,0,0.92)]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#0e0e14] border-b border-[#20202a] shrink-0">
          <h3 className="text-xs sm:text-sm font-mono font-bold uppercase tracking-widest text-white">
            {editingItem ? "Editar Handout" : "Novo Handout"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center bg-[#14141c] hover:bg-[#8f171c] border border-[#2a2a38] text-gray-400 hover:text-white transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-3.5 sm:p-5 space-y-4"
        >
          {errorMsg && (
            <div className="p-2.5 bg-red-950/60 border border-red-500/60 text-red-200 text-xs font-mono">
              {errorMsg}
            </div>
          )}

          {/* Row 1: Title & Type */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-gray-400 mb-1">
                Título *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Carta Encontrada no Altar"
                className="w-full h-10 px-3 bg-[#0c0c12] border border-[#262632] focus:border-[#8f171c] text-white text-xs sm:text-sm font-mono outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-gray-400 mb-1">
                Tipo
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as HandoutType)}
                className="w-full h-10 px-2.5 bg-[#0c0c12] border border-[#262632] focus:border-[#8f171c] text-white text-xs font-mono outline-none cursor-pointer"
              >
                {(Object.keys(HANDOUT_TYPE_META) as HandoutType[]).map((t) => (
                  <option key={t} value={t} className="bg-[#0c0c12] text-white">
                    {HANDOUT_TYPE_META[t].label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Folder & Optional Description */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[10px] font-mono uppercase tracking-wider text-gray-400 mb-1">
                Pasta
              </label>
              <select
                value={folderId || ""}
                onChange={(e) => setFolderId(e.target.value || null)}
                className="w-full h-10 px-2.5 bg-[#0c0c12] border border-[#262632] focus:border-[#8f171c] text-white text-xs font-mono outline-none cursor-pointer"
              >
                <option value="" className="bg-[#0c0c12] text-gray-300">
                  Sem pasta
                </option>
                {folders.map((f) => (
                  <option
                    key={f.id}
                    value={f.id}
                    className="bg-[#0c0c12] text-white"
                  >
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[10px] font-mono uppercase tracking-wider text-gray-400 mb-1">
                Descrição Curta (Opcional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Encontrado na gaveta do escritório"
                className="w-full h-10 px-3 bg-[#0c0c12] border border-[#262632] focus:border-[#8f171c] text-white text-xs font-mono outline-none"
              />
            </div>
          </div>

          {/* Front Content (Frente do Papel) */}
          <div className="p-3 bg-[#0e0e14] border border-[#20202a] space-y-3">
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-gray-300">
              Conteúdo Principal (Frente)
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                Imagem (URL ou Upload)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Cole a URL da imagem ou envie arquivo..."
                  className="flex-1 h-10 px-3 bg-[#09090d] border border-[#262632] focus:border-[#8f171c] text-white text-xs font-mono outline-none"
                />
                <input
                  ref={frontFileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleFileChange(e, "front")}
                />
                <button
                  type="button"
                  onClick={() => frontFileRef.current?.click()}
                  className="h-10 px-3 flex items-center gap-1.5 bg-[#161620] hover:bg-[#222230] border border-[#2e2e3d] text-xs font-mono text-gray-200 cursor-pointer shrink-0"
                  title="Enviar imagem do dispositivo"
                >
                  <Upload size={14} />
                  <span className="hidden sm:inline">Arquivo</span>
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl("")}
                    className="w-10 h-10 flex items-center justify-center bg-red-950/40 hover:bg-red-900/60 border border-red-800/50 text-red-300 cursor-pointer shrink-0"
                    title="Remover imagem"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
              {imageUrl && (
                <div className="mt-2 bg-[#07070a] border border-[#1d1d26] p-1.5 max-h-32 flex justify-center overflow-hidden">
                  <img
                    src={imageUrl}
                    alt="Preview frente"
                    className="max-h-28 object-contain"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                Texto / Transcrição
              </label>
              <textarea
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Digite o conteúdo do documento, carta, anotação ou pista..."
                className="w-full p-3 bg-[#09090d] border border-[#262632] focus:border-[#8f171c] text-white text-xs sm:text-sm font-mono outline-none resize-y"
              />
            </div>
          </div>

          {/* Optional Paper Backside (Virar Papel / Costas do Papel) */}
          <div className="p-3 bg-[#0e0e14] border border-[#20202a] space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <div className="flex items-center gap-2">
                <Repeat size={14} className="text-[#ff8085]" />
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white">
                  Habilitar Costas do Papel (Virar Handout)
                </span>
              </div>
              <input
                type="checkbox"
                checked={hasBackSide}
                onChange={(e) => setHasBackSide(e.target.checked)}
                className="w-4 h-4 accent-[#8f171c] cursor-pointer"
              />
            </label>

            {hasBackSide && (
              <div className="pt-2 border-t border-white/10 space-y-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                    Imagem do Verso (Opcional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={backImageUrl}
                      onChange={(e) => setBackImageUrl(e.target.value)}
                      placeholder="URL da imagem das costas do papel..."
                      className="flex-1 h-10 px-3 bg-[#09090d] border border-[#262632] focus:border-[#8f171c] text-white text-xs font-mono outline-none"
                    />
                    <input
                      ref={backFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, "back")}
                    />
                    <button
                      type="button"
                      onClick={() => backFileRef.current?.click()}
                      className="h-10 px-3 flex items-center gap-1.5 bg-[#161620] hover:bg-[#222230] border border-[#2e2e3d] text-xs font-mono text-gray-200 cursor-pointer shrink-0"
                    >
                      <Upload size={14} />
                      <span className="hidden sm:inline">Arquivo</span>
                    </button>
                    {backImageUrl && (
                      <button
                        type="button"
                        onClick={() => setBackImageUrl("")}
                        className="w-10 h-10 flex items-center justify-center bg-red-950/40 border border-red-800/50 text-red-300 cursor-pointer shrink-0"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                    Texto no Verso do Papel
                  </label>
                  <textarea
                    rows={3}
                    value={backText}
                    onChange={(e) => setBackText(e.target.value)}
                    placeholder="Ex: Anotações rabiscadas atrás da fotografia ou carta..."
                    className="w-full p-3 bg-[#09090d] border border-[#262632] focus:border-[#8f171c] text-white text-xs font-mono outline-none resize-y"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Optional Secret Content (Revelação de Segredos) */}
          <div className="p-3 bg-[#120c10] border border-[#3a2028] space-y-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
              <div className="flex items-center gap-2">
                {hasSecret ? (
                  <Lock size={14} className="text-amber-400" />
                ) : (
                  <Unlock size={14} className="text-gray-400" />
                )}
                <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white">
                  Adicionar Segredo Oculto (Revelável pelo Mestre)
                </span>
              </div>
              <input
                type="checkbox"
                checked={hasSecret}
                onChange={(e) => setHasSecret(e.target.checked)}
                className="w-4 h-4 accent-[#8f171c] cursor-pointer"
              />
            </label>

            {hasSecret && (
              <div className="pt-2 border-t border-white/10 space-y-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                    Mensagem / Conteúdo Secreto
                  </label>
                  <textarea
                    rows={3}
                    value={secretText}
                    onChange={(e) => setSecretText(e.target.value)}
                    placeholder="Texto oculto que os jogadores só verão quando você clicar em 'Revelar'..."
                    className="w-full p-3 bg-[#09080c] border border-[#3d242c] focus:border-[#8f171c] text-white text-xs font-mono outline-none resize-y"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                    Imagem Secreta (Opcional)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={secretImageUrl}
                      onChange={(e) => setSecretImageUrl(e.target.value)}
                      placeholder="URL de imagem secreta..."
                      className="flex-1 h-10 px-3 bg-[#09080c] border border-[#3d242c] focus:border-[#8f171c] text-white text-xs font-mono outline-none"
                    />
                    <input
                      ref={secretFileRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileChange(e, "secret")}
                    />
                    <button
                      type="button"
                      onClick={() => secretFileRef.current?.click()}
                      className="h-10 px-3 flex items-center gap-1.5 bg-[#161620] hover:bg-[#222230] border border-[#2e2e3d] text-xs font-mono text-gray-200 cursor-pointer shrink-0"
                    >
                      <Upload size={14} />
                      <span className="hidden sm:inline">Arquivo</span>
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-mono text-gray-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={secretRevealed}
                    onChange={(e) => setSecretRevealed(e.target.checked)}
                    className="w-4 h-4 accent-emerald-500 cursor-pointer"
                  />
                  <span>Segredo já revelado aos jogadores</span>
                </label>
              </div>
            )}
          </div>

          {/* Sharing / Visibility Settings */}
          <div className="p-3 bg-[#0e0e14] border border-[#20202a] space-y-3">
            <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-gray-300">
              Visibilidade e Compartilhamento
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setVisibility("private")}
                className={`min-h-[42px] px-2 py-2 flex items-center justify-center gap-1.5 border font-mono text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  visibility === "private"
                    ? "bg-[#1c1c28] border-white/60 text-white"
                    : "bg-[#0a0a0f] border-[#22222e] text-gray-400 hover:text-gray-200"
                }`}
              >
                <EyeOff size={13} />
                <span>Privado</span>
              </button>

              <button
                type="button"
                onClick={() => setVisibility("all")}
                className={`min-h-[42px] px-2 py-2 flex items-center justify-center gap-1.5 border font-mono text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  visibility === "all"
                    ? "bg-[#8f171c] border-[#ff8085] text-white"
                    : "bg-[#0a0a0f] border-[#22222e] text-gray-400 hover:text-gray-200"
                }`}
              >
                <Users size={13} />
                <span>Todos</span>
              </button>

              <button
                type="button"
                onClick={() => setVisibility("individual")}
                className={`min-h-[42px] px-2 py-2 flex items-center justify-center gap-1.5 border font-mono text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  visibility === "individual"
                    ? "bg-amber-900/70 border-amber-400 text-amber-100"
                    : "bg-[#0a0a0f] border-[#22222e] text-gray-400 hover:text-gray-200"
                }`}
              >
                <UserCheck size={13} />
                <span>Individual</span>
              </button>
            </div>

            {visibility === "individual" && (
              <div className="pt-2 border-t border-white/10 space-y-2">
                <span className="block text-[10px] font-mono uppercase text-gray-400">
                  Selecione os jogadores com acesso:
                </span>
                {players.length === 0 ? (
                  <div className="p-2.5 bg-[#09090d] border border-[#22222c] text-[11px] font-mono text-gray-400">
                    Nenhum jogador conectado encontrado no momento.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto">
                    {players.map((p) => {
                      const selected = sharedWith.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => togglePlayerShare(p.id)}
                          className={`min-h-[38px] px-3 py-1.5 flex items-center justify-between border text-left font-mono text-xs transition-colors cursor-pointer ${
                            selected
                              ? "bg-[#8f171c]/30 border-[#b52a30] text-white"
                              : "bg-[#09090d] border-[#22222e] text-gray-400 hover:text-gray-200"
                          }`}
                        >
                          <span className="truncate">
                            {p.name || `Agente (${p.id.slice(0, 6)})`}
                          </span>
                          {selected && (
                            <Check size={13} className="text-[#ff8085] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Submit Footer */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#20202a]">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 bg-[#14141c] hover:bg-[#1e1e2a] border border-[#2c2c3a] text-gray-300 font-mono text-xs font-bold uppercase tracking-wider cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] px-5 bg-[#8f171c] hover:bg-[#a81c22] border border-[#ff8085]/50 text-white font-mono text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {saving ? "Salvando..." : editingItem ? "Salvar" : "Criar Handout"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
