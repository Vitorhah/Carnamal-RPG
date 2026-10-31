import React, { useState, useEffect } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Repeat,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  FileText,
  Image as ImageIcon,
  StickyNote,
  Search,
  Folder,
  Share2,
  Edit2,
} from "lucide-react";
import {
  HandoutItem,
  HandoutType,
  HANDOUT_TYPE_META,
} from "../types/handouts";

interface HandoutViewerModalProps {
  handout: HandoutItem | null;
  folderName?: string;
  isMestre: boolean;
  onClose: () => void;
  onToggleRevealSecret?: (handout: HandoutItem) => void;
  onEditHandout?: (handout: HandoutItem) => void;
}

export const getHandoutTypeIcon = (type: HandoutType, size = 15) => {
  switch (type) {
    case "documento":
      return <FileText size={size} />;
    case "imagem":
      return <ImageIcon size={size} />;
    case "texto":
      return <StickyNote size={size} />;
    case "pista":
      return <Search size={size} />;
    default:
      return <Folder size={size} />;
  }
};

export const HandoutViewerModal: React.FC<HandoutViewerModalProps> = ({
  handout,
  folderName,
  isMestre,
  onClose,
  onToggleRevealSecret,
  onEditHandout,
}) => {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setIsFlipped(false);
    setZoom(1);
  }, [handout?.id]);

  useEffect(() => {
    if (!handout) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isFullscreen) setIsFullscreen(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handout, isFullscreen, onClose]);

  if (!handout) return null;

  const canFlip =
    Boolean(handout.hasBackSide) &&
    Boolean(handout.backText?.trim() || handout.backImageUrl?.trim());

  const activeImage = isFlipped
    ? handout.backImageUrl?.trim()
    : handout.imageUrl?.trim();
  const activeText = isFlipped
    ? handout.backText?.trim()
    : handout.content?.trim();

  const hasSecretContent = Boolean(
    handout.secretText?.trim() || handout.secretImageUrl?.trim()
  );
  const canSeeSecret =
    hasSecretContent && (isMestre || Boolean(handout.secretRevealed));

  const handleZoomIn = () => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
  const handleZoomOut = () =>
    setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
  const handleZoomReset = () => setZoom(1);

  return (
    <div
      className="fixed inset-0 modal-backdrop-blur z-[90] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          paddingBottom: isFullscreen
            ? "env(safe-area-inset-bottom, 0px)"
            : "max(0.5rem, env(safe-area-inset-bottom, 0.5rem))",
        }}
        className={`bg-[#0a0a0e] border-t sm:border border-[#262632] shadow-[0_24px_70px_rgba(0,0,0,0.92)] flex flex-col transition-all duration-200 ${
          isFullscreen
            ? "w-screen h-[100dvh] max-w-none max-h-none border-0"
            : "w-full max-w-4xl h-[92dvh] sm:h-auto sm:max-h-[88dvh]"
        }`}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2.5 bg-[#0e0e14] border-b border-[#20202a] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 flex items-center justify-center bg-[#180b0e] border border-[#8f171c]/60 text-[#ff8085] shrink-0">
              {getHandoutTypeIcon(handout.type, 15)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xs sm:text-sm font-mono font-bold uppercase tracking-wider text-white truncate">
                  {handout.title}
                </h2>
                <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 bg-[#16161f] border border-[#2c2c3a] text-[#9b9aa8] shrink-0">
                  {HANDOUT_TYPE_META[handout.type]?.shortLabel || "Arquivo"}
                </span>
                {folderName && (
                  <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 bg-[#121218] border border-[#24242e] text-[#7a7988] shrink-0">
                    {folderName}
                  </span>
                )}
                {isFlipped && (
                  <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 bg-[#8f171c]/25 border border-[#b52a30]/60 text-[#ff9ea2] shrink-0">
                    Verso
                  </span>
                )}
              </div>
              {handout.description && (
                <p className="text-[11px] font-mono text-[#8e8d9a] truncate mt-0.5">
                  {handout.description}
                </p>
              )}
            </div>
          </div>

          {/* Header Actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {canFlip && (
              <button
                type="button"
                onClick={() => {
                  setIsFlipped((f) => !f);
                  setZoom(1);
                }}
                className={`min-h-[38px] px-2.5 sm:px-3 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider border transition-colors cursor-pointer touch-manipulation ${
                  isFlipped
                    ? "bg-[#8f171c] border-[#ff8085] text-white"
                    : "bg-[#15151e] hover:bg-[#1e1e2a] border-[#2e2e3d] text-[#e2e1ec]"
                }`}
                title="Virar para ver o outro lado do papel"
              >
                <Repeat size={14} />
                <span className="hidden xs:inline">
                  {isFlipped ? "Ver Frente" : "Virar Papel"}
                </span>
              </button>
            )}

            {isMestre && onEditHandout && (
              <button
                type="button"
                onClick={() => onEditHandout(handout)}
                className="w-9 h-9 flex items-center justify-center bg-[#14141c] hover:bg-[#1f1f2b] border border-[#2a2a38] text-[#b5b4c2] hover:text-white transition-colors cursor-pointer touch-manipulation"
                title="Editar Handout"
              >
                <Edit2 size={15} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="w-9 h-9 flex items-center justify-center bg-[#14141c] hover:bg-[#1f1f2b] border border-[#2a2a38] text-[#b5b4c2] hover:text-white transition-colors cursor-pointer touch-manipulation"
              title={isFullscreen ? "Sair da Tela Cheia" : "Tela Cheia"}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center bg-[#14141c] hover:bg-[#8f171c] border border-[#2a2a38] hover:border-[#b52a30] text-[#b5b4c2] hover:text-white transition-colors cursor-pointer touch-manipulation"
              aria-label="Fechar visualizador"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Sub-bar for Image Zoom / Flip Status when applicable */}
        {(activeImage || canFlip) && (
          <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-1.5 bg-[#0c0c11] border-b border-[#1b1b24] text-[11px] font-mono shrink-0">
            <div className="flex items-center gap-2 text-[#8e8d9a]">
              <span>
                Lado:{" "}
                <strong className="text-white uppercase">
                  {isFlipped ? "Verso (Costas do Papel)" : "Frente"}
                </strong>
              </span>
            </div>

            {activeImage && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  className="w-8 h-7 flex items-center justify-center bg-[#14141c] hover:bg-[#20202c] border border-[#292936] text-gray-300 hover:text-white cursor-pointer touch-manipulation"
                  title="Diminuir Zoom"
                >
                  <ZoomOut size={13} />
                </button>
                <span className="px-2 text-[10px] text-gray-300 min-w-[44px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  className="w-8 h-7 flex items-center justify-center bg-[#14141c] hover:bg-[#20202c] border border-[#292936] text-gray-300 hover:text-white cursor-pointer touch-manipulation"
                  title="Aumentar Zoom"
                >
                  <ZoomIn size={13} />
                </button>
                {zoom !== 1 && (
                  <button
                    type="button"
                    onClick={handleZoomReset}
                    className="w-8 h-7 flex items-center justify-center bg-[#14141c] hover:bg-[#20202c] border border-[#292936] text-gray-300 hover:text-white cursor-pointer touch-manipulation"
                    title="Resetar Zoom"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Main Viewer Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
          {/* Paper / Content Surface */}
          <div
            className={`relative border transition-all duration-300 ${
              isFlipped
                ? "bg-[#111015] border-[#3d2930] shadow-[inset_0_0_30px_rgba(0,0,0,0.85)]"
                : "bg-[#0e0e14] border-[#22222e] shadow-[inset_0_0_24px_rgba(0,0,0,0.75)]"
            } p-3.5 sm:p-6`}
          >
            {/* Corner tag when viewing back of paper */}
            {canFlip && (
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5">
                <span className="text-[10px] font-mono uppercase tracking-widest text-[#7c7b89]">
                  {isFlipped ? "Verso do Documento" : "Frente do Documento"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsFlipped((f) => !f);
                    setZoom(1);
                  }}
                  className="text-[10px] font-mono uppercase tracking-wider text-[#ff8085] hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <Repeat size={11} />
                  {isFlipped ? "Voltar para Frente" : "Virar para o Verso"}
                </button>
              </div>
            )}

            {/* Image Display */}
            {activeImage && (
              <div className="w-full overflow-auto bg-[#07070a] border border-[#1c1c26] p-2 mb-4 flex items-center justify-center min-h-[180px] max-h-[62dvh]">
                <img
                  src={activeImage}
                  alt={handout.title}
                  style={{
                    transform: `scale(${zoom})`,
                    transformOrigin: "center center",
                  }}
                  className="max-w-full max-h-[58dvh] object-contain transition-transform duration-150 select-none"
                />
              </div>
            )}

            {/* Text Content */}
            {activeText ? (
              <div
                className={`whitespace-pre-wrap break-words leading-relaxed text-sm sm:text-[15px] ${
                  handout.type === "documento" || handout.type === "pista"
                    ? "font-mono text-[#e4e3ec] bg-[#0b0b10] border-l-2 border-[#8f171c] p-3.5 sm:p-4"
                    : "text-[#dcdbe6]"
                }`}
              >
                {activeText}
              </div>
            ) : (
              !activeImage && (
                <div className="py-12 text-center text-xs font-mono text-[#686776]">
                  {isFlipped
                    ? "O verso deste papel está em branco."
                    : "Sem conteúdo registrado nesta face."}
                </div>
              )
            )}
          </div>

          {/* Secret Content Section (Master always sees it; Players only see when secretRevealed is true) */}
          {canSeeSecret && (
            <div
              className={`border p-3.5 sm:p-4 transition-colors ${
                handout.secretRevealed
                  ? "bg-[#190a0e]/90 border-[#b52a30]"
                  : "bg-[#121118]/90 border-dashed border-[#6b4c35]"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  {handout.secretRevealed ? (
                    <Unlock size={14} className="text-[#ff8085]" />
                  ) : (
                    <Lock size={14} className="text-amber-400" />
                  )}
                  <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-white">
                    Segredo / Conteúdo Oculto
                  </span>
                  {isMestre && (
                    <span
                      className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.5 border ${
                        handout.secretRevealed
                          ? "bg-emerald-950/70 border-emerald-500/60 text-emerald-300"
                          : "bg-amber-950/70 border-amber-500/60 text-amber-300"
                      }`}
                    >
                      {handout.secretRevealed
                        ? "Revelado aos Jogadores"
                        : "Oculto (Só Mestre Vê)"}
                    </span>
                  )}
                </div>

                {isMestre && onToggleRevealSecret && (
                  <button
                    type="button"
                    onClick={() => onToggleRevealSecret(handout)}
                    className={`min-h-[34px] px-3 flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider border transition-colors cursor-pointer touch-manipulation ${
                      handout.secretRevealed
                        ? "bg-[#1a1a24] hover:bg-[#252534] border-[#38384a] text-gray-200"
                        : "bg-[#8f171c] hover:bg-[#a81c22] border-[#ff8085]/60 text-white shadow-[0_0_12px_rgba(143,23,28,0.4)]"
                    }`}
                  >
                    {handout.secretRevealed ? (
                      <>
                        <EyeOff size={13} />
                        <span>Ocultar Segredo</span>
                      </>
                    ) : (
                      <>
                        <Eye size={13} />
                        <span>Revelar para Jogadores</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {handout.secretImageUrl?.trim() && (
                <div className="w-full overflow-auto bg-[#07070a] border border-[#2a161b] p-2 mb-3 flex items-center justify-center">
                  <img
                    src={handout.secretImageUrl}
                    alt="Segredo"
                    className="max-w-full max-h-[45dvh] object-contain"
                  />
                </div>
              )}

              {handout.secretText?.trim() && (
                <div className="whitespace-pre-wrap break-words font-mono text-xs sm:text-sm text-[#ffd6d8] leading-relaxed bg-black/40 p-3 border border-[#8f171c]/40">
                  {handout.secretText}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mobile-friendly Bottom Bar when Paper can be Flipped */}
        {canFlip && (
          <div className="px-3 sm:px-4 py-2.5 bg-[#0e0e14] border-t border-[#20202a] flex items-center justify-between gap-2 shrink-0">
            <span className="text-[11px] font-mono text-[#8e8d9a] truncate">
              Este material possui frente e verso.
            </span>
            <button
              type="button"
              onClick={() => {
                setIsFlipped((f) => !f);
                setZoom(1);
              }}
              className="min-h-[40px] px-3.5 flex items-center gap-2 bg-[#1a0b0e] hover:bg-[#8f171c] border border-[#8f171c] text-white font-mono text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer touch-manipulation shrink-0"
            >
              <Repeat size={14} />
              <span>{isFlipped ? "Ver Frente do Papel" : "Virar Papel (Ver Costas)"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
