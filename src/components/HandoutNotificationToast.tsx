import React, { useEffect, useState } from "react";
import { FolderOpen, Unlock, X } from "lucide-react";
import { HandoutBroadcastEvent, HANDOUT_TYPE_META } from "../types/handouts";

interface HandoutNotificationToastProps {
  event: HandoutBroadcastEvent | null;
  onDismiss: () => void;
  onOpenHandout: (handoutId: string) => void;
}

export const HandoutNotificationToast: React.FC<
  HandoutNotificationToastProps
> = ({ event, onDismiss, onOpenHandout }) => {
  const [visible, setVisible] = useState(false);
  const [activeEvent, setActiveEvent] =
    useState<HandoutBroadcastEvent | null>(event);

  useEffect(() => {
    if (event) {
      setActiveEvent(event);
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 6000);
      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [event?.eventId, event]);

  if (!activeEvent) return null;

  const isSecretReveal = activeEvent.action === "secret_revealed";

  return (
    <div
      style={{
        bottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))",
      }}
      className={`fixed left-3 right-3 sm:left-auto sm:right-5 z-[85] sm:w-80 transition-all duration-300 ${
        visible
          ? "opacity-100 translate-y-0 pointer-events-auto"
          : "opacity-0 translate-y-3 pointer-events-none"
      }`}
    >
      <div className="bg-[#0c0c11]/95 backdrop-blur-md border border-[#8f171c] shadow-[0_12px_36px_rgba(0,0,0,0.85)] p-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 flex items-center justify-center bg-[#1c0a0e] border border-[#b52a30] text-[#ff8085] shrink-0">
            {isSecretReveal ? <Unlock size={15} /> : <FolderOpen size={15} />}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#ff8085]">
              {isSecretReveal
                ? "Segredo Revelado"
                : "Novo Handout Compartilhado"}
            </div>
            <div className="text-xs font-mono font-bold text-white truncate">
              {activeEvent.title}
            </div>
            <div className="text-[10px] font-mono text-[#8e8d9a]">
              {HANDOUT_TYPE_META[activeEvent.type]?.shortLabel || "Material"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onOpenHandout(activeEvent.handoutId);
              setVisible(false);
              onDismiss();
            }}
            className="min-h-[34px] px-2.5 bg-[#8f171c] hover:bg-[#a81c22] border border-[#ff8085]/50 text-white font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer touch-manipulation"
          >
            Abrir
          </button>
          <button
            type="button"
            onClick={() => {
              setVisible(false);
              onDismiss();
            }}
            className="w-8 h-8 flex items-center justify-center bg-[#14141c] hover:bg-[#222230] border border-[#2a2a38] text-gray-400 hover:text-white cursor-pointer touch-manipulation"
            aria-label="Fechar notificação"
          >
            <X size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};
