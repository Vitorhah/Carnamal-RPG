import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Menu,
  X,
  Edit2,
  Trash2,
  Minus,
  Plus,
  Dices,
  Maximize,
  FileText,
  Music,
  RotateCcw,
  Ghost,
  Copy,
  Cloud,
  CloudOff,
  Zap,
  Users,
  User,
  Radio,
} from "lucide-react";
import { supabase, supabaseUrl, supabaseAnonKey } from "./lib/supabase";
import { MusicSync, PlaybackState } from "./services/musicSync";
import { PasswordAuthModal } from "./components/PasswordAuthModal";
import { MasterHeaderBar } from "./components/MasterHeaderBar";
import { MasterOstPanel } from "./components/MasterOstPanel";
import { MasterPlayersView } from "./components/MasterPlayersView";
import { MasterExtrasView } from "./components/MasterExtrasView";
import { MasterGameModeModal } from "./components/MasterGameModeModal";
import { ModeTransitionEffect } from "./components/ModeTransitionEffect";
import { CadernoDeCampoView } from "./components/CadernoDeCampoView";
import {
  GameMode,
  GameModeConfig,
  StatusEffectItem,
  STATUS_COLOR_PALETTE,
  normalizeStatusEffects,
  PericiaItem,
  DEFAULT_PERICIAS,
  VALID_PERICIA_DICE,
  normalizePericias,
} from "./types";
import demologiaLogoUrl from "./assets/demologia_logo.png";

const TypewriterText = ({ text, className, style, speed = 50 }: { text: string, className?: string, style?: any, speed?: number }) => {
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    setDisplayedText("");
    if (!text) return;
    
    let i = 0;
    const interval = setInterval(() => {
      setDisplayedText(text.substring(0, i + 1));
      i++;
      if (i >= text.length) clearInterval(interval);
    }, speed);
    
    return () => clearInterval(interval);
  }, [text, speed]);

  return <span className={className} style={{...style, display: 'inline-block'}}>{displayedText}</span>;
}

const isVideoBackground = (url: string | null | undefined): boolean => {
  if (!url) return false;
  return (
    url.startsWith("data:video/") ||
    url.endsWith(".mp4") ||
    url.toLowerCase().includes(".mp4") ||
    url.toLowerCase().includes(".webm")
  );
};

export const DICE_OPTIONS = ["1d4", "1d6", "1d8", "1d10", "1d12", "1d20"] as const;
export type DiceOption = (typeof DICE_OPTIONS)[number];

export const sanitizeVariables = (vars: Record<string, any> = {}): Record<string, any> => {
  const sanitized: Record<string, any> = {};

  // Status padrões obrigatórios na ordem correta: VIT, SAN, FS, MT
  sanitized["VIT"] = typeof vars["VIT"] === "number" ? vars["VIT"] : Number(vars["VIT"] ?? 1) || 1;
  sanitized["SAN"] = typeof vars["SAN"] === "number" ? vars["SAN"] : Number(vars["SAN"] ?? 1) || 1;

  const validDice = ["1d4", "1d6", "1d8", "1d10", "1d12", "1d20"];
  const rawFs = String(vars["FS"] ?? "1d4").toLowerCase();
  sanitized["FS"] = validDice.includes(rawFs) ? rawFs : "1d4";

  const rawMt = String(vars["MT"] ?? "1d4").toLowerCase();
  sanitized["MT"] = validDice.includes(rawMt) ? rawMt : "1d4";

  // Exclui explicitamente os antigos atributos AGL, OCU, INT, FOR
  const banned = ["AGL", "OCU", "INT", "FOR"];
  Object.entries(vars).forEach(([k, v]) => {
    const upper = k.trim().toUpperCase();
    if (!banned.includes(upper) && !["VIT", "SAN", "FS", "MT"].includes(upper)) {
      sanitized[upper] = v;
    }
  });

  return sanitized;
};

