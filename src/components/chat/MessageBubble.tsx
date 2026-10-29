import React from "react";
import { ChatMessage } from "./types";

export interface MessageBubbleProps {
  key?: React.Key;
  message: ChatMessage;
  isSelf: boolean;
  showTime?: boolean;
}

export function MessageBubble({ message, isSelf, showTime = true }: MessageBubbleProps) {
  const formattedTime = new Date(message.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={`flex flex-col group ${
        isSelf ? "items-end" : "items-start"
      } w-full`}
    >
      <div
        className={`relative px-3.5 py-2.5 max-w-[85%] sm:max-w-[75%] md:max-w-[70%] font-mono text-xs sm:text-[13px] font-bold leading-relaxed select-text transition-colors duration-150 border-2 border-[var(--preto-tinta)] shadow-[3px_3px_0px_var(--preto-tinta)] ${
          isSelf
            ? "bg-[var(--vermelho-circo)] text-[var(--creme-papel)]"
            : "bg-[var(--surface-card)] text-[var(--text-primary)]"
        }`}
      >
        <p className="whitespace-pre-wrap break-words">{message.text}</p>

        {showTime && (
          <div
            className={`flex items-center gap-1 mt-1 text-[10px] font-mono tracking-wider ${
              isSelf ? "justify-end text-[var(--ouro-estrela)]" : "justify-start text-[var(--text-secondary)]"
            }`}
          >
            <span>★ {formattedTime}</span>
          </div>
        )}
      </div>
    </div>
  );
}
