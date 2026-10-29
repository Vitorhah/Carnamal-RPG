import React, { useState, useEffect } from "react";
import { Lock, Eye, EyeOff, AlertCircle, X } from "lucide-react";

export interface PasswordAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  expectedPassword?: string;
}

export function PasswordAuthModal({
  isOpen,
  onClose,
  onSuccess,
  expectedPassword,
}: PasswordAuthModalProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setPassword("");
      setHasError(false);
      setShowPassword(false);
      setIsSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!password.trim()) {
      setHasError(true);
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      const correct = expectedPassword || import.meta.env.VITE_MESTRE_PASSWORD || "mestre";
      if (password === correct) {
        setHasError(false);
        onSuccess();
      } else {
        setHasError(true);
        setIsSubmitting(false);
      }
    }, 150);
  };

  return (
    <div
      className="fixed inset-0 z-[350] modal-backdrop-blur flex items-end sm:items-center justify-center p-0 sm:p-4 font-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-sm carnamal-modal-parchment relative overflow-hidden animate-sheet-up"
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="carnamal-harlequin-strip" />

        {/* Botão Fechar */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 min-w-[40px] min-h-[40px] flex items-center justify-center bg-[var(--creme-papel)] border-2 border-[var(--preto-tinta)] text-[var(--preto-tinta)] hover:bg-[var(--vermelho-circo)] hover:text-[var(--creme-papel)] transition-all cursor-pointer touch-manipulation"
          aria-label="Fechar"
        >
          <X size={18} />
        </button>

        <div className="p-6">
          <div className="flex items-center gap-3.5 mb-2 pr-10">
            <div className="w-11 h-11 bg-[var(--vermelho-circo)] border-2 border-[var(--preto-tinta)] shadow-[3px_3px_0px_var(--preto-tinta)] flex items-center justify-center text-[var(--creme-papel)] shrink-0">
              <Lock size={18} />
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="carnamal-heading text-base"
              >
                Acesso do Mestre
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-mono">
                Digite a senha para acessar o painel.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="mestre-password-input"
                className="block text-xs font-mono font-bold uppercase tracking-wider text-[var(--text-primary)] mb-1.5"
              >
                Senha
              </label>

              <div className="relative">
                <input
                  id="mestre-password-input"
                  type={showPassword ? "text" : "password"}
                  name="mestre_password"
                  autoComplete="off"
                  spellCheck={false}
                  autoFocus
                  placeholder="Digite sua senha"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (hasError) setHasError(false);
                  }}
                  className="input-dark !pr-12"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-0 top-0 bottom-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--vermelho-circo)] transition-colors touch-manipulation cursor-pointer"
                  aria-label={showPassword ? "Ocultar senha" : "Ver senha"}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>

              {hasError && (
                <div className="mt-2.5 p-3 bg-[var(--vermelho-circo)] border-2 border-[var(--preto-tinta)] flex items-center gap-2 text-[var(--creme-papel)] text-xs font-mono font-bold shadow-[2px_2px_0px_var(--preto-tinta)]">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>Senha incorreta. Tente novamente.</span>
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end gap-2.5 font-mono">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-none carnamal-ticket-btn carnamal-ticket-btn-teal text-xs"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 sm:flex-none carnamal-ticket-btn text-xs disabled:opacity-50"
              >
                {isSubmitting ? "Verificando..." : "Entrar"}
              </button>
            </div>
          </form>
        </div>
        <div className="carnamal-harlequin-strip-bottom" />
      </div>
    </div>
  );
}