export const calculateMaxStats = (variables: Record<string, any> = {}) => {
  const findVal = (name: string): number => {
    const entry = Object.entries(variables).find(
      ([k]) => k.trim().toUpperCase() === name.toUpperCase()
    );
    if (entry !== undefined) {
      const parsed = Number(entry[1]);
      return isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  };

  const vit = findVal("VIT") || 1;
  const san = findVal("SAN") || 1;

  const hpMax = Math.max(1, 20 + vit * 6);
  const peMax = Math.max(0, 5 + san * 2);
  const smMax = Math.max(1, 30 + san * 4);

  return { hpMax, peMax, smMax, vit, san };
};

const defaultInitialVariables: Record<string, any> = {
  VIT: 1,
  SAN: 1,
  FS: "1d4",
  MT: "1d4",
};
const defaultInitialMax = calculateMaxStats(defaultInitialVariables);

const defaultState = {
  name: "Ocultista",
  hp: { current: defaultInitialMax.hpMax, max: defaultInitialMax.hpMax },
  pe: { current: defaultInitialMax.peMax, max: defaultInitialMax.peMax },
  sm: { current: defaultInitialMax.smMax, max: defaultInitialMax.smMax },
  autoMaxStats: true,
  variables: defaultInitialVariables,
  skills: [
    {
      id: 1,
      name: "JANE!",
      cost: 4,
      desc: "Aumenta em +1 o dado de FS dos aliados",
      test: "1d20",
      damage: "",
      testVar: "",
      damageVar: "",
    },
    {
      id: 2,
      name: "SMEELS",
      cost: 1,
      desc: "Ataque básico",
      test: "1d20",
      damage: "1d8",
      testVar: "",
      damageVar: "",
    },
  ],
  tributo: {
    name: "Sinfonia de Robert",
    desc: "Tributo capaz de tornar sinfonias e músicas em ataques e sensações.",
    passivo: "",
    ativo: "",
  },
  pericias: DEFAULT_PERICIAS,
  inventory: ["", "", "", "", "", ""],
  statusEffects: [] as StatusEffectItem[],
  history: [] as string[],
};

import { StatMathInput } from "./components/StatMathInput";
const MestreStatInput = StatMathInput;

import { TabletopGrid } from "./components/TabletopGrid";
import { QuickDiceSection } from "./components/QuickDiceSection";
import { RollingTerminal } from "./components/RollingTerminal";
import { FormulaShortcutsSection } from "./components/FormulaShortcutsSection";
import { DossierVariablesSection } from "./components/DossierVariablesSection";
import { DossierInventorySection } from "./components/DossierInventorySection";
import { NavigationSidebar } from "./components/NavigationSidebar";
import { ChatContainer, clearMessages } from "./components/chat";
import { HandoutsView } from "./components/HandoutsView";
import { HandoutViewerModal } from "./components/HandoutViewerModal";
import { HandoutNotificationToast } from "./components/HandoutNotificationToast";
import { useHandoutsSync } from "./services/useHandoutsSync";

export interface RollResultData {
  formula: string;
  result: number;
  details: string;
  critical?: "crit" | "fumble" | "normal";
  id?: number;
}

const RollNotificationToast = ({
  roll,
  onDismiss,
}: {
  roll: RollResultData | null;
  onDismiss: () => void;
}) => {
  const [visible, setVisible] = useState(false);
  const [activeRoll, setActiveRoll] = useState<RollResultData | null>(roll);

  useEffect(() => {
    if (roll) {
      setActiveRoll(roll);
      setVisible(true);
      const timer = setTimeout(() => {
        setVisible(false);
      }, 3800);

      return () => clearTimeout(timer);
    } else {
      setVisible(false);
    }
  }, [roll?.id, roll]);

  if (!activeRoll) return null;

  const isCrit = activeRoll.critical === "crit";
  const isFumble = activeRoll.critical === "fumble";

  return (
    <div
      className={`fixed top-4 sm:top-6 left-1/2 -translate-x-1/2 z-[9999] pointer-events-auto transition-all duration-300 ease-out ${
        visible
          ? "opacity-100 translate-y-0 scale-100"
          : "opacity-0 -translate-y-6 scale-95 pointer-events-none"
      }`}
      style={{ maxWidth: "calc(100vw - 24px)", width: "370px" }}
      role="alert"
      aria-live="assertive"
    >
      <div
        onClick={() => {
          setVisible(false);
          setTimeout(onDismiss, 250);
        }}
        className={`relative overflow-hidden cursor-pointer select-none rounded-none p-3.5 sm:p-4 bg-[#0a0a0f]/95 backdrop-blur-md border shadow-[0_16px_50px_rgba(0,0,0,0.92)] transition-transform active:scale-98 ${
          isCrit
            ? "border-amber-500/80 shadow-[0_0_30px_rgba(245,158,11,0.45)]"
            : isFumble
              ? "border-purple-600/80 shadow-[0_0_30px_rgba(147,51,234,0.4)]"
              : "border-[#8f171c] shadow-[0_0_30px_rgba(143,23,28,0.5)]"
        }`}
      >
        {/* Barra superior de status */}
        <div
          className={`h-[2px] w-full absolute top-0 left-0 ${
            isCrit
              ? "bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500"
              : isFumble
                ? "bg-gradient-to-r from-purple-700 via-purple-400 to-purple-700"
                : "bg-gradient-to-r from-[#8f171c] via-[#ef4444] to-[#8f171c]"
          }`}
        />

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-none border flex items-center justify-center shrink-0 ${
                isCrit
                  ? "bg-amber-950/60 border-amber-500/60 text-amber-300"
                  : isFumble
                    ? "bg-purple-950/60 border-purple-500/60 text-purple-300"
                    : "bg-[#1f0b0e] border-[#8f171c] text-[#ff8085]"
              }`}
            >
              <Dices size={19} className="animate-spin-once" />
            </div>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#9e9ea8]">
                  Resultado
                </span>
                {isCrit && (
                  <span className="text-amber-400 font-extrabold px-1 bg-amber-950/60 border border-amber-600/40 text-[9px] uppercase">
                    Crítico!
                  </span>
                )}
                {isFumble && (
                  <span className="text-purple-400 font-extrabold px-1 bg-purple-950/60 border border-purple-600/40 text-[9px] uppercase">
                    Desastre!
                  </span>
                )}
              </div>
              <span className="text-xs font-bold text-white uppercase tracking-wide truncate">
                {activeRoll.formula}
              </span>
            </div>
          </div>

          {/* Resultado em destaque */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-3xl font-extrabold font-mono leading-none tracking-tight ${
                isCrit
                  ? "text-amber-300 drop-shadow-[0_0_10px_rgba(245,158,11,0.7)]"
                  : isFumble
                    ? "text-purple-300 drop-shadow-[0_0_10px_rgba(147,51,234,0.7)]"
                    : "text-white drop-shadow-[0_0_10px_rgba(239,68,68,0.8)]"
              }`}
            >
              {activeRoll.result}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setVisible(false);
                setTimeout(onDismiss, 200);
              }}
              className="text-[#6c6b78] hover:text-white p-1 ml-1 cursor-pointer transition-colors"
              title="Fechar notificação"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Detalhes dos dados jogados */}
        {activeRoll.details && activeRoll.details !== "Valor fixo" && (
          <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-[#a2a2b0]">
            <span className="truncate max-w-[260px]">{activeRoll.details}</span>
            <span className="text-[9px] text-[#6e6d7a] uppercase shrink-0">toque para fechar</span>
          </div>
        )}

        {/* Barra de progresso do timer animada */}
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/10 overflow-hidden">
          <div
            key={activeRoll.id || activeRoll.result}
            className={`h-full animate-toast-shrink ${
              isCrit
                ? "bg-amber-400"
                : isFumble
                  ? "bg-purple-400"
                  : "bg-[#ef4444]"
            }`}
          />
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [mainState, setMainState] = useState(() => {
    try {
      const item = localStorage.getItem("rpgSheetState");
      if (item) {
        const parsed = JSON.parse(item);
        if (parsed.variables) {
          parsed.variables = sanitizeVariables(parsed.variables);
        }
        return parsed;
      }
      return defaultState;
    } catch {
      return defaultState;
    }
  });

  const [extraFichas, setExtraFichas] = useState<any[]>(() => {
    try {
      const cached = localStorage.getItem("local_extra_fichas");
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed)) {
          return parsed.map((f) => ({
            ...f,
            variables: sanitizeVariables(f.variables || {}),
          }));
        }
      }
    } catch (e) {}
    return [];
  });
  const extraFichasSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const extraFichasLatestRef = useRef<any[]>(extraFichas);
  useEffect(() => {
    extraFichasLatestRef.current = extraFichas;
    if (extraFichasSaveTimerRef.current) clearTimeout(extraFichasSaveTimerRef.current);
    extraFichasSaveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem("local_extra_fichas", JSON.stringify(extraFichas));
      } catch (e) {}
    }, 250);
    return () => {
      if (extraFichasSaveTimerRef.current) clearTimeout(extraFichasSaveTimerRef.current);
    };
  }, [extraFichas]);

  const [activeFichaId, setActiveFichaId] = useState("main"); // 'main' or the ID of an extra ficha

  const rawState =
    activeFichaId === "main"
      ? mainState
      : extraFichas.find((f) => f.id === activeFichaId) || mainState;

  const state = {
    ...defaultState,
    ...rawState,
    hp: {
      current:
        rawState.hp?.current ??
        rawState.hpCurrent ??
        defaultState.hp.current,
      max: rawState.hp?.max ?? rawState.hpMax ?? defaultState.hp.max,
    },
    pe: {
      current:
        rawState.pe?.current ??
        rawState.peCurrent ??
        defaultState.pe.current,
      max: rawState.pe?.max ?? rawState.peMax ?? defaultState.pe.max,
    },
    sm: {
      current:
        rawState.sm?.current ??
        rawState.smCurrent ??
        rawState.san?.current ??
        defaultState.sm.current,
      max:
        rawState.sm?.max ??
        rawState.smMax ??
        rawState.san?.max ??
        defaultState.sm.max,
    },
    variables: sanitizeVariables(rawState.variables || defaultState.variables),
    skills: rawState.skills || defaultState.skills,
    inventory: rawState.inventory || defaultState.inventory,
    statusEffects: normalizeStatusEffects(rawState.statusEffects),
    pericias: normalizePericias(rawState.pericias),
    history: rawState.history || defaultState.history,
    tributo: rawState.tributo || defaultState.tributo,
  };

  const setState = (updater: any) => {
    if (activeFichaId === "main") {
      setMainState(updater);
    } else {
      setExtraFichas((prev) =>
        prev.map((f) => {
          if (f.id === activeFichaId) {
            const fullF = {
              ...defaultState,
              ...f,
              hp: {
                current:
                  f.hp?.current ?? f.hpCurrent ?? defaultState.hp.current,
                max: f.hp?.max ?? f.hpMax ?? defaultState.hp.max,
              },
              pe: {
                current:
                  f.pe?.current ?? f.peCurrent ?? defaultState.pe.current,
                max: f.pe?.max ?? f.peMax ?? defaultState.pe.max,
              },
              sm: {
                current:
                  f.sm?.current ??
                  f.smCurrent ??
                  f.san?.current ??
                  defaultState.sm.current,
                max:
                  f.sm?.max ??
                  f.smMax ??
                  f.san?.max ??
                  defaultState.sm.max,
              },
            };
            const next =
              typeof updater === "function" ? updater(fullF) : updater;
            if (next.synchronized) {
              next.last_local_edit = Date.now();
            }
            return next;
          }
          return f;
        }),
      );
    }
  };

  const [activeSkill, setActiveSkill] = useState<number | null>(null);
  const [editingSkill, setEditingSkill] = useState<number | null>(null);
  const [editingPericiaId, setEditingPericiaId] = useState<string | null>(null);
  const [stayOnFichaAfterAuth, setStayOnFichaAfterAuth] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState("ficha");
  const [activeTributo, setActiveTributo] = useState(false);
  const [diceInput, setDiceInput] = useState("");
  const [lastRollResult, setLastRollResult] = useState<{
    formula: string;
    result: number;
    details: string;
    critical?: "crit" | "fumble" | "normal";
  } | null>(null);
  const [quickDiceQty, setQuickDiceQty] = useState<number>(1);
  const historyRef = useRef<HTMLDivElement>(null);
  const [isShaking, setIsShaking] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [useSkillModalId, setUseSkillModalId] = useState<number | null>(null);
  const [skillModalTested, setSkillModalTested] = useState(false);
  const [userUid, setUserUid] = useState<string | null>(null);
  const userUidRef = useRef<string | null>(null);
  useEffect(() => {
    userUidRef.current = userUid;
  }, [userUid]);
  const [players, setPlayers] = useState<any[]>([]);
  const [isMestreAuth, setIsMestreAuth] = useState(false);
  const [initiatives, setInitiatives] = useState<Record<string, number>>({});
  const [mestreTab, setMestreTab] = useState<
    "fichas" | "ost" | "extras" | "handouts"
  >("fichas");
  const [mestreViewMode, setMestreViewMode] = useState<"grid" | "list">("grid");
  const [globalGridState, setGlobalGridState] = useState<any>({ objects: [] });
  const [deletingFichaId, setDeletingFichaId] = useState<string | null>(null);
  const [customStyle, setCustomStyle] = useState<any>({ backgroundUrl: null });
  const [quickViewingHandoutId, setQuickViewingHandoutId] = useState<string | null>(null);

  // Sincronizador de Trilha Sonora Nativo via Supabase e Web Audio API
  const currentRoomId = useMemo(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      return params.get("room") || "default-table";
    }
    return "default-table";
  }, []);

  const musicSync = useMemo(() => new MusicSync(supabase), []);
  const [playbackState, setPlaybackState] = useState<PlaybackState | null>(null);
  const [ostAudioAccepted, setOstAudioAccepted] = useState(false);

  const handleUnlockOstAudio = () => {
    if (ostAudioAccepted) return;
    musicSync.unlockAudio();
    setOstAudioAccepted(true);
  };

  const [cutsceneState, setCutsceneState] = useState<any>(null);
  const [fadeBlockState, setFadeBlockState] = useState<any>(null);
  const cutsceneStateRef = useRef<any>(null);
  useEffect(() => {
    cutsceneStateRef.current = cutsceneState;
  }, [cutsceneState]);

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showUpdateLog, setShowUpdateLog] = useState(false);
  const [playerToKick, setPlayerToKick] = useState<any>(null);
  const [showClearChatModal, setShowClearChatModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [supabaseConfigError, setSupabaseConfigError] = useState<string | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagResults, setDiagResults] = useState<
    | {
        label: string;
        ok: boolean;
        detail: string;
      }[]
    | null
  >(null);

  const runSupabaseDiagnostics = async () => {
    setDiagLoading(true);
    const checks: { label: string; ok: boolean; detail: string }[] = [];

    // 1. Variáveis de ambiente
    const hasKeys = Boolean(supabaseUrl && supabaseAnonKey);
    checks.push({
      label: "Chaves de API (URL + Anon Key)",
      ok: hasKeys,
      detail: hasKeys ? "Configuradas" : "Ausentes nas variáveis de ambiente",
    });

    // 2. Tabela public.players (Leitura + Escrita)
    try {
      const t0 = Date.now();
      const { error } = await supabase.from("players").select("id").limit(1);
      const ms = Date.now() - t0;
      checks.push({
        label: "Tabela public.players (Fichas/Chat/Grid)",
        ok: !error,
        detail: error ? `${error.message} (${error.code || "erro"})` : `OK (${ms}ms)`,
      });
    } catch (e: any) {
      checks.push({
        label: "Tabela public.players (Fichas/Chat/Grid)",
        ok: false,
        detail: e?.message || "Falha de rede",
      });
    }

    // 3. Tabela public.playback_state (OST)
    try {
      const { error } = await supabase.from("playback_state").select("room_id").limit(1);
      checks.push({
        label: "Tabela public.playback_state (Estado OST)",
        ok: !error,
        detail: error
          ? `Não encontrada (usando fallback em players)`
          : "OK (Tabela dedicada ativa)",
      });
    } catch (e: any) {
      checks.push({
        label: "Tabela public.playback_state (Estado OST)",
        ok: false,
        detail: e?.message || "Falha de rede",
      });
    }

    // 4. Tabela public.tracks (Biblioteca OST)
    try {
      const { error } = await supabase.from("tracks").select("id").limit(1);
      checks.push({
        label: "Tabela public.tracks (Trilhas OST)",
        ok: !error,
        detail: error
          ? `Não encontrada (usando fallback em players)`
          : "OK (Tabela dedicada ativa)",
      });
    } catch (e: any) {
      checks.push({
        label: "Tabela public.tracks (Trilhas OST)",
        ok: false,
        detail: e?.message || "Falha de rede",
      });
    }

    // 5. Função RPC server_now()
    try {
      const { data, error } = await supabase.rpc("server_now");
      checks.push({
        label: "Função RPC public.server_now()",
        ok: !error && Boolean(data),
        detail: error ? "Ausente (usando relógio local)" : "OK (Sincronia NTP ativa)",
      });
    } catch {
      checks.push({
        label: "Função RPC public.server_now()",
        ok: false,
        detail: "Ausente (usando relógio local)",
      });
    }

    setDiagResults(checks);
    setDiagLoading(false);
  };

  // Sistema de Modos de Jogo: Modo Demologia proibido no Carnamal (sempre Real L)
  const [gameModeConfig, setGameModeConfig] = useState<GameModeConfig>(() => ({
    globalMode: "rl",
    playerModes: {},
  }));
  const [showModeModal, setShowModeModal] = useState(false);

  // Modo ativo travado em "rl" (proibido modo Demologia no Carnamal)
  const activeMode: GameMode = "rl";
  const isRlMode = true;

  // Garante classe .theme-rl ativa no documento
  useEffect(() => {
    document.documentElement.classList.add("theme-rl");
    document.body.classList.add("theme-rl");
  }, []);

  // Conecta e sincroniza a trilha sonora da mesa para todos os participantes (jogadores e Mestre)
  useEffect(() => {
    musicSync.joinRoom(currentRoomId, isMestreAuth);
    const unsubscribe = musicSync.onStateChange((state) => {
      setPlaybackState(state);
    });

    return () => {
      unsubscribe();
    };
  }, [musicSync, currentRoomId, isMestreAuth]);

  const handleSupabaseError = (err: any, context?: string) => {
    if (!err) return;
    const msg = typeof err === 'string' ? err : err.message || '';
    if (
      msg.toLowerCase().includes("failed to fetch") ||
      msg.toLowerCase().includes("fetch") ||
      msg.toLowerCase().includes("typeerror") ||
      msg.toLowerCase().includes("network")
    ) {
      console.warn(`Supabase Connection warning [${context || 'General'}]:`, msg);
      return;
    }
    console.error(`Supabase Error [${context || 'General'}]:`, msg);
    if (
      msg.includes("API key") ||
      msg.includes("JWT") ||
      msg.includes("anon key") ||
      msg.includes("Invalid key") ||
      msg.includes("ApiKey") ||
      msg.includes("invalid-api-key")
    ) {
      setSupabaseConfigError(`Chave API inválida ou ausente (${msg}). Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLIC_ANON_KEY nos segredos.`);
    } else if (
      msg.toLowerCase().includes("permission denied") ||
      msg.toLowerCase().includes("does not exist") ||
      msg.toLowerCase().includes("table players") ||
      msg.toLowerCase().includes("row level security") ||
      msg.toLowerCase().includes("policy")
    ) {
      setSupabaseConfigError(`Erro de Banco de Dados (${msg}). A tabela 'players' não foi criada no novo projeto ou as permissões de leitura/escrita (Políticas e RLS) não estão configuradas como descritas abaixo.`);
    }
  };

  const [isOnline, setIsOnline] = useState(() => {
    return localStorage.getItem("rpgIsOnline") !== "false";
  });

  useEffect(() => {
    localStorage.setItem("rpgIsOnline", isOnline.toString());
  }, [isOnline]);

  const toggleFichaSync = async (ficha: any) => {
    if (!userUid) {
      alert("Você precisa estar conectado à internet/Supabase para sincronizar fichas.");
      return;
    }
    const isNowSynced = !ficha.synchronized;
    if (isNowSynced) {
      const { last_local_edit, ...pureData } = ficha;
      const updatedFicha = { ...pureData, synchronized: true };
      setExtraFichas((prev) =>
        prev.map((f) => (f.id === ficha.id ? updatedFicha : f))
      );
      const { error } = await supabase
        .from("players")
        .upsert({
          id: `EXTRA_FICHA_${ficha.id}`,
          data: updatedFicha,
          updated_at: new Date().toISOString(),
        });
      if (error) {
        console.warn("Erro ao sincronizar ficha extra:", error.message);
        handleSupabaseError(error, "Sincronizar Ficha Extra");
      }
    } else {
      const updatedFicha = { ...ficha, synchronized: false, last_local_edit: undefined };
      setExtraFichas((prev) =>
        prev.map((f) => (f.id === ficha.id ? updatedFicha : f))
      );
      const { error } = await supabase
        .from("players")
        .delete()
        .eq("id", `EXTRA_FICHA_${ficha.id}`);
      if (error) {
        console.warn("Erro ao parar sincronização de ficha extra:", error.message);
        handleSupabaseError(error, "Desativar Sincronização Ficha Extra");
      }
    }
  };

  const extraSyncTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Synchronize extra sheets to Supabase (debounced to prevent per-keystroke network & double-render lag)
  useEffect(() => {
    if (!userUid || !isOnline) return;

    const dirtyFichas = extraFichas.filter((f) => f.synchronized && f.last_local_edit);
    if (dirtyFichas.length === 0) return;

    if (extraSyncTimerRef.current) clearTimeout(extraSyncTimerRef.current);
    extraSyncTimerRef.current = setTimeout(() => {
      dirtyFichas.forEach((ficha) => {
        const { last_local_edit, ...pureData } = ficha;
        setExtraFichas((prev) =>
          prev.map((f) => (f.id === ficha.id ? { ...f, last_local_edit: undefined } : f))
        );
        supabase
          .from("players")
          .upsert({
            id: `EXTRA_FICHA_${ficha.id}`,
            data: pureData,
            updated_at: new Date().toISOString(),
          })
          .then(({ error }) => {
            if (error) {
              console.warn("Erro ao atualizar ficha extra sincronizada:", error.message);
            }
          });
      });
    }, 350);

    return () => {
      if (extraSyncTimerRef.current) clearTimeout(extraSyncTimerRef.current);
    };
  }, [extraFichas, userUid, isOnline]);

  // Real-time active extra sheet listener (for both master and players)
  useEffect(() => {
    if (!userUid || !isOnline || activeFichaId === "main") return;

    const channel = supabase
      .channel(`active_extra_ficha_${activeFichaId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "players",
          filter: `id=eq.EXTRA_FICHA_${activeFichaId}`,
        },
        (payload) => {
          const newRec = payload.new as any;
          if (newRec && newRec.data) {
            setExtraFichas((prev) =>
              prev.map((f) => {
                if (f.id === activeFichaId) {
                  if (f.last_local_edit) return f;
                  const incoming = {
                    ...newRec.data,
                    id: activeFichaId,
                    synchronized: true
                  };
                  if (JSON.stringify(f) === JSON.stringify(incoming)) return f;
                  return incoming;
                }
                return f;
              })
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeFichaId, userUid, isOnline]);

  const pendingUpdatesRef = useRef<boolean>(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const localSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const mainStateLatestRef = useRef<any>(mainState);
  const globalChannelRef = useRef<any>(null);

  // Garante persistência imediata caso o navegador seja fechado antes do debounce de 250ms
  useEffect(() => {
    const flushLocalStorage = () => {
      try {
        localStorage.setItem("rpgSheetState", JSON.stringify(mainStateLatestRef.current));
        localStorage.setItem("local_extra_fichas", JSON.stringify(extraFichasLatestRef.current));
      } catch (e) {}
    };
    window.addEventListener("beforeunload", flushLocalStorage);
    return () => window.removeEventListener("beforeunload", flushLocalStorage);
  }, []);

  useEffect(() => {
    mainStateLatestRef.current = mainState;
    if (localSaveTimerRef.current) clearTimeout(localSaveTimerRef.current);
    localSaveTimerRef.current = setTimeout(() => {
      try {
        localStorage.setItem("rpgSheetState", JSON.stringify(mainState));
      } catch (e) {}
    }, 250);

    if (
      userUid &&
      isOnline &&
      currentPage !== "mestre" &&
      currentPage !== "ficha_extra"
    ) {
      pendingUpdatesRef.current = true;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);

      debounceTimerRef.current = setTimeout(() => {
        supabase
          .from("players")
          .upsert({
            id: userUid,
            data: mainState,
            updated_at: new Date().toISOString(),
          })
          .then(
            ({ error }) => {
              if (error)
                console.warn(
                  "Erro ao sincronizar com Supabase:",
                  error.message,
                );
              pendingUpdatesRef.current = false;
            },
            (err: any) => {
              console.warn(
                "Falha de conexão ao sincronizar com Supabase (offline/fetch error):",
                err ? err.message : "",
              );
              pendingUpdatesRef.current = false;
            },
          );
      }, 1000);
    }
  }, [mainState, userUid, isOnline, currentPage]);

  useEffect(() => {
    const initAuth = async () => {
      if (!supabaseUrl || !supabaseAnonKey) {
        setSupabaseConfigError("Configuração do Supabase ausente. Suas variáveis de ambiente VITE_SUPABASE_URL e/ou VITE_SUPABASE_PUBLIC_ANON_KEY não estão definidas nos segredos.");
      }

      let localUid = localStorage.getItem("localUid");
      if (!localUid) {
        localUid = crypto.randomUUID();
        localStorage.setItem("localUid", localUid);
      }

      try {
        const {
          data: { session },
          error: sessionError,
        } = await supabase.auth.getSession();
        if (sessionError) throw sessionError;

        if (session?.user && session.user.email) {
          setUserUid(session.user.id);
        } else {
          setUserUid(localUid);
        }
      } catch (err: any) {
        console.warn(
          "Supabase auth error (pode ser offline ou erro de rede):",
          err.message,
        );
        handleSupabaseError(err, "Inicialização de Sessão");
        setUserUid(localUid);
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user && session.user.email) {
        setUserUid(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userUid) return;

    const fetchOwnState = () => {
      supabase
        .from("players")
        .select("data")
        .eq("id", userUid)
        .single()
        .then(
          ({ data, error }) => {
            if (error) {
              console.warn("Error fetching own state:", error.message);
              return;
            }
            if (data?.data) {
              setMainState((prev: any) => {
                const incomingEffects = normalizeStatusEffects(data.data.statusEffects);
                const prevEffects = normalizeStatusEffects(prev.statusEffects);
                const effectsChanged =
                  JSON.stringify(incomingEffects) !== JSON.stringify(prevEffects);

                const incomingPericias = normalizePericias(data.data.pericias);
                const prevPericias = normalizePericias(prev.pericias);
                const periciasChanged =
                  JSON.stringify(incomingPericias) !== JSON.stringify(prevPericias);

                if (pendingUpdatesRef.current) {
                  return effectsChanged || periciasChanged
                    ? {
                        ...prev,
                        statusEffects: incomingEffects,
                        pericias: incomingPericias,
                      }
                    : prev;
                }

                const newHp = data.data.hp || prev.hp;
                const newPe = data.data.pe || prev.pe;
                const newSm = data.data.sm || prev.sm;

                if (
                  effectsChanged ||
                  periciasChanged ||
                  prev.hp.current !== newHp.current ||
                  prev.pe.current !== newPe.current ||
                  (newSm && prev.sm?.current !== newSm.current) ||
                  prev.hp.max !== newHp.max ||
                  prev.pe.max !== newPe.max ||
                  (newSm && prev.sm?.max !== newSm.max)
                ) {
                  return {
                    ...prev,
                    hp: newHp,
                    pe: newPe,
                    sm: newSm || prev.sm,
                    statusEffects: incomingEffects,
                    pericias: incomingPericias,
                  };
                }
                return prev;
              });
            }
          },
          (err) => console.warn("Fetch own state failed:", err.message),
        );
    };

    fetchOwnState();
    const fallbackInterval = setInterval(fetchOwnState, 15000);

    const channel = supabase
      .channel(`player_changes_${userUid}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "players",
          filter: `id=eq.${userUid}`,
        },
        (payload) => {
          if (payload.new && payload.new.data) {
            setMainState((prev: any) => {
              const incomingData = payload.new.data;
              const newHp = incomingData.hp || prev.hp;
              const newPe = incomingData.pe || prev.pe;
              const newSm = incomingData.sm || prev.sm;
              const incomingEffects = normalizeStatusEffects(incomingData.statusEffects);
              const prevEffects = normalizeStatusEffects(prev.statusEffects);
              const effectsChanged =
                JSON.stringify(incomingEffects) !== JSON.stringify(prevEffects);

              const incomingPericias = normalizePericias(incomingData.pericias);
              const prevPericias = normalizePericias(prev.pericias);
              const periciasChanged =
                JSON.stringify(incomingPericias) !== JSON.stringify(prevPericias);

              if (pendingUpdatesRef.current && !effectsChanged && !periciasChanged) {
                return prev;
              }

              if (
                effectsChanged ||
                periciasChanged ||
                prev.hp.current !== newHp.current ||
                prev.pe.current !== newPe.current ||
                (newSm && prev.sm?.current !== newSm.current) ||
                prev.hp.max !== newHp.max ||
                prev.pe.max !== newPe.max ||
                (newSm && prev.sm?.max !== newSm.max)
              ) {
                return {
                  ...prev,
                  hp: newHp,
                  pe: newPe,
                  sm: newSm || prev.sm,
                  statusEffects: incomingEffects,
                  pericias: incomingPericias,
                };
              }
              return prev;
            });
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "players",
          filter: `id=eq.${userUid}`,
        },
        () => {
          if (currentPage !== "mestre") {
            setIsOnline(false);
            setMainState((prev: any) => ({
              ...prev,
              history: [
                '<span style="color: #ffaa00;">Você foi desconectado pelo Mestre. Vá em "Conexão" para reconectar.</span>',
                ...prev.history,
              ],
            }));
          }
        },
      )
      .subscribe();

    return () => {
      clearInterval(fallbackInterval);
      supabase.removeChannel(channel);
    };
  }, [userUid, currentPage]);

  useEffect(() => {
    const fetchMasterState = () => {
      supabase
        .from("players")
        .select("data")
        .eq("id", "MASTER_STATE")
        .single()
        .then(
          ({ data, error }) => {
            if (error) {
              console.warn("Error fetching master state:", error.message);
              return;
            }
            if (data?.data?.modeConfig) {
              const enforcedRlConfig: GameModeConfig = {
                globalMode: "rl",
                playerModes: {},
              };
              setGameModeConfig((prev: any) => {
                if (JSON.stringify(prev) !== JSON.stringify(enforcedRlConfig)) {
                  try {
                    localStorage.setItem("demologia_game_mode_config", JSON.stringify(enforcedRlConfig));
                  } catch {}
                  return enforcedRlConfig;
                }
                return prev;
              });
            }
          },
          (err) =>
            console.warn("Fetch master state request failed:", err.message),
        );

      supabase
        .from("players")
        .select("data")
        .eq("id", "TABLETOP_GRID")
        .single()
        .then(
          ({ data, error }) => {
            if (!error && data?.data) {
              setGlobalGridState((prev: any) => {
                if (JSON.stringify(prev) !== JSON.stringify(data.data))
                  return data.data;
                return prev;
              });
            }
          },
          (err) =>
            console.warn("Fetch tabletop grid request failed:", err.message),
        );
    };

    fetchMasterState();
    const fallbackInterval = setInterval(fetchMasterState, 15000);

    const channel = supabase
      .channel("global_state_updates", {
        config: { broadcast: { ack: false, self: true } },
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        (payload) => {
          const newRecord = payload.new as any;
          if (newRecord?.id === "MASTER_STATE" && newRecord?.data?.modeConfig) {
            const enforcedRlConfig: GameModeConfig = {
              globalMode: "rl",
              playerModes: {},
            };
            setGameModeConfig((prev: any) => {
              if (JSON.stringify(prev) !== JSON.stringify(enforcedRlConfig)) {
                try {
                  localStorage.setItem("demologia_game_mode_config", JSON.stringify(enforcedRlConfig));
                } catch {}
                return enforcedRlConfig;
              }
              return prev;
            });
          }
          if (newRecord?.id === "TABLETOP_GRID" && newRecord?.data) {
            setGlobalGridState((prev: any) => {
              if (JSON.stringify(prev) !== JSON.stringify(newRecord.data))
                return newRecord.data;
              return prev;
            });
          }
        },
      )
      .on("broadcast", { event: "mode_update" }, ({ payload }) => {
        if (payload) {
          const enforcedRlConfig: GameModeConfig = {
            globalMode: "rl",
            playerModes: {},
          };
          setGameModeConfig((prev: any) => {
            if (JSON.stringify(prev) !== JSON.stringify(enforcedRlConfig)) {
              try {
                localStorage.setItem("demologia_game_mode_config", JSON.stringify(enforcedRlConfig));
              } catch {}
              return enforcedRlConfig;
            }
            return prev;
          });
        }
      })
      .on("broadcast", { event: "grid_broadcast" }, ({ payload }) => {
        if (payload) {
          setGlobalGridState((prev: any) => {
            if (JSON.stringify(prev) !== JSON.stringify(payload))
              return payload;
            return prev;
          });
        }
      })
      .on("broadcast", { event: "status_effects_update" }, ({ payload }) => {
        if (payload && payload.playerId && payload.playerId === userUidRef.current) {
          const incomingEffects = normalizeStatusEffects(payload.statusEffects);
          setMainState((prev: any) => ({
            ...prev,
            statusEffects: incomingEffects,
          }));
        }
      })
      .on("broadcast", { event: "pericias_update" }, ({ payload }) => {
        if (payload && payload.playerId && payload.playerId === userUidRef.current) {
          const incomingPericias = normalizePericias(payload.pericias);
          setMainState((prev: any) => ({
            ...prev,
            pericias: incomingPericias,
          }));
        }
      })
      .subscribe();

    globalChannelRef.current = channel;

    return () => {
      clearInterval(fallbackInterval);
      supabase.removeChannel(channel);
    };
  }, []);

  // Global synchronization and real-time subscription for EXTRA CHARACTER SHEETS (for all connected users)
  useEffect(() => {
    if (!userUid || !isOnline) return;

    const fetchExtraFichasGlobal = () => {
      supabase
        .from("players")
        .select("id, data")
        .like("id", "EXTRA_FICHA_%")
        .then(({ data, error }) => {
          if (error) {
            handleSupabaseError(error, "Buscar Fichas Extras (Global)");
          }
          if (!error && data) {
            setExtraFichas((prev) => {
              let updated = [...prev];
              data.forEach((row) => {
                const sheetId = row.id.replace("EXTRA_FICHA_", "");
                const sheetData = {
                  ...row.data,
                  id: sheetId,
                  synchronized: true,
                };
                const idx = updated.findIndex((f) => f.id === sheetId);
                if (idx >= 0) {
                  if (updated[idx].last_local_edit) return;
                  if (JSON.stringify(updated[idx]) !== JSON.stringify(sheetData)) {
                    updated[idx] = sheetData;
                  }
                } else {
                  updated.push(sheetData);
                }
              });
              return updated;
            });
          }
        });
    };

    fetchExtraFichasGlobal();
    const fallbackInterval = setInterval(fetchExtraFichasGlobal, 15000);

    const channel = supabase
      .channel("global_extra_fichas_channel")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        (payload) => {
          const newRec = payload.new as any;
          const oldRec = payload.old as any;
          const eventId = newRec?.id || oldRec?.id;
          if (eventId?.startsWith("EXTRA_FICHA_")) {
            const sheetId = eventId.replace("EXTRA_FICHA_", "");
            if (payload.eventType === "DELETE") {
              setExtraFichas((prev) => prev.filter((f) => f.id !== sheetId));
            } else if (newRec && newRec.data) {
              setExtraFichas((prev) => {
                const existingIndex = prev.findIndex((f) => f.id === sheetId);
                const sheetData = {
                  ...newRec.data,
                  id: sheetId,
                  synchronized: true,
                };
                if (existingIndex >= 0) {
                  const prevF = prev[existingIndex];
                  if (prevF.last_local_edit) return prev;
                  if (JSON.stringify(prevF) === JSON.stringify(sheetData)) return prev;
                  const updated = [...prev];
                  updated[existingIndex] = sheetData;
                  return updated;
                } else {
                  return [sheetData, ...prev];
                }
              });
            }
          }
        }
      )
      .subscribe();

    return () => {
      clearInterval(fallbackInterval);
      supabase.removeChannel(channel);
    };
  }, [userUid, isOnline]);

  useEffect(() => {
    if ((currentPage === "mestre" || isMestreAuth) && userUid) {
      const isSystemRecordId = (id?: string) => {
        if (!id) return true;
        return (
          id.startsWith("OST_FILE_") ||
          id.startsWith("OST_STATE_") ||
          id.startsWith("OST_TRACKS_") ||
          id.startsWith("EXTRA_FICHA_") ||
          id.startsWith("CHAT_") ||
          id.startsWith("HANDOUTS_INDIV_") ||
          id === "MASTER_STATE" ||
          id === "MASTER_EVENTS" ||
          id === "TABLETOP_GRID" ||
          id === "CADERNO_CAMPO_SHARED" ||
          id === "HANDOUTS_MASTER" ||
          id === "HANDOUTS_SHARED"
        );
      };

      const fetchPlayersList = () => {
        supabase
          .from("players")
          .select("id, data")
          .not("id", "like", "OST_FILE_%")
          .not("id", "like", "OST_STATE_%")
          .not("id", "like", "OST_TRACKS_%")
          .not("id", "like", "EXTRA_FICHA_%")
          .not("id", "like", "CHAT_%")
          .not("id", "like", "HANDOUTS_INDIV_%")
          .not("id", "eq", "MASTER_STATE")
          .not("id", "eq", "MASTER_EVENTS")
          .not("id", "eq", "TABLETOP_GRID")
          .not("id", "eq", "CADERNO_CAMPO_SHARED")
          .not("id", "eq", "HANDOUTS_MASTER")
          .not("id", "eq", "HANDOUTS_SHARED")
          .then(
            ({ data, error }) => {
              if (error) {
                const msg = error.message || '';
                if (
                  msg.toLowerCase().includes("failed to fetch") ||
                  msg.toLowerCase().includes("fetch") ||
                  msg.toLowerCase().includes("typeerror") ||
                  msg.toLowerCase().includes("network")
                ) {
                  console.warn("Error fetching players (connection):", msg);
                } else {
                  console.warn("Error fetching players:", msg);
                }
                handleSupabaseError(error, "Buscar Lista de Jogadores");
              } else if (data) {
                setPlayers((current) => {
                  const mapped = data
                    .filter((d) => !isSystemRecordId(d.id))
                    .map((d) => ({
                      id: d.id,
                      ...(d.data || {}),
                    }));
                  if (JSON.stringify(current) !== JSON.stringify(mapped))
                    return mapped;
                  return current;
                });
              }
            },
            (err) => console.warn("Fetch players list failed:", err.message),
          );
      };

      fetchPlayersList();
      const fallbackInterval = setInterval(() => {
        fetchPlayersList();
      }, 15000);

      const channel = supabase
        .channel("players_list_channel")
        .on(
          "postgres_changes",
          { event: "*", schema: "public", table: "players" },
          (payload) => {
            const newRec = payload.new as any;
            const oldRec = payload.old as any;
            const eventId = newRec?.id || oldRec?.id;

            if (isSystemRecordId(eventId)) {
              return;
            }

            setPlayers((current) => {
              let existing = [...current];
              if (payload.eventType === "DELETE") {
                return existing.filter((p) => p.id !== oldRec?.id);
              }
              if (!newRec?.id) return existing;
              const formatted = { id: newRec.id, ...(newRec.data || {}) };
              const index = existing.findIndex((p) => p.id === newRec.id);
              if (index >= 0) existing[index] = formatted;
              else existing.push(formatted);
              return existing;
            });
          },
        )
        .subscribe();

      return () => {
        clearInterval(fallbackInterval);
        supabase.removeChannel(channel);
      };
    }
  }, [currentPage, isMestreAuth, userUid]);

  // Sistema de Handouts sincronizado com Supabase
  const {
    handouts,
    folders: handoutFolders,
    notification: handoutNotification,
    setNotification: setHandoutNotification,
    unreadCount: unreadHandoutsCount,
    markAllHandoutsSeen,
    handleSaveHandout,
    handleDeleteHandout,
    handleToggleRevealSecret,
    handleQuickChangeVisibility,
    handleCreateFolder,
    handleDeleteFolder,
  } = useHandoutsSync({
    supabase,
    userUid,
    isMestreAuth,
    isOnline,
    players,
  });

  useEffect(() => {
    if (
      currentPage === "handouts" ||
      (currentPage === "mestre" && mestreTab === "handouts")
    ) {
      markAllHandoutsSeen();
    }
  }, [currentPage, mestreTab, markAllHandoutsSeen]);

  const vibrate = (ms: number | number[] = 50) => {
    if (navigator.vibrate) navigator.vibrate(ms as any);
  };

  const parseAndRoll = (
    formula: string,
    customVars?: Record<string, number>,
  ) => {
    if (!formula) return null;
    let logDetails: string[] = [];
    let stringToEval = formula.toUpperCase();

    // Sort to match longer variables first (e.g. VARIABLE before VAR)
    const varsToUse = customVars || state.variables;
    const activePericiasList = normalizePericias(state.pericias).filter((p) => p.active);
    const buildStatFormulaWithPericias = (statKey: string, baseVal: any) => {
      const upper = statKey.trim().toUpperCase();
      if (upper !== "FS" && upper !== "MT") return String(baseVal);
      const parts: string[] = [String(baseVal)];
      activePericiasList.forEach((per) => {
        const buff = upper === "FS" ? per.fsBuff : per.mtBuff;
        const debuff = upper === "FS" ? per.fsDebuff : per.mtDebuff;
        if (buff) parts.push(`+${buff}`);
        if (debuff) parts.push(`-${debuff}`);
      });
      return parts.length > 1 ? `(${parts.join("")})` : parts[0];
    };

    const sortedVars = Object.entries(varsToUse).sort(
      (a, b) => b[0].length - a[0].length,
    );
    sortedVars.forEach(([key, value]) => {
      const regex = new RegExp(`\\b${key}\\b`, "g");
      if (regex.test(stringToEval)) {
        const expanded = buildStatFormulaWithPericias(key, value);
        logDetails.push(`${key}(${expanded.toUpperCase()})`);
        stringToEval = stringToEval.replace(regex, expanded.toUpperCase());
      }
    });

    const diceRegex = /(\d+)D(\d+)/g;
    stringToEval = stringToEval.replace(diceRegex, (match, count, sides) => {
      let sum = 0;
      let rolls = [];
      for (let i = 0; i < parseInt(count); i++) {
        let r = Math.floor(Math.random() * parseInt(sides)) + 1;
        sum += r;
        rolls.push(r);
      }
      logDetails.push(`${match}[${rolls.join(",")}]`);
      return String(sum);
    });

    try {
      let safeMath = stringToEval.replace(/[^0-9+\-*/(). ]/g, "");
      if (safeMath.trim() === "") return null;
      // Add implicit multiplication for parenthesis like 2(3+4) -> 2*(3+4)
      safeMath = safeMath
        .replace(/\)(?=\d|\()/g, ")*")
        .replace(/(\d)(?=\()/g, "$1*");
      // eslint-disable-next-line
      const result = new Function("return " + safeMath)();
      return {
        result: Math.floor(result),
        details: logDetails.length > 0 ? logDetails.join(" | ") : "Valor fixo",
        formula,
      };
    } catch {
      return null;
    }
  };

  const triggerShake = () => {
    setIsShaking(false);
    setTimeout(() => setIsShaking(true), 10);
  };

  const addToHistory = (text: string) => {
    setState((prev: any) => ({
      ...prev,
      history: [text, ...prev.history].slice(0, 20),
    }));
  };

  const executeRoll = (formulaToRoll: string, label?: string) => {
    vibrate(50);
    const trimmed = formulaToRoll.trim();
    if (!trimmed) return;
    const normalized = trimmed.replace(/(^|[^0-9])d(\d+)/gi, "$11d$2");
    const roll = parseAndRoll(normalized);
    if (roll) {
      let critical: "crit" | "fumble" | "normal" = "normal";
      const upper = normalized.toUpperCase();
      if (upper.includes("1D20") && roll.details.includes("1D20")) {
        if (roll.details.includes("[20]")) critical = "crit";
        else if (roll.details.includes("[1]")) critical = "fumble";
      }
      const displayFormula = label ? `${label} (${roll.formula})` : roll.formula;
      setLastRollResult({ ...roll, formula: displayFormula, critical, id: Date.now() + Math.random() });
      addToHistory(
        `Rolou: <b>${displayFormula}</b> <br><span style="font-size:11px">${roll.details}</span> <br><span class="log-result">Resultado: ${roll.result}</span>`,
      );
      triggerShake();
    } else {
      addToHistory(
        '<span style="color: #ffaa00;">Fórmula manual inválida.</span>',
      );
    }
  };

  const processManualRoll = () => {
    executeRoll(diceInput);
  };

  const updateStat = (
    stat: "hp" | "pe" | "sm",
    field: "current" | "max",
    val: number,
  ) => {
    if ((stat === "hp" || stat === "sm") && field === "current") vibrate(100);
    setState((prev: any) => ({
      ...prev,
      [stat]: { ...prev[stat], [field]: val || 0 },
    }));
  };

  const applyAutoMaxToState = (prevState: any, newVars: Record<string, any>) => {
    if (prevState.autoMaxStats === false) {
      return { ...prevState, variables: newVars };
    }
    const { hpMax, peMax, smMax } = calculateMaxStats(newVars);
    return {
      ...prevState,
      variables: newVars,
      hp: {
        ...prevState.hp,
        max: hpMax,
        current: Math.min(prevState.hp?.current ?? hpMax, hpMax),
      },
      pe: {
        ...prevState.pe,
        max: peMax,
        current: Math.min(prevState.pe?.current ?? peMax, peMax),
      },
      sm: {
        ...prevState.sm,
        max: smMax,
        current: Math.min(prevState.sm?.current ?? smMax, smMax),
      },
    };
  };

  const removeVariable = (key: string) => {
    const upper = key.trim().toUpperCase();
    if (["VIT", "SAN", "FS", "MT"].includes(upper)) {
      return; // Status padrões são não apagáveis
    }
    setState((prev: any) => {
      const newVars = { ...prev.variables };
      delete newVars[key];
      return applyAutoMaxToState(prev, newVars);
    });
  };

  const updateVariable = (key: string, val: any) => {
    setState((prev: any) => {
      const newVars = { ...prev.variables, [key]: val };
      return applyAutoMaxToState(prev, newVars);
    });
  };

  const renameVariable = (oldKey: string, newKeyRaw: string) => {
    const oldUpper = oldKey.trim().toUpperCase();
    if (["VIT", "SAN", "FS", "MT"].includes(oldUpper)) {
      return; // Status padrões não podem ser renomeados
    }
    const newKey = newKeyRaw.trim().toUpperCase();
    if (newKey !== oldKey && newKey !== "" && !["VIT", "SAN", "FS", "MT"].includes(newKey)) {
      setState((prev: any) => {
        const newVars = { ...prev.variables };
        newVars[newKey] = newVars[oldKey];
        delete newVars[oldKey];
        return applyAutoMaxToState(prev, newVars);
      });
    }
  };

  const handleRollStatDie = (statKey: string, statLabel: string, die: string) => {
    vibrate(50);
    const upperStat = statKey.trim().toUpperCase();
    const baseNormalized = die.trim().toLowerCase();
    const rollSingleDie = (dStr: string): { sum: number; rolls: number[]; label: string } | null => {
      const m = dStr.trim().toUpperCase().match(/^(\d+)D(\d+)$/);
      if (!m) return null;
      const count = parseInt(m[1], 10);
      const sides = parseInt(m[2], 10);
      let sum = 0;
      const rolls: number[] = [];
      for (let i = 0; i < count; i++) {
        const r = Math.floor(Math.random() * sides) + 1;
        sum += r;
        rolls.push(r);
      }
      return { sum, rolls, label: `${count}D${sides}[${rolls.join(",")}]` };
    };

    const baseRoll = rollSingleDie(baseNormalized);
    if (!baseRoll) return;

    let total = baseRoll.sum;
    const detailParts: string[] = [`Base ${baseRoll.label}`];
    const historyDetailParts: string[] = [`Base ${baseRoll.label}`];
    const formulaParts: string[] = [baseNormalized.toUpperCase()];

    // Aplica perícias ativas (toggle ON) que modificam Físico (FS) ou Mental (MT)
    const activePericias = normalizePericias(state.pericias).filter((p) => p.active);
    activePericias.forEach((per) => {
      const buffDie = upperStat === "FS" ? per.fsBuff : upperStat === "MT" ? per.mtBuff : "";
      const debuffDie = upperStat === "FS" ? per.fsDebuff : upperStat === "MT" ? per.mtDebuff : "";

      if (buffDie) {
        const bRoll = rollSingleDie(buffDie);
        if (bRoll) {
          total += bRoll.sum;
          formulaParts.push(`+ ${buffDie.toUpperCase()}`);
          detailParts.push(`+${bRoll.label} (${per.name})`);
          historyDetailParts.push(
            `<span style="color:#4ade80">+${bRoll.label} (${per.name})</span>`,
          );
        }
      }

      if (debuffDie) {
        const dRoll = rollSingleDie(debuffDie);
        if (dRoll) {
          total -= dRoll.sum;
          formulaParts.push(`- ${debuffDie.toUpperCase()}`);
          detailParts.push(`-${dRoll.label} (${per.name})`);
          historyDetailParts.push(
            `<span style="color:#f87171">-${dRoll.label} (${per.name})</span>`,
          );
        }
      }
    });

    let critical: "crit" | "fumble" | "normal" = "normal";
    if (baseNormalized === "1d20") {
      if (baseRoll.rolls.includes(20)) critical = "crit";
      else if (baseRoll.rolls.includes(1)) critical = "fumble";
    }

    const displayFormula = `${statLabel} (${formulaParts.join(" ")})`;
    const detailsText =
      detailParts.length === 1 ? baseRoll.label : detailParts.join(" | ");
    const historyDetailsText =
      historyDetailParts.length === 1
        ? baseRoll.label
        : historyDetailParts.join(" | ");

    setLastRollResult({
      formula: displayFormula,
      result: total,
      details: detailsText,
      critical,
      id: Date.now() + Math.random(),
    });
    addToHistory(
      `<b>${state.name || "Jogador"}</b> rolou <b>${statLabel}</b> (${formulaParts.join(" ")})<br><span style="font-size:11px">${historyDetailsText}</span><br><span class="log-result">Resultado: ${total}</span>`,
    );
    triggerShake();
  };

  const forceRecalculateMaxStats = () => {
    setState((prev: any) => {
      const { hpMax, peMax, smMax } = calculateMaxStats(prev.variables);
      return {
        ...prev,
        autoMaxStats: true,
        hp: {
          ...prev.hp,
          max: hpMax,
          current: Math.min(prev.hp?.current ?? hpMax, hpMax),
        },
        pe: {
          ...prev.pe,
          max: peMax,
          current: Math.min(prev.pe?.current ?? peMax, peMax),
        },
        sm: {
          ...prev.sm,
          max: smMax,
          current: Math.min(prev.sm?.current ?? smMax, smMax),
        },
      };
    });
  };

  const toggleAutoMaxStats = () => {
    setState((prev: any) => {
      const nextMode = prev.autoMaxStats === false;
      if (nextMode) {
        const { hpMax, peMax, smMax } = calculateMaxStats(prev.variables);
        return {
          ...prev,
          autoMaxStats: true,
          hp: {
            ...prev.hp,
            max: hpMax,
            current: Math.min(prev.hp?.current ?? hpMax, hpMax),
          },
          pe: {
            ...prev.pe,
            max: peMax,
            current: Math.min(prev.pe?.current ?? peMax, peMax),
          },
          sm: {
            ...prev.sm,
            max: smMax,
            current: Math.min(prev.sm?.current ?? smMax, smMax),
          },
        };
      }
      return {
        ...prev,
        autoMaxStats: false,
      };
    });
  };

  const addVariable = () => {
    setState((prev: any) => {
      let counter = 1;
      let newName = `VAR${counter}`;
      while (prev.variables[newName] !== undefined) {
        counter++;
        newName = `VAR${counter}`;
      }
      return {
        ...prev,
        variables: { ...prev.variables, [newName]: 0 },
      };
    });
  };

  const toggleSkill = (id: number) => {
    vibrate(30);
    setActiveSkill(activeSkill === id ? null : id);
  };

  const addSkill = () => {
    if (state.skills.length < 8) {
      const newId = Date.now();
      setState((prev: any) => ({
        ...prev,
        skills: [
          ...prev.skills,
          { id: newId, name: "", cost: 0, desc: "", test: "", damage: "" },
        ],
      }));
      setActiveSkill(newId);
    }
  };

  const updateSkill = (id: number, field: string, val: any) => {
    setState((prev: any) => ({
      ...prev,
      skills: prev.skills.map((s: any) =>
        s.id === id
          ? { ...s, [field]: field === "cost" ? parseInt(val) || 0 : val }
          : s,
      ),
    }));
  };

  const removeSkill = (id: number) => {
    setState((prev: any) => ({
      ...prev,
      skills: prev.skills.filter((s: any) => s.id !== id),
    }));
  };

  const useSkill = (skill: any, type: "test" | "damage") => {
    vibrate([50, 50]);

    if (type === "test" && skill.cost > 0) {
      if (state.pe.current >= skill.cost) {
        setState((prev: any) => ({
          ...prev,
          pe: { ...prev.pe, current: prev.pe.current - skill.cost },
        }));
        addToHistory(`<i>Gastou ${skill.cost} PE com ${skill.name}</i>`);
      } else {
        addToHistory('<span style="color: #ffaa00;">PE Insuficiente!</span>');
        return;
      }
    }

    const formula = type === "test" ? skill.test : skill.damage;
    if (!formula) {
      addToHistory(
        `<b>${skill.name || "Habilidade"}</b>: Usou a habilidade (Sem fórmula definida).`,
      );
      return;
    }

    const roll = parseAndRoll(formula);
    if (roll) {
      const tipoStr = type === "test" ? "Teste" : "Dano";
      setLastRollResult({
        formula: `${skill.name || "Habilidade"} (${tipoStr})`,
        result: roll.result,
        details: roll.details,
        critical: "normal",
        id: Date.now() + Math.random(),
      });
      addToHistory(
        `<b>${skill.name || "Habilidade"}</b> (${tipoStr}) <br>Fórmula: ${roll.formula} <br><span style="font-size:11px">${roll.details}</span> <br><span class="log-result">Resultado: ${roll.result}</span>`,
      );
      triggerShake();

      let newVars = { ...state.variables };

      const varName = type === "test" ? skill.testVar : skill.damageVar;
      if (varName && varName.trim() !== "") {
        const vName = varName.trim().toUpperCase();
        newVars[vName] = roll.result;
        updateVariable(vName, roll.result);
        addToHistory(
          `<i>Variável <b>${vName}</b> foi atualizada para ${roll.result}</i>`,
        );
      }

      const postVar = type === "test" ? skill.testPostVar : skill.damagePostVar;
      const postFormula =
        type === "test" ? skill.testPostFormula : skill.damagePostFormula;

      if (
        postVar &&
        postVar.trim() !== "" &&
        postFormula &&
        postFormula.trim() !== ""
      ) {
        const postRoll = parseAndRoll(postFormula, newVars);
        if (postRoll) {
          const pVarName = postVar.trim().toUpperCase();
          // Since updateVariable relies on state and could be batched, we need to ensure the variables
          // don't overwrite each other if updated multiple times. The updateVariable uses
          // setState(prev => ...), so it's safe!
          updateVariable(pVarName, postRoll.result);
          addToHistory(
            `<i>Variável <b>${pVarName}</b> (Após ${tipoStr}) definida para ${postRoll.result}</i>`,
          );
        } else {
          addToHistory(
            '<span style="color: #ffaa00;">Fórmula após resultado inválida.</span>',
          );
        }
      }
    } else {
      addToHistory(
        '<span style="color: #ffaa00;">Fórmula da skill inválida.</span>',
      );
    }
  };

  const toggleTributo = () => {
    vibrate(60);
    setActiveTributo(!activeTributo);
  };

  const updateTributo = (field: string, val: string) => {
    setState((prev: any) => ({
      ...prev,
      tributo: { ...prev.tributo, [field]: val },
    }));
  };

  const updateInventory = (index: number, val: string) => {
    setState((prev: any) => {
      const newInv = [...prev.inventory];
      newInv[index] = val;
      return { ...prev, inventory: newInv };
    });
  };

  const addInventorySlot = () => {
    setState((prev: any) => ({
      ...prev,
      inventory: [...prev.inventory, ""],
    }));
  };

  const removeInventorySlot = (index: number) => {
    setState((prev: any) => ({
      ...prev,
      inventory: prev.inventory.filter((_: any, i: number) => i !== index),
    }));
  };

  const clearAllInventory = () => {
    setState((prev: any) => ({
      ...prev,
      inventory: prev.inventory.map(() => ""),
    }));
  };

  const togglePericia = (periciaId: string) => {
    vibrate(35);
    setState((prev: any) => {
      const current = normalizePericias(prev.pericias);
      const next = current.map((p) =>
        p.id === periciaId ? { ...p, active: !p.active } : p,
      );
      return { ...prev, pericias: next };
    });
  };

  const addPericia = () => {
    if (!isMestreAuth && activeFichaId === "main") return;
    vibrate(40);
    const newId = `pericia_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newPericia: PericiaItem = {
      id: newId,
      name: "Nova Perícia",
      desc: "Quando a condição for cumprida recebe buffs/debuffs",
      active: false,
      fsBuff: "1d4",
      fsDebuff: "",
      mtBuff: "",
      mtDebuff: "",
    };
    setState((prev: any) => {
      const current = normalizePericias(prev.pericias);
      return { ...prev, pericias: [...current, newPericia] };
    });
    setEditingPericiaId(newId);
  };

  const updatePericiaField = (
    periciaId: string,
    field: keyof PericiaItem,
    val: any,
  ) => {
    if (!isMestreAuth && activeFichaId === "main") return;
    setState((prev: any) => {
      const current = normalizePericias(prev.pericias);
      const next = current.map((p) =>
        p.id === periciaId ? { ...p, [field]: val } : p,
      );
      return { ...prev, pericias: next };
    });
  };

  const removePericia = (periciaId: string) => {
    if (!isMestreAuth && activeFichaId === "main") return;
    vibrate(40);
    setState((prev: any) => {
      const current = normalizePericias(prev.pericias);
      const next = current.filter((p) => p.id !== periciaId);
      return { ...prev, pericias: next };
    });
    if (editingPericiaId === periciaId) {
      setEditingPericiaId(null);
    }
  };

  const editPlayerPericias = async (
    p: any,
    nextPericias: PericiaItem[],
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (!isMestreAuth) return;
    const normalized = normalizePericias(nextPericias);

    if (isExtraSheet && rawExtraSheetId) {
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? { ...f, pericias: normalized, last_local_edit: Date.now() }
            : f,
        ),
      );
      return;
    }

    setPlayers((current) =>
      current.map((pl) =>
        pl.id === p.id ? { ...pl, pericias: normalized } : pl,
      ),
    );

    if (p.id === userUid) {
      setMainState((prev: any) => ({
        ...prev,
        pericias: normalized,
      }));
    }

    const newData = { ...p, pericias: normalized };
    const dataToSave = { ...newData };
    delete dataToSave.id;
    await supabase.from("players").update({ data: dataToSave }).eq("id", p.id);

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "pericias_update",
        payload: {
          playerId: p.id,
          pericias: normalized,
        },
      });
    } catch {}
  };

  const editPlayerStatusEffects = async (
    p: any,
    nextEffects: StatusEffectItem[],
    isExtraSheet?: boolean,
    rawExtraSheetId?: string,
  ) => {
    if (!isMestreAuth) return;
    const normalized = normalizeStatusEffects(nextEffects);

    if (isExtraSheet && rawExtraSheetId) {
      setExtraFichas((prev) =>
        prev.map((f) =>
          f.id === rawExtraSheetId
            ? { ...f, statusEffects: normalized, last_local_edit: Date.now() }
            : f,
        ),
      );
      return;
    }

    setPlayers((current) =>
      current.map((pl) =>
        pl.id === p.id ? { ...pl, statusEffects: normalized } : pl,
      ),
    );

    if (p.id === userUid) {
      setMainState((prev: any) => ({
        ...prev,
        statusEffects: normalized,
      }));
    }

    const newData = { ...p, statusEffects: normalized };
    const dataToSave = { ...newData };
    delete dataToSave.id;
    await supabase.from("players").update({ data: dataToSave }).eq("id", p.id);

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "status_effects_update",
        payload: {
          playerId: p.id,
          statusEffects: normalized,
        },
      });
    } catch {}
  };

  const clearHistory = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 3000);
      return;
    }
    setState((prev: any) => ({ ...prev, history: [] }));
  };

  const resetData = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
      return;
    }
    localStorage.removeItem("rpgSheetState");
    window.location.reload();
  };

  const exportData = () => {
    const dataStr =
      "data:text/json;charset=utf-8," +
      encodeURIComponent(JSON.stringify(state));
    const a = document.createElement("a");
    a.href = dataStr;
    a.download = "ficha_demologia.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const importData = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json";
    input.onchange = (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (re: any) => {
        try {
          const content = JSON.parse(re.target.result);
          if (content && content.hp && content.pe) {
            setState((prev: any) => ({
              ...content,
              statusEffects: prev.statusEffects,
            }));
          } else {
            addToHistory(
              '<span style="color: #ffaa00;">Arquivo JSON inválido para esta ficha.</span>',
            );
          }
        } catch {
          addToHistory(
            '<span style="color: #ffaa00;">Erro ao ler o arquivo.</span>',
          );
        }
      };
      reader.readAsText(file, "UTF-8");
    };
    input.click();
  };

  const editPlayerStatExact = async (
    p: any,
    stat: "hp" | "pe" | "sm",
    value: number,
  ) => {
    const newData = { ...p };
    newData[stat].current = Math.max(0, Math.min(newData[stat].max, value));
    const dataToSave = { ...newData };
    delete dataToSave.id;
    await supabase.from("players").update({ data: dataToSave }).eq("id", p.id);
  };

  const hpPercent =
    Math.max(0, Math.min(100, (state.hp.current / state.hp.max) * 100)) || 0;

  const pePercent =
    Math.max(0, Math.min(100, (state.pe.current / state.pe.max) * 100)) || 0;

  const smPercent =
    Math.max(0, Math.min(100, (state.sm.current / state.sm.max) * 100)) || 0;
  const icons = ["X", "O", "∆", "□"];

  const renderHud = () => {
    const activeEffects = normalizeStatusEffects(state.statusEffects);
    // Inclinações e deslocamentos para os Post-its colados na lateral da logo
    const postItAngles = [-6.5, 5, -4, 6, -5.5, 4.5];
    const postItHorizontalShift = [-2, 3, -1, 4, -3, 2];

    const rightEffects =
      activeEffects.length <= 3
        ? activeEffects
        : activeEffects.slice(0, Math.ceil(activeEffects.length / 2));
    const leftEffects =
      activeEffects.length <= 3
        ? []
        : activeEffects.slice(Math.ceil(activeEffects.length / 2));

    const renderPostIt = (
      effect: { name: string; color?: string },
      idx: number,
    ) => {
      const color = effect.color || "#ef4444";
      const angle = postItAngles[idx % postItAngles.length];
      const shiftX = postItHorizontalShift[idx % postItHorizontalShift.length];
      return (
        <div
          key={effect.name}
          style={{
            backgroundColor: color,
            backgroundImage:
              "linear-gradient(160deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.04) 45%, rgba(0,0,0,0.28) 100%)",
            transform: `translateX(${shiftX}px) rotate(${angle}deg)`,
            boxShadow:
              "3px 5px 12px rgba(0,0,0,0.85), 0 1px 0 rgba(255,255,255,0.32) inset, 0 -2px 0 rgba(0,0,0,0.3) inset",
            clipPath:
              "polygon(0 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%)",
            textShadow:
              "1px 1px 0px rgba(0,0,0,0.95), 0 0 4px rgba(0,0,0,0.8)",
          }}
          className="relative px-2 sm:px-2.5 pt-1.5 pb-1 min-w-[58px] sm:min-w-[68px] max-w-[88px] sm:max-w-[105px] text-center font-mono text-[9px] sm:text-[11px] font-extrabold uppercase tracking-wider text-white border border-black/60 shrink-0 transition-transform"
        >
          {/* Fita adesiva colada no topo do Post-it */}
          <span
            className="absolute -top-1 left-1/2 w-6 sm:w-7 h-2 bg-white/35 border border-black/15"
            style={{
              transform: "translateX(-50%) rotate(-2deg)",
              boxShadow: "0 1px 2px rgba(0,0,0,0.35)",
            }}
          />
          {/* Dobra do canto inferior direito */}
          <span className="absolute bottom-0 right-0 w-1.5 h-1.5 bg-black/40" />
          <span className="relative z-10 block leading-tight truncate">
            {effect.name}
          </span>
        </div>
      );
    };

    return (
      <div className="hud-container relative pointer-events-auto">
        {/* Bloco central da Logo com Post-its nas laterais */}
        <div className="relative flex items-center justify-center w-full mx-auto">
          {leftEffects.length > 0 && (
            <div
              className="absolute left-1 sm:left-4 md:left-8 lg:left-12 top-1/2 -translate-y-1/2 flex flex-col items-center sm:items-start gap-1.5 sm:gap-2 z-20 pointer-events-none select-none"
              aria-label="Status ativos à esquerda"
            >
              {leftEffects.map((effect, idx) =>
                renderPostIt(effect, idx + rightEffects.length),
              )}
            </div>
          )}

          <img
            className="eye-logo"
            src={demologiaLogoUrl}
            alt={isRlMode ? "Símbolo Real L" : "Símbolo Demologia"}
          />

          {rightEffects.length > 0 && (
            <div
              className="absolute right-1 sm:right-4 md:right-8 lg:right-12 top-1/2 -translate-y-1/2 flex flex-col items-center sm:items-end gap-1.5 sm:gap-2 z-20 pointer-events-none select-none"
              aria-label="Status ativos à direita"
            >
              {rightEffects.map((effect, idx) => renderPostIt(effect, idx))}
            </div>
          )}
        </div>

        <div className="status-numbers relative">
          <div className="relative flex flex-col items-center w-full z-10">
            <input
              className="bg-transparent text-white font-bold text-center text-[29px] sm:text-[35px] md:text-[41px] uppercase outline-none w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] px-2"
              style={{
                WebkitTextStroke: "2px #000000",
                paintOrder: "stroke fill",
                textShadow:
                  "-2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000, 2px 2px 0 #000, -2px 0 0 #000, 2px 0 0 #000, 0 -2px 0 #000, 0 2px 0 #000, 0 3px 6px rgba(0,0,0,0.95)",
                marginBottom: "0px",
                zIndex: 10,
              }}
              value={state.name || ""}
              onChange={(e) =>
                setState((prev: any) => ({ ...prev, name: e.target.value }))
              }
              placeholder="NOME"
            />
          </div>
        </div>

        <div className="status-bars">
          {/* Barra de HP (sempre visível) */}
          <div className="bar-wrapper">
            <div
              className="bar-fill hp-fill"
              style={{ width: `${hpPercent}%` }}
            ></div>
          </div>
          <div className="status-inputs">
            <span>
              HP:{" "}
              <MestreStatInput
                value={state.hp.current}
                className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                onSave={(val) => updateStat("hp", "current", val)}
                ariaLabel="Editar Vida Atual"
                title="Editar Vida Atual (digite um número ou use +, -, * como: +20, -15, *2)"
              />{" "}
              /{" "}
              <MestreStatInput
                value={state.hp.max}
                className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                onSave={(val) => updateStat("hp", "max", val)}
                placeholder="Max HP"
                ariaLabel="Editar Vida Máxima"
                title="Editar Vida Máxima"
              />
            </span>
          </div>

          {/* Modo Demologia: Apenas barra de PE */}
          {!isRlMode && (
            <>
              <div className="bar-wrapper mt-2 sm:mt-2.5">
                <div
                  className="bar-fill pe-fill"
                  style={{ width: `${pePercent}%` }}
                ></div>
              </div>
              <div className="status-inputs">
                <span>
                  PE:{" "}
                  <MestreStatInput
                    value={state.pe.current}
                    className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                    onSave={(val) => updateStat("pe", "current", val)}
                    ariaLabel="Editar Energia Atual"
                    title="Editar Energia Atual (digite um número ou use +, -, * como: +20, -15, *2)"
                  />{" "}
                  /{" "}
                  <MestreStatInput
                    value={state.pe.max}
                    className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                    onSave={(val) => updateStat("pe", "max", val)}
                    placeholder="Max PE"
                    ariaLabel="Editar Energia Máxima"
                    title="Editar Energia Máxima"
                  />
                </span>
              </div>
            </>
          )}

          {/* Modo Real L: Apenas barra de SM (Sanidade Mental) */}
          {isRlMode && (
            <>
              <div className="bar-wrapper mt-2 sm:mt-2.5">
                <div
                  className="bar-fill sm-fill"
                  style={{ width: `${smPercent}%` }}
                  title={`Sanidade Mental: ${state.sm.current}/${state.sm.max}`}
                ></div>
              </div>
              <div className="status-inputs">
                <span title="Sanidade Mental">
                  SM:{" "}
                  <MestreStatInput
                    value={state.sm.current}
                    className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                    onSave={(val) => updateStat("sm", "current", val)}
                    ariaLabel="Editar Sanidade Atual"
                    title="Editar Sanidade Atual (digite um número ou use +, -, * como: +20, -15, *2)"
                  />{" "}
                  /{" "}
                  <MestreStatInput
                    value={state.sm.max}
                    className="w-12 bg-transparent border-none text-white text-center font-bold font-mono outline-none"
                    onSave={(val) => updateStat("sm", "max", val)}
                    placeholder="Max SM"
                    ariaLabel="Editar Sanidade Máxima"
                    title="Editar Sanidade Máxima"
                  />
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const handleRollAllInitiatives = () => {
    const syncedExtras = extraFichas
      .filter((f) => f.synchronized)
      .map((f) => ({
        id: `EXTRA_FICHA_${f.id}`,
        variables: f.variables || {},
      }));
    const combined = [...players, ...syncedExtras];
    const newInits: Record<string, number> = {};
    combined.forEach((p) => {
      const roll = Math.floor(Math.random() * 20) + 1;
      newInits[p.id] = roll;
    });
    setInitiatives((prev) => ({ ...prev, ...newInits }));
  };

  const handleClearChatHistory = () => {
    setShowClearChatModal(true);
  };

  const confirmClearChatHistory = async () => {
    setShowClearChatModal(false);
    try {
      const currentRoom =
        localStorage.getItem("demologia_current_room_id") || "mesa_principal";
      await clearMessages(currentRoom, isOnline);
    } catch (err) {
      console.error("Erro ao limpar histórico do chat:", err);
    }
  };

  const handleApplyGameMode = async (target: "all" | string, _newMode: GameMode) => {
    // Modo Demologia é proibido no Carnamal: força sempre Real L ("rl")
    const enforcedMode: GameMode = "rl";
    const updatedConfig: GameModeConfig = {
      globalMode: enforcedMode,
      playerModes: {},
    };

    setGameModeConfig(updatedConfig);
    try {
      localStorage.setItem("demologia_game_mode_config", JSON.stringify(updatedConfig));
    } catch {}

    try {
      await supabase.from("players").upsert({
        id: "MASTER_STATE",
        data: {
          modeConfig: updatedConfig,
        },
        updated_at: new Date().toISOString(),
      });
    } catch (err) {
      console.warn("Erro ao sincronizar MASTER_STATE com o novo modo:", err);
    }

    if (target !== "all") {
      try {
        const targetPlayer = players.find((p) => p.id === target);
        if (targetPlayer) {
          const currentData = targetPlayer.data || targetPlayer;
          await supabase.from("players").update({
            data: { ...currentData, mode: enforcedMode },
          }).eq("id", target);
        }
      } catch (err) {
        console.warn("Erro ao atualizar modo individual no Supabase:", err);
      }
    }

    try {
      globalChannelRef.current?.send({
        type: "broadcast",
        event: "mode_update",
        payload: updatedConfig,
      });
    } catch (err) {
      console.warn("Erro no broadcast de mode_update:", err);
    }
  };

  const handleTogglePlayerMode = (playerId: string) => {
    // Modo Demologia é proibido no Carnamal: mantém em Real L
    handleApplyGameMode(playerId, "rl");
  };

  return (
    <div id="app" className="relative min-h-screen">
      {!ostAudioAccepted && (
        <button
          type="button"
          onClick={handleUnlockOstAudio}
          onTouchStart={handleUnlockOstAudio}
          onPointerDown={handleUnlockOstAudio}
          aria-label="Ativar sincronização sonora da mesa"
          className="fixed inset-0 z-[9998] w-full h-[100dvh] bg-transparent border-none outline-none opacity-0 cursor-default select-none touch-manipulation"
        />
      )}
      <div 
        id="app-bg"
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          ...(customStyle.backgroundUrl
            ? {
                backgroundImage: isVideoBackground(customStyle.backgroundUrl)
                  ? "none"
                  : customStyle.backgroundFade !== undefined
                    ? `linear-gradient(rgba(0,0,0,${customStyle.backgroundFade / 100}), rgba(0,0,0,${customStyle.backgroundFade / 100})), url(${customStyle.backgroundUrl})`
                    : `url(${customStyle.backgroundUrl})`,
                backgroundSize: "cover",
                backgroundPosition: "center",
                transition: `background-image 0.5s ease-in-out, transform ${cutsceneState?.active ? (cutsceneState.duration || 6) + 's ease-out' : '1s ease-out'}`,
              }
            : {
                backgroundImage: `url('/carnamal_bg.svg')`,
                backgroundSize: "100% 100%",
                backgroundPosition: "center",
                backgroundRepeat: "no-repeat",
                backgroundColor: '#1a0c0a',
                transition: `background-image 0.5s ease-in-out, transform ${cutsceneState?.active ? (cutsceneState.duration || 6) + 's ease-out' : '1s ease-out'}`,
              }),
          transform: cutsceneState?.active ? `scale(${cutsceneState.zoom || 1}) translateZ(0)` : 'translateZ(0)',
          willChange: 'transform',
          backfaceVisibility: 'hidden',
        }}
      />
      {supabaseConfigError && (
        <div className="fixed inset-0 modal-backdrop-blur z-[9999] flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#111]/95 border-2 border-blood-red/60 rounded-none max-w-2xl w-full p-6 md:p-8 shadow-[0_0_50px_rgba(255,0,0,0.3)] relative my-8 animate-sheet-up">
            <button
              onClick={() => setSupabaseConfigError(null)}
              className="absolute top-4 right-4 text-gray-500 hover:text-white bg-white/5 hover:bg-white/10 p-2 rounded-full transition-all cursor-pointer"
              title="Fechar Aviso (Usar Modo Local)"
            >
              <X size={20} />
            </button>
            
            <div className="flex items-center gap-4 border-b border-blood-red/20 pb-4 mb-6">
              <div className="p-3 bg-blood-red/10 border border-blood-red/30 rounded-none text-blood-red animate-pulse">
                <Cloud size={32} />
              </div>
              <div>
                <h2 className="text-xl md:text-2xl font-black text-white uppercase tracking-wider">
                  Configuração ou Chave Supabase Inválida
                </h2>
                <p className="text-xs text-blood-red/85 font-mono mt-1">
                  {supabaseConfigError}
                </p>
              </div>
            </div>

            <div className="space-y-6 text-gray-300 text-sm leading-relaxed max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
              <p>
                O aplicativo detectou que a conexão com o banco de dados do Supabase falhou (por exemplo: erro <strong>Invalid API key</strong>, chaves expiradas ou permissões do PostgreSQL pendentes). Para que a sincronização funcione em tempo real com o mestre, os jogadores e as músicas em múltiplos dispositivos, realize o passo a passo a seguir:
              </p>

              <div className="bg-yellow-500/10 border border-yellow-500/20 p-4 rounded-none">
                <h3 className="font-bold text-yellow-400 uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></span>
                  🚨 CRÍTICO: Criar Tabela e Configurar SQL no Supabase
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed mb-2">
                  Como você está usando um novo projeto do Supabase (ou mudou de servidor), é <strong>absolutamente necessário</strong> criar o banco de dados e as políticas de acesso. Caso contrário, você receberá erro de permissão ou tabela inexistente ("relation players does not exist"):
                </p>
                <ol className="mb-3 space-y-2 list-decimal list-inside text-xs text-gray-400">
                  <li>No painel do seu projeto Supabase, acesse a guia <strong>SQL Editor</strong> no menu lateral esquerdo.</li>
                  <li>Clique em <strong>New Query</strong> (Nova Consulta).</li>
                  <li>Copie e cole todo o código SQL abaixo no painel:</li>
                </ol>
                <div className="relative group mt-2 mb-3">
                  <pre className="text-[10px] text-gray-300 font-mono bg-black/60 p-3 rounded-none border border-[#222] overflow-x-auto max-h-[220px] whitespace-pre select-all">
{`-- 1. Tabela principal (fichas, chat, grid, caderno e estado do mestre)
CREATE TABLE IF NOT EXISTS public.players (
    id TEXT PRIMARY KEY,
    data JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabelas do Sistema Sincronizado de Música (OST)
CREATE TABLE IF NOT EXISTS public.playback_state (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id TEXT NOT NULL UNIQUE,
    track_url TEXT,
    started_at TIMESTAMPTZ,
    is_playing BOOLEAN NOT NULL DEFAULT false,
    paused_position FLOAT NOT NULL DEFAULT 0,
    volume FLOAT NOT NULL DEFAULT 1.0,
    loop BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tracks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    source TEXT NOT NULL CHECK (source IN ('upload', 'link')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Função RPC de relógio do servidor
CREATE OR REPLACE FUNCTION public.server_now()
RETURNS TIMESTAMPTZ LANGUAGE sql STABLE AS $$
    SELECT clock_timestamp();
$$;

-- 4. Habilitar RLS e Políticas Públicas
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playback_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "allow_all_players" ON public.players;
CREATE POLICY "allow_all_players" ON public.players FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_playback_state" ON public.playback_state;
CREATE POLICY "allow_all_playback_state" ON public.playback_state FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "allow_all_tracks" ON public.tracks;
CREATE POLICY "allow_all_tracks" ON public.tracks FOR ALL USING (true) WITH CHECK (true);

GRANT ALL ON TABLE public.players TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.playback_state TO anon, authenticated, service_role;
GRANT ALL ON TABLE public.tracks TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.server_now() TO anon, authenticated, service_role;

-- 5. Bucket Público de Áudio (Storage)
INSERT INTO storage.buckets (id, name, public)
VALUES ('audio-tracks', 'audio-tracks', true)
ON CONFLICT (id) DO UPDATE SET public = true;`}
                  </pre>
                </div>
                <ol start={4} className="space-y-2 list-decimal list-inside text-xs text-gray-400">
                  <li>Clique no botão azul <strong>Run</strong> (no canto inferior direito ou use Ctrl+Enter/Cmd+Enter) para executar o código.</li>
                  <li>Pronto! O erro de permissão sumirá instantaneamente no Vercel e aqui no visualizador.</li>
                </ol>
              </div>

              <div className="bg-black/40 border border-[#333] p-4 rounded-none">
                <h3 className="font-bold text-white uppercase tracking-wider text-xs mb-3 flex items-center gap-2">
                  <span className="w-2 h-2 bg-blood-red rounded-full"></span>
                  Como Obter as Chaves no Supabase (Passo a Passo)
                </h3>
                <ol className="space-y-3 list-decimal list-inside text-xs text-gray-400">
                  <li>
                    Acesse o painel do seu projeto no Supabase em <a href="https://supabase.com" target="_blank" rel="noopener noreferrer" className="text-blood-red hover:underline font-semibold">supabase.com</a>.
                  </li>
                  <li>
                    Selecione seu projeto. No menu lateral esquerdo, clique no ícone de engrenagem <strong>(Settings / Configurações)</strong> e depois em <strong>API</strong>.
                  </li>
                  <li>
                    Na parte superior, você encontrará a seção <strong>Project API keys</strong> e <strong>Project URL</strong>.
                  </li>
                  <li>
                    Copie o valor de <strong>Project URL</strong> (ex: <code className="text-gray-300 font-mono bg-[#222] px-1 py-0.5 rounded-none">https://xxxx.supabase.co</code>) e adicione no painel lateral do AI Studio nos segredos (Secrets) com o nome:
                    <div className="mt-1 font-mono text-white bg-black/60 p-2 rounded-none border border-[#222] break-all select-all">
                      VITE_SUPABASE_URL
                    </div>
                  </li>
                  <li>
                    Copie a chave <strong>anon / public key</strong> (ex: <code className="text-gray-300 font-mono bg-[#222] px-1.5 py-0.5 rounded-none">eyJhbGciOi...</code>) e adicione no painel de segredos do AI Studio com o nome:
                    <div className="mt-1 font-mono text-white bg-black/60 p-2 rounded-none border border-[#222] break-all select-all">
                      VITE_SUPABASE_PUBLIC_ANON_KEY
                    </div>
                  </li>
                </ol>
              </div>

              <div className="bg-blood-red/5 border border-blood-red/20 p-4 rounded-none">
                <h3 className="font-bold text-white uppercase tracking-wider text-xs mb-2 flex items-center gap-2">
                  <span className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></span>
                  Como Criar/Mudar para um Servidor mais Perto (São Paulo)
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Criar o projeto em um servidor em São Paulo diminui drasticamente a latência e deixa as rolagens e atualizações de vida e energia instantâneas no Brasil:
                </p>
                <ol className="mt-2 space-y-2 list-decimal list-inside text-xs text-gray-400">
                  <li>Crie um novo projeto no site do Supabase clicando em <strong>New Project</strong>.</li>
                  <li>Na tela de criação, configure o nome, senha do banco, e na opção de <strong>Region</strong> escolha <strong>São Paulo (sa-east-1)</strong>.</li>
                  <li>Aguarde cerca de 2 minutos para o servidor iniciar.</li>
                  <li>Vá em <strong>Settings &gt; API</strong>, copie a nova URL e chave anônima, e substitua as anteriores nos segredos do AI Studio / Vercel.</li>
                </ol>
              </div>

              <div className="bg-[#1A1A1A] p-4 rounded-none border border-[#333]">
                <h3 className="font-bold text-white uppercase tracking-wider text-xs mb-2">
                  Onde Configuro as Chaves no Vercel ou AI Studio?
                </h3>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Para o Vercel: adicione as Environment Variables chamadas <strong>VITE_SUPABASE_URL</strong> e <strong>VITE_SUPABASE_PUBLIC_ANON_KEY</strong> nas configurações do projeto na dashboard da Vercel e faça um novo Deploy. No AI Studio, configure no menu lateral/superior em Secrets.
                </p>
              </div>
            </div>

            <div className="mt-8 pt-4 border-t border-[#222] flex flex-col sm:flex-row gap-3 justify-end items-center">
              <span className="text-[10px] text-gray-500 font-mono text-center sm:text-left">
                Suas fichas e dados serão salvos somente no navegador enquanto usar sem Supabase.
              </span>
              <button
                onClick={() => setSupabaseConfigError(null)}
                className="w-full sm:w-auto bg-blood-red hover:bg-red-700 text-white font-bold uppercase tracking-widest text-[10px] px-6 py-2.5 rounded-none transition-colors cursor-pointer"
              >
                Entendi, Usar Offline
              </button>
            </div>
          </div>
        </div>
      )}
      {isVideoBackground(customStyle.backgroundUrl) && (
        <div 
          className="fixed inset-0 z-[-10] w-full h-full pointer-events-none overflow-hidden bg-black object-cover"
          style={{
             transform: cutsceneState?.active ? `scale(${cutsceneState.zoom || 1})` : 'scale(1)',
             transition: cutsceneState?.active ? `transform ${cutsceneState.duration || 6}s ease-out` : 'transform 1s ease-out'
          }}
        >
          <video
            src={customStyle.backgroundUrl}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
            onEnded={() => {
              setCustomStyle((prev: any) => ({ ...prev, backgroundUrl: null }));
            }}
          />
          {customStyle.backgroundFade !== undefined && (
            <div
              className="absolute inset-0 transition-opacity duration-500"
              style={{
                backgroundColor: `rgba(0,0,0,${customStyle.backgroundFade / 100})`,
              }}
            />
          )}
        </div>
      )}
      
      {/* Fade Block Overlay */}
      {fadeBlockState !== null && (
        <div 
          className={`fixed inset-0 pointer-events-none transition-all ${fadeBlockState.layer === 'Tela' ? 'z-[999]' : 'z-[5]'}`}
          style={{
             backgroundColor: `rgba(0, 0, 0, ${fadeBlockState.active ? fadeBlockState.opacityEnd : fadeBlockState.opacityStart})`,
             transitionDuration: `${fadeBlockState.duration || 1}s`,
             transitionTimingFunction: fadeBlockState.fadeStyle === 'Exponencial' ? 'cubic-bezier(0.87, 0, 0.13, 1)' : fadeBlockState.fadeStyle === 'Quad' ? 'cubic-bezier(0.45, 0, 0.55, 1)' : 'linear',
          }}
        />
      )}

      {/* Cinematic Overlay */}
      <div className={`fixed inset-0 pointer-events-none flex flex-col justify-center items-center z-[500] transition-opacity duration-1000 ${cutsceneState?.active ? 'opacity-100' : 'opacity-0'}`}>
         {/* Cinematic Bars */}
         {cutsceneState?.bars && (
            <>
               <div className="absolute top-0 left-0 right-0 bg-black/95 transition-all duration-[2000ms]" style={{ height: cutsceneState?.active ? '15vh' : '0vh' }}></div>
               <div className="absolute bottom-0 left-0 right-0 bg-black/95 transition-all duration-[2000ms]" style={{ height: cutsceneState?.active ? '15vh' : '0vh' }}></div>
            </>
         )}
         {/* Title Display */}
         {(cutsceneState?.title || cutsceneState?.subtitle) && (
            <div className={`text-center drop-shadow-[0_0_20px_rgba(0,0,0,1)] max-w-4xl px-6 flex flex-col gap-4 ${cutsceneState?.fontFamily || 'font-archivo'}`}>
              {cutsceneState.title && (
                 <TypewriterText 
                    className={`text-5xl md:text-7xl lg:text-8xl font-black uppercase tracking-[0.1em] md:tracking-[0.2em] leading-none ${cutsceneState?.textShadow !== false ? '[text-shadow:4px_4px_0px_#000]' : ''}`} 
                    style={{ color: cutsceneState.textColor || '#FFFFFF' }}
                    text={cutsceneState.title}
                 />
              )}
              {cutsceneState.subtitle && (
                 <TypewriterText
                    className={`text-sm md:text-base lg:text-xl uppercase font-bold tracking-[0.3em] ${!cutsceneState?.fontFamily ? 'font-mono' : ''} ${cutsceneState?.textShadow !== false ? '[text-shadow:2px_2px_0px_#000]' : ''}`} 
                    style={{ color: cutsceneState.subtitleColor || (cutsceneState.textColor ? `${cutsceneState.textColor}aa` : '#ef4444') }}
                    text={cutsceneState.subtitle}
                    speed={30}
                 />
              )}
            </div>
         )}
      </div>

      <div className={`w-full min-h-[100dvh] transition-opacity duration-700 ${cutsceneState?.active ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>

      {showUpdateLog && (
        <div
          className="fixed inset-0 modal-backdrop-blur z-[250] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowUpdateLog(false)}
        >
          <div
            className="bg-[#0e0e12]/95 border-t sm:border border-[#26262e] rounded-none p-5 sm:p-8 shadow-[0_24px_60px_rgba(0,0,0,0.85)] max-w-xl w-full relative overflow-hidden animate-sheet-up"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[3px] w-full bg-[var(--op-red)] absolute top-0 left-0" />
            <div className="sm:hidden flex justify-center pb-3">
              <div className="w-10 h-1 bg-[#32323e] rounded-none" />
            </div>
            <button
              onClick={() => setShowUpdateLog(false)}
              className="absolute top-3 right-3 min-w-[44px] min-h-[44px] flex items-center justify-center text-[#686872] hover:text-white hover:bg-white/[0.06] rounded-none transition-colors cursor-pointer touch-manipulation"
              aria-label="Fechar changelog"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono uppercase font-bold tracking-widest text-[var(--op-red-bright)]">
                Histórico de Atualizações
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-[#dedede] uppercase tracking-wider font-mono mb-4 pr-10">
              Registro de Versão // Sistema
            </h2>

            <ul className="text-xs font-mono text-[#9a9aa4] list-none space-y-3 border-t border-[#1c1c24] pt-4">
              <li className="flex items-start gap-2">
                <span className="text-emerald-400 font-bold shrink-0">[+]</span>
                <span>
                  <strong className="text-white">Design System Quadrado & Moderno:</strong> Interface reestruturada com bordas sólidas, navegação YouTube drawer fluida e paleta oficial.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-blue-400 font-bold shrink-0">[+]</span>
                <span>
                  <strong className="text-white">Painel Linear de OSTs:</strong> Lista organizada de trilhas sonoras com fader preciso, status em tempo real e controle de upload seguro.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-purple-400 font-bold shrink-0">[+]</span>
                <span>
                  <strong className="text-white">Fichas Extras & Nuvem:</strong> Gerenciamento tático de NPCs e ameaças paranormais integrado ao combate e iniciativas.
                </span>
              </li>
            </ul>

            <div className="mt-6 pt-4 border-t border-[#181820] flex justify-end">
              <button
                type="button"
                onClick={() => setShowUpdateLog(false)}
                className="w-full sm:w-auto min-h-[44px] bg-[#16161c] hover:bg-[#202028] border border-[#2b2b34] hover:border-[#40404e] text-white font-mono text-xs uppercase tracking-wider py-2.5 px-6 rounded-none transition-colors cursor-pointer touch-manipulation"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      <PasswordAuthModal
        isOpen={showPasswordModal}
        onClose={() => {
          setShowPasswordModal(false);
          setStayOnFichaAfterAuth(false);
          setPasswordInput("");
          setPasswordError(false);
        }}
        onSuccess={() => {
          setIsMestreAuth(true);
          setShowPasswordModal(false);
          if (!stayOnFichaAfterAuth) {
            setCurrentPage("mestre");
          }
          setStayOnFichaAfterAuth(false);
          setPasswordInput("");
        }}
      />

      <ModeTransitionEffect activeMode={activeMode} />

      <MasterGameModeModal
        isOpen={showModeModal}
        onClose={() => setShowModeModal(false)}
        currentGlobalMode={gameModeConfig.globalMode || "demologia"}
        playerModes={gameModeConfig.playerModes || {}}
        players={players}
        onApplyMode={handleApplyGameMode}
      />

      {playerToKick && (
        <div
          className="fixed inset-0 modal-backdrop-blur z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPlayerToKick(null)}
        >
          <div
            className="bg-[#0e0e12]/95 border-t sm:border border-[#26262e] rounded-none p-5 sm:p-8 max-w-sm w-full relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)] animate-sheet-up"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[3px] w-full bg-red-600 absolute top-0 left-0" />
            <div className="sm:hidden flex justify-center pb-3">
              <div className="w-10 h-1 bg-[#32323e] rounded-none" />
            </div>
            <h2 className="text-base font-bold text-white uppercase tracking-wider font-mono mb-2">
              Confirmar Desconexão
            </h2>
            <p className="text-xs text-[#8c8c96] font-mono leading-relaxed mb-6 border-b border-[#1c1c24] pb-4">
              Deseja desconectar a ficha de{" "}
              <strong className="text-white uppercase font-bold">
                {playerToKick.name}
              </strong>{" "}
              da sessão atual? A ficha poderá se reconectar caso o jogador clique em Conectar.
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setPlayerToKick(null)}
                className="flex-1 min-h-[44px] bg-[#16161f] hover:bg-[#222230] active:scale-95 border border-[#2c2c38] text-gray-300 hover:text-white font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-3 rounded-none transition-all cursor-pointer text-center touch-manipulation"
              >
                Não
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = playerToKick.id;
                  setPlayerToKick(null);
                  await supabase.from("players").delete().eq("id", id);
                }}
                className="flex-1 min-h-[44px] bg-blood-red hover:bg-red-700 active:scale-95 border border-blood-red text-white font-mono text-xs uppercase tracking-wider font-bold py-2.5 px-3 rounded-none transition-all shadow-[0_0_15px_rgba(143,23,28,0.4)] cursor-pointer text-center touch-manipulation"
              >
                Sim
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearChatModal && (
        <div
          className="fixed inset-0 modal-backdrop-blur z-[300] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowClearChatModal(false)}
        >
          <div
            className="bg-[#0e0e12]/95 border-t sm:border border-[#26262e] rounded-none p-5 sm:p-6 max-w-sm w-full relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.85)] animate-sheet-up"
            style={{ paddingBottom: "max(1.25rem, env(safe-area-inset-bottom, 1.25rem))" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[2px] w-full bg-blood-red absolute top-0 left-0" />
            <div className="sm:hidden flex justify-center pb-3">
              <div className="w-10 h-1 bg-[#32323e] rounded-none" />
            </div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider font-mono mb-2">
              Apagar Histórico do Chat?
            </h2>
            <p className="text-xs text-[#8c8c96] font-mono leading-relaxed mb-5 border-b border-[#1c1c24] pb-3.5">
              Deseja limpar todas as mensagens do Chat da Mesa para todos os jogadores?
            </p>

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowClearChatModal(false)}
                className="flex-1 min-h-[44px] bg-[#16161f] hover:bg-[#222230] active:scale-95 border border-[#2c2c38] text-gray-300 hover:text-white font-mono text-xs font-bold uppercase tracking-wider py-2.5 px-3 rounded-none transition-all cursor-pointer text-center touch-manipulation"
              >
                Não
              </button>
              <button
                type="button"
                onClick={confirmClearChatHistory}
                className="flex-1 min-h-[44px] bg-blood-red hover:bg-red-700 active:scale-95 border border-blood-red text-white font-mono text-xs uppercase tracking-wider font-bold py-2.5 px-3 rounded-none transition-all shadow-[0_0_15px_rgba(143,23,28,0.4)] cursor-pointer text-center touch-manipulation"
              >
                Sim
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row min-h-[100dvh] w-full">
        <NavigationSidebar
          currentPage={currentPage}
          setCurrentPage={setCurrentPage}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          isMestreAuth={isMestreAuth}
          setShowPasswordModal={setShowPasswordModal}
          setActiveFichaId={setActiveFichaId}
          setShowUpdateLog={setShowUpdateLog}
          gameMode={activeMode}
          onOpenModeModal={isMestreAuth ? () => setShowModeModal(true) : undefined}
          isOnline={isOnline}
          handoutsBadgeCount={!isMestreAuth ? unreadHandoutsCount : 0}
        />

      <main className="flex-1 min-w-0 w-full transition-all min-h-[100dvh] relative z-10 flex flex-col">
        {/* Botão do menu somente quando fora de Mestre e Caderno (rola junto com o topo para não ficar na frente das informações) */}
        {currentPage !== "caderno" && currentPage !== "mestre" && (
          <button
            type="button"
            onClick={() => setMenuOpen(!menuOpen)}
            style={{ top: "max(0.75rem, env(safe-area-inset-top, 0.75rem))" }}
            className={`lg:hidden absolute left-3 z-40 w-10 h-10 flex items-center justify-center transition-all duration-150 ease-out active:scale-95 cursor-pointer shadow-md rounded-none touch-manipulation ${
              isRlMode
                ? "bg-[#1a090c]/95 hover:bg-[#2a0e13] active:bg-[#381218] text-[#ff8085] hover:text-white border border-[#b52a30]/50"
                : "bg-[#111116]/95 hover:bg-[#1c1c24] active:bg-[#252530] text-[#dedede] hover:text-white border border-[#24242e]"
            }`}
            aria-label="Abrir menu de navegação"
            title="Menu"
          >
            <Menu size={19} />
          </button>
        )}

        {(currentPage === "ficha" || currentPage === "ficha_extra") && (
        <div className="home-sheet-container animate-tab-fade max-w-7xl mx-auto w-full pt-14 lg:pt-6 pb-32 sm:pb-28 lg:pb-20 px-2.5 sm:px-4 lg:px-6 flex flex-col lg:flex-row gap-3.5 sm:gap-4 lg:gap-6 xl:gap-8 items-start">
          
          {/* Left Column: HUD, Variables, Skills */}
          <div className="flex-1 min-w-0 w-full flex flex-col gap-3.5 sm:gap-4 lg:gap-6">
            <div className="hud-wrapper-box">
              {renderHud()}
            </div>

            <div className="section">
              <div className="section-title">Status e Atributos</div>
              <div className="var-list flex flex-col gap-2.5">
                {Object.entries(state.variables).map(([key, value]) => {
                  const upperKey = key.trim().toUpperCase();
                  const isStandard = ["VIT", "SAN", "FS", "MT"].includes(upperKey);
                  const isDiceStat = ["FS", "MT"].includes(upperKey);

                  const statLabels: Record<string, { title: string; desc: string }> = {
                    VIT: { title: "Vitalidade", desc: "Define Vida Máxima (20 + VIT × 6)" },
                    SAN: { title: "Sanidade", desc: "Define Sanidade Máxima (30 + SAN × 4)" },
                    FS: { title: "Físico", desc: "Dado padrão de atributos e ações físicas (1d4 a 1d20)" },
                    MT: { title: "Mental", desc: "Dado padrão de intelecto e ações mentais (1d4 a 1d20)" },
                  };

                  const info = statLabels[upperKey] || {
                    title: "Variável Adicional",
                    desc: "Atributo customizado do personagem",
                  };

                  // Coleta modificadores ativos de Perícias para FS (Físico) e MT (Mental)
                  const activePericiaMods = isDiceStat
                    ? normalizePericias(state.pericias)
                        .filter((p) => p.active)
                        .flatMap((p) => {
                          const items: { label: string; type: "buff" | "debuff" }[] = [];
                          const b = upperKey === "FS" ? p.fsBuff : p.mtBuff;
                          const d = upperKey === "FS" ? p.fsDebuff : p.mtDebuff;
                          if (b) items.push({ label: `+${b.toUpperCase()} (${p.name})`, type: "buff" });
                          if (d) items.push({ label: `-${d.toUpperCase()} (${p.name})`, type: "debuff" });
                          return items;
                        })
                    : [];

                  return (
                    <div
                      key={key}
                      className="var-row flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 sm:px-4 sm:py-2.5 bg-[#121118]/85 hover:bg-[#18141d] border border-[#2b2530] hover:border-[#8f171c]/60 rounded-none transition-all shadow-[0_4px_12px_rgba(0,0,0,0.35)]"
                    >
                      {/* Lado Esquerdo: Tag do Status e Título/Descrição */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="px-2.5 py-1 bg-[#1a0b0e] border border-[#8f171c] text-white font-mono font-bold text-xs uppercase tracking-wider shrink-0 shadow-[0_0_8px_rgba(143,23,28,0.3)]">
                          {upperKey}
                        </div>

                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isStandard ? (
                              <span className="text-white font-bold text-xs sm:text-sm uppercase tracking-wide truncate">
                                {info.title}
                              </span>
                            ) : (
                              <input
                                type="text"
                                defaultValue={key}
                                onBlur={(e) => renameVariable(key, e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                                className="bg-transparent text-white font-bold outline-none border-b border-dashed border-white/20 focus:border-[#ef4444] text-xs sm:text-sm uppercase tracking-wide max-w-[140px]"
                                placeholder="NOME"
                              />
                            )}
                            {isStandard && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.2 bg-[#8f171c]/20 border border-[#8f171c]/40 text-[#ff8085] shrink-0">
                                Padrão
                              </span>
                            )}
                            {activePericiaMods.map((mod, mIdx) => (
                              <span
                                key={mIdx}
                                className={`text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 border shrink-0 ${
                                  mod.type === "buff"
                                    ? "bg-emerald-950/50 border-emerald-500/50 text-emerald-300"
                                    : "bg-red-950/50 border-red-500/50 text-red-300"
                                }`}
                              >
                                {mod.label}
                              </span>
                            ))}
                          </div>
                          <span className="text-[10px] sm:text-[11px] text-[#8e8d9a] font-mono leading-tight truncate">
                            {info.desc}
                          </span>
                        </div>
                      </div>

                      {/* Lado Direito: Controles (Dado/Rolar para FS e MT, ou Valor Numérico para VIT e SAN) */}
                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1.5 sm:pt-0 border-t sm:border-t-0 border-white/5">
                        {isDiceStat ? (
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] sm:text-[11px] font-mono text-[#a5a4b2] uppercase font-bold">
                              Dado:
                            </label>
                            <select
                              value={String(value || "1d4").toLowerCase()}
                              onChange={(e) => updateVariable(key, e.target.value)}
                              className="h-8 bg-[#09080c] text-white font-mono font-bold text-xs px-2.5 border border-[#3e1f25] focus:border-[#ef4444] rounded-none outline-none cursor-pointer"
                              aria-label={`Dado de ${key}`}
                            >
                              {DICE_OPTIONS.map((d) => (
                                <option key={d} value={d} className="bg-[#121118] text-white font-mono">
                                  {d.toUpperCase()}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                handleRollStatDie(
                                  upperKey,
                                  info.title || upperKey,
                                  String(value || "1d4"),
                                )
                              }
                              className="h-8 flex items-center gap-1.5 px-3 bg-[#8f171c]/30 hover:bg-[#8f171c] active:scale-95 text-[#ff8c92] hover:text-white border border-[#8f171c]/70 font-mono text-xs font-bold uppercase tracking-wider rounded-none cursor-pointer transition-all shadow-sm touch-manipulation"
                              title={`Rolar ${info.title || upperKey} (${String(value || "1d4").toUpperCase()})`}
                            >
                              <Dices size={13} />
                              <span>Rolar</span>
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] sm:text-[11px] font-mono text-[#a5a4b2] uppercase font-bold">
                              Valor:
                            </label>
                            <MestreStatInput
                              value={typeof value === "number" ? value : Number(value) || 0}
                              onSave={(val) => updateVariable(key, val)}
                              className="w-14 h-8 bg-[#09080c] text-center text-white font-mono font-bold text-xs border border-[#3e1f25] focus:border-[#ef4444] rounded-none outline-none"
                            />
                            {!isStandard && (
                              <button
                                type="button"
                                className="w-8 h-8 flex items-center justify-center bg-transparent hover:bg-red-950/40 text-gray-400 hover:text-red-400 border border-transparent hover:border-red-900/50 rounded-none cursor-pointer transition-colors"
                                onClick={() => removeVariable(key)}
                                title={`Remover ${key}`}
                              >
                                <X size={14} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button className="btn-add mt-3" onClick={addVariable}>
                + ADICIONAR STATUS
              </button>
            </div>

            {/* No Modo IRL (isRlMode), o Sistema de Perícias fica no lugar dos Tributos */}
            {isRlMode && (
              <div className="section">
                <div className="section-title">
                  Perícias
                </div>

                <div className="flex flex-col gap-3">
                  {normalizePericias(state.pericias).length === 0 ? (
                    <div className="p-4 bg-[#0e0c12]/80 border border-dashed border-[#332630] text-center text-xs font-mono text-[#8e8d9a]">
                      Nenhuma perícia atribuída pelo Mestre.
                    </div>
                  ) : (
                    normalizePericias(state.pericias).map((pericia) => {
                      const isEditingThis =
                        isMestreAuth && editingPericiaId === pericia.id;
                      const hasMods =
                        Boolean(pericia.fsBuff) ||
                        Boolean(pericia.fsDebuff) ||
                        Boolean(pericia.mtBuff) ||
                        Boolean(pericia.mtDebuff);

                      return (
                        <div key={pericia.id} className="flex flex-col">
                          {/* Barra da Perícia (no estilo Tributo / Toggle) */}
                          <div
                            onClick={() => togglePericia(pericia.id)}
                            style={
                              pericia.active
                                ? {
                                    background:
                                      "linear-gradient(135deg, #520917 0%, #8a112e 50%, #a8143c 80%, #5c0b1d 100%)",
                                    boxShadow:
                                      "0 8px 24px rgba(168, 20, 60, 0.35), inset 0 1px 0 rgba(255,255,255,0.2)",
                                  }
                                : {
                                    background:
                                      "linear-gradient(135deg, #141118 0%, #1c1622 60%, #131017 100%)",
                                  }
                            }
                            className={`relative p-3.5 sm:p-4 border transition-all cursor-pointer select-none ${
                              pericia.active
                                ? "border-[#ff6b8b]/70 text-white"
                                : "border-[#2e2633] hover:border-[#5e3244] text-[#d4d2dc]"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className="font-mono font-extrabold text-sm sm:text-base uppercase tracking-wider text-white"
                                    style={{
                                      textShadow: "1px 1px 0 #000, 0 2px 6px rgba(0,0,0,0.85)",
                                    }}
                                  >
                                    {pericia.name || "Perícia"}
                                  </span>
                                </div>

                                <p className="mt-1.5 text-xs sm:text-[13px] text-white/90 font-medium leading-snug">
                                  "{pericia.desc || "Sem descrição definida"}"
                                </p>

                                {/* Badges de Buffs e Debuffs em Dados */}
                                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                  {pericia.fsBuff && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-950/85 border border-emerald-400/70 text-emerald-300">
                                      Físico (FS): +{pericia.fsBuff.toUpperCase()}
                                    </span>
                                  )}
                                  {pericia.fsDebuff && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-red-950/85 border border-red-400/70 text-red-300">
                                      Físico (FS): -{pericia.fsDebuff.toUpperCase()}
                                    </span>
                                  )}
                                  {pericia.mtBuff && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-950/85 border border-emerald-400/70 text-emerald-300">
                                      Mental (MT): +{pericia.mtBuff.toUpperCase()}
                                    </span>
                                  )}
                                  {pericia.mtDebuff && (
                                    <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider bg-red-950/85 border border-red-400/70 text-red-300">
                                      Mental (MT): -{pericia.mtDebuff.toUpperCase()}
                                    </span>
                                  )}
                                  {!hasMods && (
                                    <span className="text-[10px] font-mono text-white/50 italic">
                                      Sem modificadores de dados configurados
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Controles Laterais: Switch visual + Botão Editar (somente Mestre) */}
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    togglePericia(pericia.id);
                                  }}
                                  aria-pressed={pericia.active}
                                  title={
                                    pericia.active
                                      ? "Desligar Perícia"
                                      : "Ligar Perícia"
                                  }
                                  className={`w-12 h-6 flex items-center p-0.5 border transition-colors cursor-pointer ${
                                    pericia.active
                                      ? "bg-emerald-900/90 border-emerald-400 justify-end"
                                      : "bg-[#09080c] border-[#3d3546] justify-start"
                                  }`}
                                >
                                  <span
                                    className={`w-4 h-4 transition-transform ${
                                      pericia.active
                                        ? "bg-emerald-300 shadow-[0_0_8px_#6ee7b7]"
                                        : "bg-[#6c6675]"
                                    }`}
                                  />
                                </button>

                                {(isMestreAuth || activeFichaId !== "main") && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setEditingPericiaId(
                                        isEditingThis ? null : pericia.id,
                                      );
                                    }}
                                    className="w-8 h-8 flex items-center justify-center bg-black/50 hover:bg-black/80 text-white/80 hover:text-white border border-white/20 cursor-pointer transition-colors"
                                    title="Editar Perícia (Mestre)"
                                  >
                                    <Edit2 size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Painel de Edição Exclusivo do Mestre */}
                          {isEditingThis && (
                            <div className="bg-[#0e0c13] border-x border-b border-[#8f171c]/70 p-3.5 space-y-3">
                              <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#ff8085]">
                                  Configuração da Perícia (Mestre)
                                </span>
                                <span className="text-[10px] font-mono text-gray-400">
                                  Dados: 1D4 a 1D20
                                </span>
                              </div>

                              <div>
                                <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                                  Nome da Perícia
                                </label>
                                <input
                                  type="text"
                                  className="input-dark !mb-0"
                                  placeholder="Ex: Ladino"
                                  value={pericia.name}
                                  onChange={(e) =>
                                    updatePericiaField(
                                      pericia.id,
                                      "name",
                                      e.target.value,
                                    )
                                  }
                                />
                              </div>

                              <div>
                                <label className="block text-[10px] font-mono uppercase text-gray-400 mb-1">
                                  Descrição / Condição de Ativação
                                </label>
                                <textarea
                                  className="input-dark !mb-0"
                                  rows={2}
                                  placeholder='Ex: Quando nas sombras recebe buffs'
                                  value={pericia.desc}
                                  onChange={(e) =>
                                    updatePericiaField(
                                      pericia.id,
                                      "desc",
                                      e.target.value,
                                    )
                                  }
                                />
                              </div>

                              {/* Seletores de Buff e Debuff em Dados para Físico e Mental */}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="p-2.5 bg-[#14111a] border border-[#2b2333] space-y-2">
                                  <div className="text-xs font-mono font-bold uppercase text-white flex items-center justify-between">
                                    <span>Físico (FS)</span>
                                    <span className="text-[10px] text-[#ff8085]">
                                      Rolagem FS
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-emerald-400 mb-1">
                                        Buff (+Dado)
                                      </label>
                                      <select
                                        value={pericia.fsBuff || ""}
                                        onChange={(e) =>
                                          updatePericiaField(
                                            pericia.id,
                                            "fsBuff",
                                            e.target.value,
                                          )
                                        }
                                        className="w-full h-8 bg-[#09080c] text-emerald-300 font-mono font-bold text-xs px-2 border border-emerald-500/40 outline-none cursor-pointer"
                                      >
                                        <option value="">Nenhum</option>
                                        {VALID_PERICIA_DICE.filter(Boolean).map(
                                          (d) => (
                                            <option key={d} value={d}>
                                              +{d.toUpperCase()}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-red-400 mb-1">
                                        Debuff (-Dado)
                                      </label>
                                      <select
                                        value={pericia.fsDebuff || ""}
                                        onChange={(e) =>
                                          updatePericiaField(
                                            pericia.id,
                                            "fsDebuff",
                                            e.target.value,
                                          )
                                        }
                                        className="w-full h-8 bg-[#09080c] text-red-300 font-mono font-bold text-xs px-2 border border-red-500/40 outline-none cursor-pointer"
                                      >
                                        <option value="">Nenhum</option>
                                        {VALID_PERICIA_DICE.filter(Boolean).map(
                                          (d) => (
                                            <option key={d} value={d}>
                                              -{d.toUpperCase()}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                    </div>
                                  </div>
                                </div>

                                <div className="p-2.5 bg-[#14111a] border border-[#2b2333] space-y-2">
                                  <div className="text-xs font-mono font-bold uppercase text-white flex items-center justify-between">
                                    <span>Mental (MT)</span>
                                    <span className="text-[10px] text-[#38bdf8]">
                                      Rolagem MT
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-2 gap-2">
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-emerald-400 mb-1">
                                        Buff (+Dado)
                                      </label>
                                      <select
                                        value={pericia.mtBuff || ""}
                                        onChange={(e) =>
                                          updatePericiaField(
                                            pericia.id,
                                            "mtBuff",
                                            e.target.value,
                                          )
                                        }
                                        className="w-full h-8 bg-[#09080c] text-emerald-300 font-mono font-bold text-xs px-2 border border-emerald-500/40 outline-none cursor-pointer"
                                      >
                                        <option value="">Nenhum</option>
                                        {VALID_PERICIA_DICE.filter(Boolean).map(
                                          (d) => (
                                            <option key={d} value={d}>
                                              +{d.toUpperCase()}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                    </div>
                                    <div>
                                      <label className="block text-[10px] font-mono uppercase text-red-400 mb-1">
                                        Debuff (-Dado)
                                      </label>
                                      <select
                                        value={pericia.mtDebuff || ""}
                                        onChange={(e) =>
                                          updatePericiaField(
                                            pericia.id,
                                            "mtDebuff",
                                            e.target.value,
                                          )
                                        }
                                        className="w-full h-8 bg-[#09080c] text-red-300 font-mono font-bold text-xs px-2 border border-red-500/40 outline-none cursor-pointer"
                                      >
                                        <option value="">Nenhum</option>
                                        {VALID_PERICIA_DICE.filter(Boolean).map(
                                          (d) => (
                                            <option key={d} value={d}>
                                              -{d.toUpperCase()}
                                            </option>
                                          ),
                                        )}
                                      </select>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => removePericia(pericia.id)}
                                  className="px-3 py-1.5 bg-red-950/70 hover:bg-red-900 text-red-200 border border-red-600/50 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
                                >
                                  Excluir Perícia
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingPericiaId(null)}
                                  className="px-3 py-1.5 bg-[#1f1b24] hover:bg-[#2c2733] text-white border border-white/20 text-xs font-mono font-bold uppercase tracking-wider cursor-pointer"
                                >
                                  Concluir
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {(isMestreAuth || activeFichaId !== "main") && (
                  <button className="btn-add mt-3" onClick={addPericia}>
                    + ADICIONAR PERÍCIA (MESTRE)
                  </button>
                )}
              </div>
            )}

            {!isRlMode && (
              <div className="section skills-section">
                <div className="section-title">Habilidades (Skills)</div>
            <div className="skill-list">
              {state.skills.map((skill, index) => {
                const icon = icons[index % icons.length];
                const isActive = activeSkill === skill.id;
                return (
                  <div key={skill.id}>
                    <div
                      className="paper-bar"
                      onClick={() => toggleSkill(skill.id)}
                    >
                      <div className="skill-header">
                        <div className="skill-name-area">
                          <span
                            className="skill-icon"
                            style={
                              icon === "X"
                                ? { color: "#00a8ff", borderColor: "#00a8ff" }
                                : icon === "O"
                                  ? { color: "#d30000", borderColor: "#d30000" }
                                  : {}
                            }
                          >
                            {icon}
                          </span>
                          {skill.name || "Nova Skill"}
                        </div>
                        <div className="skill-cost">{skill.cost}PE</div>
                      </div>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#444",
                          marginTop: "5px",
                          marginLeft: "35px",
                        }}
                      >
                        {skill.desc || "Sem descrição"}
                      </div>
                    </div>
                    <div
                      className={`skill-details ${isActive && editingSkill !== skill.id ? "active" : "hidden"}`}
                      style={{
                        display:
                          isActive && editingSkill !== skill.id
                            ? "flex"
                            : "none",
                        background: "#0a0a0a",
                        padding: "12px",
                        gap: "8px",
                        alignItems: "center",
                        borderTop: "none",
                        borderRadius: "0 0 8px 8px",
                      }}
                    >
                      <button
                        className="min-h-[44px] bg-[#1a1a1a] border border-[#333] hover:bg-[#333] hover:border-gray-500 text-gray-300 hover:text-white uppercase font-bold text-xs tracking-wider rounded-none py-2.5 px-3 transition-all cursor-pointer touch-manipulation"
                        style={{ flex: 1 }}
                        onClick={() => {
                          setUseSkillModalId(skill.id);
                          setSkillModalTested(false);
                        }}
                      >
                        USAR
                      </button>
                      <button
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-transparent hover:bg-[#1A1A1A] text-gray-400 hover:text-white p-2 rounded-none transition-colors border-none cursor-pointer touch-manipulation"
                        onClick={() => setEditingSkill(skill.id)}
                        title="Editar Skill"
                      >
                        <Edit2 size={18} />
                      </button>
                    </div>

                    <div
                      className={`skill-details ${editingSkill === skill.id ? "active" : "hidden"}`}
                      style={{
                        display: editingSkill === skill.id ? "block" : "none",
                      }}
                    >
                      <input
                        type="text"
                        className="input-dark"
                        placeholder="Nome da Skill"
                        value={skill.name}
                        onChange={(e) =>
                          updateSkill(skill.id, "name", e.target.value)
                        }
                      />
                      <input
                        type="number"
                        className="input-dark"
                        placeholder="Custo PE"
                        value={skill.cost}
                        onChange={(e) =>
                          updateSkill(skill.id, "cost", e.target.value)
                        }
                      />
                      <textarea
                        className="input-dark"
                        placeholder="Descrição"
                        rows={2}
                        value={skill.desc}
                        onChange={(e) =>
                          updateSkill(skill.id, "desc", e.target.value)
                        }
                      />

                      <label className="flex items-center gap-2 text-[10px] text-gray-500 mb-2 cursor-pointer mt-2">
                        <input
                          type="checkbox"
                          checked={skill.needsTest || false}
                          onChange={(e) =>
                            updateSkill(skill.id, "needsTest", e.target.checked)
                          }
                          className="bg-black border-gray-700"
                        />
                        Necessita Teste (Exige Rolar Teste antes de Dano)
                      </label>

                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          marginBottom: "10px",
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Fórmula de Teste
                          </label>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Ex: 1D20+OCU"
                            value={skill.test}
                            onChange={(e) =>
                              updateSkill(skill.id, "test", e.target.value)
                            }
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Fórmula de Dano
                          </label>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Ex: 1D8+FOR"
                            value={skill.damage}
                            onChange={(e) =>
                              updateSkill(skill.id, "damage", e.target.value)
                            }
                          />
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: "10px" }}>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Salvar Teste Em Var: (Opcional)
                          </label>
                          <select
                            className="input-dark"
                            value={skill.testVar || ""}
                            onChange={(e) =>
                              updateSkill(skill.id, "testVar", e.target.value)
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Salvar Dano Em Var: (Opcional)
                          </label>
                          <select
                            className="input-dark"
                            value={skill.damageVar || ""}
                            onChange={(e) =>
                              updateSkill(skill.id, "damageVar", e.target.value)
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div
                        style={{
                          display: "flex",
                          gap: "10px",
                          marginBottom: "10px",
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Após Teste Setar Var:
                          </label>
                          <select
                            className="input-dark mb-1"
                            value={skill.testPostVar || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "testPostVar",
                                e.target.value,
                              )
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Fórmula (Ex: AD-AD)"
                            value={skill.testPostFormula || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "testPostFormula",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                        <div style={{ flex: 1 }}>
                          <label style={{ fontSize: "10px", color: "#888" }}>
                            Após Dano Setar Var:
                          </label>
                          <select
                            className="input-dark mb-1"
                            value={skill.damagePostVar || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "damagePostVar",
                                e.target.value,
                              )
                            }
                          >
                            <option value="">-- Nenhuma --</option>
                            {Object.keys(state.variables).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            className="input-dark mb-0"
                            placeholder="Fórmula (Ex: AD-AD)"
                            value={skill.damagePostFormula || ""}
                            onChange={(e) =>
                              updateSkill(
                                skill.id,
                                "damagePostFormula",
                                e.target.value,
                              )
                            }
                          />
                        </div>
                      </div>

                      <div className="action-btns">
                        <button
                          className="btn-action test"
                          onClick={() => useSkill(skill, "test")}
                        >
                          TESTE
                        </button>
                        <button
                          className="btn-action damage"
                          onClick={() => useSkill(skill, "damage")}
                        >
                          DANO
                        </button>
                      </div>
                      <div
                        className="action-btns"
                        style={{ marginTop: "10px" }}
                      >
                        <button
                          className="btn-action"
                          style={{ background: "#500" }}
                          onClick={() => removeSkill(skill.id)}
                        >
                          EXCLUIR
                        </button>
                        <button
                          className="btn-action"
                          style={{ background: "#1A1A1A" }}
                          onClick={() => setEditingSkill(null)}
                        >
                          FECHAR
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {state.skills.length < 8 && (
              <button className="btn-add" onClick={addSkill}>
                + ADICIONAR SKILL
              </button>
            )}

            <div className="paper-bar tributo-bar" onClick={toggleTributo}>
              <div className="tributo-header">
                {state.tributo.name || "Nome do Tributo"}
              </div>
              <div style={{ fontSize: "14px", fontWeight: "bold" }}>
                {state.tributo.desc}
              </div>
            </div>

            <div
              className={`skill-details ${activeTributo ? "active" : ""}`}
              style={{ background: "#1a1a1a", padding: "15px" }}
            >
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Nome do Tributo
              </label>
              <input
                type="text"
                className="input-dark"
                value={state.tributo.name}
                onChange={(e) => updateTributo("name", e.target.value)}
              />
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Descrição
              </label>
              <textarea
                className="input-dark"
                rows={2}
                value={state.tributo.desc}
                onChange={(e) => updateTributo("desc", e.target.value)}
              />
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Efeito Passivo
              </label>
              <textarea
                className="input-dark"
                rows={2}
                value={state.tributo.passivo}
                onChange={(e) => updateTributo("passivo", e.target.value)}
              />
              <label
                style={{
                  display: "block",
                  marginBottom: "5px",
                  fontSize: "12px",
                  color: "#aaa",
                }}
              >
                Efeito Ativo
              </label>
              <textarea
                className="input-dark"
                rows={2}
                value={state.tributo.ativo}
                onChange={(e) => updateTributo("ativo", e.target.value)}
              />
            </div>
          </div>
          )}
          </div> {/* End Left Column */}

          {/* Right Column: Inventory, System/Menu */}
          <div className="w-full lg:w-[360px] xl:w-[420px] flex flex-col gap-3.5 sm:gap-4 lg:gap-6 shrink-0">

          <div className="section">
            <div className="section-title">Inventário</div>
            <div className="inv-grid">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <input
                  key={i}
                  type="text"
                  className="inv-slot"
                  placeholder={`Slot ${i + 1}`}
                  value={state.inventory[i]}
                  onFocus={() => vibrate(15)}
                  onChange={(e) => updateInventory(i, e.target.value)}
                />
              ))}
            </div>
          </div>

          <div className="section">
            <div className="section-title">Sistema Demologia</div>
            <div className="menu-grid">
              <button className="btn-menu" onClick={exportData}>
                Exportar JSON
              </button>
              <button className="btn-menu" onClick={importData}>
                Importar JSON
              </button>
              <button
                className="btn-menu"
                onClick={clearHistory}
                style={{ color: "#ffaa00" }}
              >
                {confirmClear ? "CONFIRME" : "Limpar Histórico"}
              </button>
              <button
                className="btn-menu"
                onClick={resetData}
                style={{ color: "var(--blood-red)" }}
              >
                {confirmReset ? "CONFIRME O RESET" : "Resetar Ficha"}
              </button>
            </div>
          </div>
          </div> {/* End Right Column */}

        </div>
      )}

      {currentPage === "oraculo" && (
        <div className="animate-tab-fade pb-32 lg:pb-16 max-w-6xl mx-auto w-full px-3 sm:px-4 lg:px-6 pt-14 lg:pt-6 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <div className="lg:col-span-6 w-full">
              <QuickDiceSection
                quickDiceQty={quickDiceQty}
                setQuickDiceQty={setQuickDiceQty}
                onRoll={executeRoll}
                lastRoll={lastRollResult}
                isRlMode={isRlMode}
              />
            </div>
            <div className="lg:col-span-6 w-full flex flex-col gap-4">
              <RollingTerminal
                diceInput={diceInput}
                setDiceInput={setDiceInput}
                onRoll={processManualRoll}
                history={state.history}
                historyRef={historyRef}
                isShaking={isShaking}
                title="Terminal de Rolagem"
                isRlMode={isRlMode}
              />
              <FormulaShortcutsSection
                onRollFormula={executeRoll}
                setDiceInput={setDiceInput}
                diceInput={diceInput}
                isRlMode={isRlMode}
              />
            </div>
          </div>
        </div>
      )}

      {currentPage === "grid" && (
        <TabletopGrid
          supabase={supabase}
          globalChannelRef={globalChannelRef}
          userUid={userUid}
          players={players}
          isMestreAuth={isMestreAuth}
          globalGridState={globalGridState}
          setGlobalGridState={setGlobalGridState}
        />
      )}

      {currentPage === "conexao" && (
        <>
          <div className="animate-tab-fade p-4 pt-14 lg:pt-8 flex-1 text-center flex flex-col items-center justify-center max-w-md w-full mx-auto pb-20">
            <div className="w-full bg-[#0c0c10] border border-[#1f1f28] p-6 sm:p-8 flex flex-col items-center">
              <div
                className={`w-3 h-3 rounded-full mb-4 ${
                  isOnline
                    ? "bg-emerald-400 shadow-[0_0_12px_#34d399]"
                    : "bg-blood-red shadow-[0_0_12px_#d30000]"
                }`}
              />
              <h2 className="text-xl font-bold text-white font-mono uppercase tracking-widest mb-2">
                {isOnline ? "Sessão Conectada" : "Sessão Offline"}
              </h2>
              <p className="text-gray-400 text-xs font-mono mb-6">
                {isOnline
                  ? "Sua ficha está sincronizada em tempo real com a mesa."
                  : "Conecte para sincronizar sua ficha em tempo real com o Mestre."}
              </p>
              <button
                onClick={() => {
                  if (!isOnline) {
                    setIsOnline(true);
                    if (userUid) {
                      supabase
                        .from("players")
                        .upsert({
                          id: userUid,
                          data: state,
                          updated_at: new Date().toISOString(),
                        })
                        .then(({ error }) => {
                          if (error)
                            console.warn(
                              "Error syncing to Supabase (manual):",
                              error.message,
                            );
                        });
                    }
                  } else {
                    setIsOnline(false);
                    if (userUid) {
                      supabase
                        .from("players")
                        .delete()
                        .eq("id", userUid)
                        .then(null, (err: any) =>
                          console.warn(
                            "Erro de rede ao desconectar do Supabase:",
                            err.message,
                          ),
                        );
                    }
                  }
                }}
                className={`w-full min-h-[48px] py-3 px-6 text-sm font-mono font-bold uppercase tracking-wider rounded-none transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation border ${
                  isOnline
                    ? "bg-emerald-950/60 border-emerald-500/60 hover:bg-emerald-900/60 text-emerald-200"
                    : "bg-[#1a0505] border-blood-red hover:bg-[#300505] text-white shadow-[0_0_15px_rgba(211,0,0,0.25)]"
                }`}
              >
                {isOnline ? "Desconectar" : "Conectar à Sessão"}
              </button>

              <button
                type="button"
                onClick={runSupabaseDiagnostics}
                disabled={diagLoading}
                className="w-full mt-3 min-h-[42px] py-2.5 px-4 text-xs font-mono font-bold uppercase tracking-wider rounded-none transition-all duration-150 active:scale-[0.98] cursor-pointer touch-manipulation border bg-[#14141c] hover:bg-[#1d1d28] border-[#2c2c3a] text-gray-200 disabled:opacity-50"
              >
                {diagLoading ? "Testando Servidor..." : "Testar Servidor Supabase"}
              </button>

              {diagResults && (
                <div className="w-full mt-4 pt-4 border-t border-[#1f1f28] text-left space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-gray-400 font-bold mb-2">
                    Diagnóstico do Banco de Dados:
                  </div>
                  {diagResults.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-start justify-between gap-2 bg-[#08080b] border border-[#1c1c24] p-2.5 text-[11px] font-mono"
                    >
                      <span className="text-gray-300 font-bold">{item.label}</span>
                      <span
                        className={`text-right shrink-0 ${
                          item.ok ? "text-emerald-400" : "text-amber-400"
                        }`}
                      >
                        {item.ok ? "✓ " : "⚠ "}
                        {item.detail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {currentPage === "chat" && (
        <div className="animate-tab-fade flex-1 w-full flex flex-col justify-start items-center pt-14 lg:pt-6 px-2 sm:px-4 lg:px-6 pb-4">
          <div className="w-full max-w-5xl flex-1 flex flex-col min-h-[calc(100dvh-4.5rem)] lg:min-h-[calc(100dvh-3rem)]">
            <ChatContainer
              currentUser={{
                id: userUid || "local_player",
                name: state?.name || (isMestreAuth ? "Mestre" : "Agente"),
                isMaster: isMestreAuth,
              }}
              onlineCount={players.length + 1}
              isOnline={isOnline}
              onBackToFicha={() => setCurrentPage("ficha")}
            />
          </div>
        </div>
      )}

      {currentPage === "mestre" && (
        <div className="animate-tab-fade min-h-[100dvh] pb-24 font-sans">
          <MasterHeaderBar
            activeTab={mestreTab}
            setActiveTab={setMestreTab}
            playersCount={players.length}
            extrasCount={extraFichas.length}
            handoutsCount={handouts.length}
            isOstPlaying={Boolean(playbackState?.is_playing)}
            onRollInitiative={handleRollAllInitiatives}
            onOpenMenu={() => setMenuOpen(true)}
            onReturnToMainSheet={() => {
              setActiveFichaId("main");
              setCurrentPage("ficha");
            }}
            viewMode={mestreViewMode}
            setViewMode={setMestreViewMode}
            onClearChatHistory={handleClearChatHistory}
            currentGlobalMode={gameModeConfig.globalMode}
            onOpenModeModal={() => setShowModeModal(true)}
          />

          {mestreTab === "fichas" && (
            <div className="animate-tab-fade">
              <MasterPlayersView
                players={players}
                extraFichas={extraFichas}
                initiatives={initiatives}
                viewMode={mestreViewMode}
                onClearChatHistory={handleClearChatHistory}
                onRollInitiative={handleRollAllInitiatives}
                playerModes={gameModeConfig.playerModes || {}}
                currentGlobalMode={gameModeConfig.globalMode}
                onTogglePlayerMode={handleTogglePlayerMode}
                onKickPlayer={(player) => setPlayerToKick(player)}
                onOpenInteractiveSheet={(sheetId) => {
                  setActiveFichaId(sheetId);
                  setCurrentPage("ficha_extra");
                }}
                onUpdateStat={(player, stat, val, isExtraSheet, rawExtraSheetId) => {
                  if (isExtraSheet && rawExtraSheetId) {
                    setExtraFichas((prev) =>
                      prev.map((f) =>
                        f.id === rawExtraSheetId
                          ? { ...f, [stat]: { ...f[stat], current: val }, last_local_edit: Date.now() }
                          : f
                      )
                    );
                  } else {
                    setPlayers((current) =>
                      current.map((pl) =>
                        pl.id === player.id ? { ...pl, [stat]: { ...pl[stat], current: val } } : pl
                      )
                    );
                  }
                  editPlayerStatExact(player, stat, val);
                }}
                onUpdateStatusEffects={editPlayerStatusEffects}
                onUpdatePericias={editPlayerPericias}
              />
            </div>
          )}

          {mestreTab === "ost" && (
            <div className="animate-tab-fade pt-3">
              <MasterOstPanel musicSync={musicSync} />
            </div>
          )}

          {mestreTab === "extras" && (
            <div className="animate-tab-fade">
              <MasterExtrasView
                extraFichas={extraFichas}
                setExtraFichas={setExtraFichas}
                defaultState={defaultState}
                activeFichaId={activeFichaId}
                setActiveFichaId={setActiveFichaId}
                setCurrentPage={setCurrentPage}
                setMestreTab={setMestreTab}
                toggleFichaSync={toggleFichaSync}
                supabase={supabase}
                currentGlobalMode={gameModeConfig.globalMode || "demologia"}
              />
            </div>
          )}

          {mestreTab === "handouts" && (
            <div className="animate-tab-fade pt-3">
              <HandoutsView
                handouts={handouts}
                folders={handoutFolders}
                isMestre={isMestreAuth}
                userUid={userUid}
                players={players}
                onSaveHandout={handleSaveHandout}
                onDeleteHandout={handleDeleteHandout}
                onToggleRevealSecret={handleToggleRevealSecret}
                onQuickChangeVisibility={handleQuickChangeVisibility}
                onCreateFolder={handleCreateFolder}
                onDeleteFolder={handleDeleteFolder}
              />
            </div>
          )}
        </div>
      )}

      {currentPage === "handouts" && (
        <div className="animate-tab-fade min-h-[100dvh] w-full flex flex-col pt-14 lg:pt-6 pb-20">
          <HandoutsView
            handouts={handouts}
            folders={handoutFolders}
            isMestre={isMestreAuth}
            userUid={userUid}
            players={players}
            onSaveHandout={handleSaveHandout}
            onDeleteHandout={handleDeleteHandout}
            onToggleRevealSecret={handleToggleRevealSecret}
            onQuickChangeVisibility={handleQuickChangeVisibility}
            onCreateFolder={handleCreateFolder}
            onDeleteFolder={handleDeleteFolder}
          />
        </div>
      )}

      {currentPage === "caderno" && (
        <div className="animate-tab-fade min-h-[100dvh] w-full flex flex-col pt-3 sm:pt-5 pb-16">
          <CadernoDeCampoView
            onBackToSheet={() => setCurrentPage("ficha")}
            onOpenSidebar={() => setMenuOpen(true)}
            userUid={userUid}
            isOnline={isOnline}
            playerName={state?.name || "Agente"}
            onQuickRoll={(formula, label) => executeRoll(formula, label)}
          />
        </div>
      )}
      </main>
      </div>

      {useSkillModalId !== null &&
        (() => {
          const modalSkill = state.skills.find(
            (s: any) => s.id === useSkillModalId,
          );
          if (!modalSkill) return null;
          return (
            <div
              className="fixed inset-0 modal-backdrop-blur z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={() => setUseSkillModalId(null)}
            >
              <div
                className="bg-[#0a0a0e]/95 border-t sm:border border-[#2c2c38] rounded-none w-full max-w-sm flex flex-col p-4 sm:p-5 gap-4 shadow-[0_24px_60px_rgba(0,0,0,0.85)] animate-sheet-up"
                style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom, 1rem))" }}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="sm:hidden flex justify-center -mt-1 pb-1">
                  <div className="w-10 h-1 bg-[#32323e] rounded-none" />
                </div>
                <div className="flex justify-between items-center border-b border-[#1A1A1A] pb-2">
                  <h3 className="font-bold text-blood-red uppercase tracking-widest">
                    {modalSkill.name || "Nova Skill"}
                  </h3>
                  <button
                    onClick={() => setUseSkillModalId(null)}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center text-gray-400 hover:text-white cursor-pointer touch-manipulation"
                    aria-label="Fechar modal da skill"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="h-48 overflow-y-auto bg-[#1A1A1A] p-3 border border-[#1A1A1A] rounded-none text-[13px] text-[#aaa] flex flex-col shadow-[inset_0_0_10px_#000]">
                  {state.history.length > 0 ? (
                    state.history
                      .slice(0, 10)
                      .map((h, i) => (
                        <div
                          key={i}
                          className="log-entry"
                          dangerouslySetInnerHTML={{ __html: h }}
                        />
                      ))
                  ) : (
                    <span className="opacity-50 italic">
                      Nenhum log de rolagem.
                    </span>
                  )}
                </div>

                <div className="flex gap-2">
                  {modalSkill.test?.trim() !== "" && (
                    <button
                      className="flex-1 min-h-[44px] bg-[#1a1a1a] border border-[#333] hover:bg-[#333] hover:border-gray-500 text-gray-300 hover:text-white uppercase font-bold text-xs tracking-wider rounded-none py-3 transition-all cursor-pointer touch-manipulation"
                      onClick={() => {
                        useSkill(modalSkill, "test");
                        setSkillModalTested(true);
                      }}
                    >
                      ROLA TESTE (-{modalSkill.cost || 0} PE)
                    </button>
                  )}
                  {modalSkill.damage?.trim() !== "" && (
                    <button
                      className="flex-1 min-h-[44px] bg-gradient-to-r from-[#900] to-[var(--blood-red)] text-white hover:brightness-125 uppercase font-bold text-xs tracking-wider rounded-none py-3 transition-all border-none cursor-pointer touch-manipulation"
                      onClick={() => {
                        if (modalSkill.needsTest && !skillModalTested) {
                          addToHistory(
                            '<span style="color: #ffaa00;">Realize o teste antes do dano!</span>',
                          );
                          return;
                        }
                        useSkill(modalSkill, "damage");
                      }}
                    >
                      ROLA DANO (0 PE)
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Notificação flutuante com auto-dismiss para resultados de rolagem */}
      <RollNotificationToast
        roll={lastRollResult}
        onDismiss={() => setLastRollResult(null)}
      />

      {/* Notificação discreta quando um novo Handout é compartilhado ou segredo revelado */}
      <HandoutNotificationToast
        event={handoutNotification}
        onDismiss={() => setHandoutNotification(null)}
        onOpenHandout={(handoutId) => {
          markAllHandoutsSeen();
          setQuickViewingHandoutId(handoutId);
        }}
      />

      {/* Visualizador rápido de Handout quando aberto direto pela notificação */}
      {quickViewingHandoutId && (
        <HandoutViewerModal
          handout={
            handouts.find((h) => h.id === quickViewingHandoutId) || null
          }
          folderName={
            handouts.find((h) => h.id === quickViewingHandoutId)?.folderId
              ? handoutFolders.find(
                  (f) =>
                    f.id ===
                    handouts.find((h) => h.id === quickViewingHandoutId)
                      ?.folderId
                )?.name
              : undefined
          }
          isMestre={isMestreAuth}
          onClose={() => setQuickViewingHandoutId(null)}
          onToggleRevealSecret={
            isMestreAuth ? handleToggleRevealSecret : undefined
          }
        />
      )}
    </div>
  );
}
