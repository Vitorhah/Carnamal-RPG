import React, { useState, useRef, useEffect } from "react";
import { Send } from "lucide-react";

interface MessageInputProps {
  onSendMessage: (text: string) => void;
  disabled?: boolean;
}

const MAX_MESSAGE_LENGTH = 2000;

export function MessageInput({ onSendMessage, disabled = false }: MessageInputProps) {
  const [text, setText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize do textarea até um limite
  const adjustHeight = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const nextHeight = Math.min(textarea.scrollHeight, 140);
    textarea.style.height = `${Math.max(nextHeight, 42)}px`;
  };

  useEffect(() => {
    adjustHeight();
  }, [text]);

  const handleSubmit = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      alert(`A mensagem excede o limite de ${MAX_MESSAGE_LENGTH} caracteres.`);
      return;
    }

    onSendMessage(trimmed);
    setText("");

    // Reseta a altura do textarea
    if (textareaRef.current) {
      textareaRef.current.style.height = "42px";
      textareaRef.current.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const isTooLong = text.length > MAX_MESSAGE_LENGTH;
  const canSend = text.trim().length > 0 && !isTooLong && !disabled;

  return (
    <div
      className="w-full bg-[var(--surface-card)] border-t-2 border-[var(--preto-tinta)] p-3 sm:p-4 shrink-0 z-20 rounded-none"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0.75rem))" }}
    >
      <div className="max-w-5xl mx-auto flex items-end gap-2 sm:gap-3">
        {/* Campo de Texto Multilinha Expansível */}
        <div className="relative flex-1 bg-[var(--surface-input)] border-2 border-[var(--preto-tinta)] shadow-[3px_3px_0px_var(--preto-tinta)] focus-within:border-[var(--vermelho-circo)] transition-all duration-150">
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled}
            placeholder="Digite uma mensagem..."
            maxLength={MAX_MESSAGE_LENGTH + 50}
            className="w-full bg-transparent text-[var(--text-primary)] text-base sm:text-sm font-mono font-bold placeholder:text-[var(--text-muted)] px-3.5 py-2.5 outline-none resize-none overflow-y-auto custom-scrollbar leading-relaxed rounded-none"
            style={{ minHeight: "44px", maxHeight: "140px" }}
          />

          {text.length > MAX_MESSAGE_LENGTH * 0.85 && (
            <div
              className={`absolute right-2 bottom-1.5 text-[10px] font-mono select-none ${
                isTooLong ? "text-[var(--vermelho-circo)] font-bold" : "text-[var(--text-secondary)]"
              }`}
            >
              {text.length}/{MAX_MESSAGE_LENGTH}
            </div>
          )}
        </div>

        {/* Botão de Enviar */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSend}
          className="carnamal-ticket-btn !min-h-[44px] disabled:opacity-50"
          title={canSend ? "Enviar mensagem (Enter)" : "Digite algo para enviar"}
          aria-label="Enviar Mensagem"
        >
          <Send size={15} />
          <span className="hidden sm:inline-block">Enviar</span>
        </button>
      </div>

      <div className="max-w-5xl mx-auto flex items-center justify-between mt-1.5 px-1 text-[10px] font-mono font-bold text-[var(--text-secondary)] select-none">
        <span className="hidden sm:inline">
          Pressione <kbd className="text-[var(--text-primary)] bg-[var(--surface-input)] px-1 py-0.5 border border-[var(--preto-tinta)]">Enter</kbd> para enviar, <kbd className="text-[var(--text-primary)] bg-[var(--surface-input)] px-1 py-0.5 border border-[var(--preto-tinta)]">Shift + Enter</kbd> para nova linha
        </span>
      </div>
    </div>
  );
}
