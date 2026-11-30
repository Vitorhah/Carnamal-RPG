import React, { useState, useCallback, useRef } from "react";
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  Database,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { supabase, supabaseUrl, supabaseAnonKey } from "../lib/supabase";
import fullSetupSql from "../../supabase_setup_completo.sql?raw";

type CheckStatus = "idle" | "running" | "ok" | "warn" | "error";

interface DiagnosticItem {
  id: string;
  label: string;
  status: CheckStatus;
  detail: string;
  latencyMs?: number;
}

const INITIAL_CHECKS: DiagnosticItem[] = [
  { id: "env", label: "Credenciais Supabase", status: "idle", detail: "Aguardando execução" },
  { id: "server_now", label: "RPC Relógio (server_now)", status: "idle", detail: "Aguardando execução" },
  { id: "players_read", label: "Tabela players (Leitura + updated_at)", status: "idle", detail: "Aguardando execução" },
  { id: "players_crud", label: "Tabela players (Escrita & Limpeza)", status: "idle", detail: "Aguardando execução" },
  { id: "audio_tables", label: "Tabelas OST (playback_state / tracks)", status: "idle", detail: "Aguardando execução" },
  { id: "master_tables", label: "Biblioteca do Mestre (5 tabelas)", status: "idle", detail: "Aguardando execução" },
  { id: "utilities_tables", label: "Pause & Enquetes (3 tabelas + RPC)", status: "idle", detail: "Aguardando execução" },
  { id: "storage", label: "Storage (bucket audio-tracks)", status: "idle", detail: "Aguardando execução" },
  { id: "realtime", label: "Realtime (WebSocket)", status: "idle", detail: "Aguardando execução" },
];

export const SupabaseDiagnosticPanel: React.FC = () => {
  const [checks, setChecks] = useState<DiagnosticItem[]>(INITIAL_CHECKS);
  const [isRunning, setIsRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSqlPreview, setShowSqlPreview] = useState(false);
  const runningRef = useRef(false);

  const updateCheck = useCallback(
    (id: string, patch: Partial<DiagnosticItem>) => {
      setChecks((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      );
    },
    [],
  );

  const runDiagnostics = useCallback(async () => {
    if (runningRef.current) return;
    runningRef.current = true;
    setIsRunning(true);
    setHasRun(true);
    setChecks(
      INITIAL_CHECKS.map((item) => ({
        ...item,
        status: "running",
        detail: "Verificando...",
        latencyMs: undefined,
      })),
    );

    // 1. Credenciais
    if (!supabaseUrl || !supabaseAnonKey) {
      updateCheck("env", {
        status: "error",
        detail: "URL ou chave anon ausente na configuração.",
      });
    } else {
      let hostLabel = supabaseUrl;
      try {
        hostLabel = new URL(supabaseUrl).host;
      } catch {
        // fallback raw string
      }
      updateCheck("env", {
        status: "ok",
        detail: `Endpoint: ${hostLabel}`,
      });
    }

    // 2. RPC server_now
    {
      const t0 = performance.now();
      try {
        const { data, error } = await supabase.rpc("server_now");
        const ms = Math.round(performance.now() - t0);
        if (error) {
          updateCheck("server_now", {
            status: "error",
            detail: error.message || "RPC server_now não encontrada.",
            latencyMs: ms,
          });
        } else {
          updateCheck("server_now", {
            status: "ok",
            detail: `Sincronizado (${String(data).slice(0, 19).replace("T", " ")})`,
            latencyMs: ms,
          });
        }
      } catch (err: any) {
        updateCheck("server_now", {
          status: "error",
          detail: err?.message || "Falha de rede ao chamar server_now().",
        });
      }
    }

    // 3. Tabela players (SELECT + coluna updated_at)
    {
      const t0 = performance.now();
      try {
        const { error } = await supabase
          .from("players")
          .select("id, updated_at")
          .limit(1);
        const ms = Math.round(performance.now() - t0);
        if (error) {
          updateCheck("players_read", {
            status: "error",
            detail: error.message,
            latencyMs: ms,
          });
        } else {
          updateCheck("players_read", {
            status: "ok",
            detail: "Leitura e coluna updated_at operacionais.",
            latencyMs: ms,
          });
        }
      } catch (err: any) {
        updateCheck("players_read", {
          status: "error",
          detail: err?.message || "Erro ao consultar public.players.",
        });
      }
    }

    // 4. Escrita & Limpeza segura em players (CRUD round-trip)
    {
      const testId = `__SUPABASE_TEST_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const t0 = performance.now();
      try {
        const { error: upsertErr } = await supabase.from("players").upsert({
          id: testId,
          data: { _diag: true, ts: Date.now() },
          updated_at: new Date().toISOString(),
        });
        if (upsertErr) {
          updateCheck("players_crud", {
            status: "error",
            detail: `Falha ao gravar: ${upsertErr.message}`,
            latencyMs: Math.round(performance.now() - t0),
          });
        } else {
          const { error: delErr } = await supabase
            .from("players")
            .delete()
            .eq("id", testId);
          const ms = Math.round(performance.now() - t0);
          if (delErr) {
            updateCheck("players_crud", {
              status: "warn",
              detail: `Gravou OK, mas DELETE falhou: ${delErr.message}`,
              latencyMs: ms,
            });
          } else {
            updateCheck("players_crud", {
              status: "ok",
              detail: "Upsert e Delete temporário concluídos sem resíduos.",
              latencyMs: ms,
            });
          }
        }
      } catch (err: any) {
        updateCheck("players_crud", {
          status: "error",
          detail: err?.message || "Erro de escrita/limpeza em players.",
        });
      }
    }

    // 5. Tabelas de OST (playback_state e tracks)
    {
      const t0 = performance.now();
      try {
        const [pbRes, trRes] = await Promise.all([
          supabase.from("playback_state").select("room_id").limit(1),
          supabase.from("tracks").select("id").limit(1),
        ]);
        const ms = Math.round(performance.now() - t0);
        const failures: string[] = [];
        if (pbRes.error) failures.push(`playback_state: ${pbRes.error.message}`);
        if (trRes.error) failures.push(`tracks: ${trRes.error.message}`);
        if (failures.length > 0) {
          updateCheck("audio_tables", {
            status: "error",
            detail: failures.join(" | "),
            latencyMs: ms,
          });
        } else {
          updateCheck("audio_tables", {
            status: "ok",
            detail: "playback_state e tracks acessíveis.",
            latencyMs: ms,
          });
        }
      } catch (err: any) {
        updateCheck("audio_tables", {
          status: "error",
          detail: err?.message || "Erro ao verificar tabelas de áudio.",
        });
      }
    }

    // 6. Biblioteca do Mestre (5 tabelas)
    {
      const t0 = performance.now();
      const tables = [
        "master_notes",
        "master_creature_folders",
        "master_creatures",
        "master_creature_skills",
        "master_creations",
      ] as const;
      try {
        const results = await Promise.all(
          tables.map(async (table) => {
            const { error } = await supabase.from(table).select("id").limit(1);
            return { table, error };
          }),
        );
        const ms = Math.round(performance.now() - t0);
        const missing = results.filter((r) => r.error);
        if (missing.length > 0) {
          updateCheck("master_tables", {
            status: "error",
            detail: `Pendentes: ${missing.map((m) => m.table).join(", ")}`,
            latencyMs: ms,
          });
        } else {
          updateCheck("master_tables", {
            status: "ok",
            detail: "Todas as 5 tabelas do Mestre operacionais.",
            latencyMs: ms,
          });
        }
      } catch (err: any) {
        updateCheck("master_tables", {
          status: "error",
          detail: err?.message || "Erro ao verificar tabelas do Mestre.",
        });
      }
    }

    // 7. Pause & Enquetes (3 tabelas + RPC heartbeat dry-check)
    {
      const t0 = performance.now();
      try {
        const [pausesRes, pollsRes, votesRes, rpcRes] = await Promise.all([
          supabase.from("tabletop_session_pauses").select("room_id").limit(1),
          supabase.from("tabletop_session_polls").select("id").limit(1),
          supabase.from("tabletop_poll_votes").select("poll_id").limit(1),
          supabase.rpc("heartbeat_tabletop_pause", {
            p_room_id: "__diag_noop__",
            p_master_id: "__diag_noop__",
            p_master_token: "0000000000000000_diag_noop",
          }),
        ]);
        const ms = Math.round(performance.now() - t0);
        const missing: string[] = [];
        if (pausesRes.error) missing.push("tabletop_session_pauses");
        if (pollsRes.error) missing.push("tabletop_session_polls");
        if (votesRes.error) missing.push("tabletop_poll_votes");
        if (rpcRes.error) missing.push(`RPC (${rpcRes.error.message})`);

        if (missing.length > 0) {
          updateCheck("utilities_tables", {
            status: "error",
            detail: `Pendentes: ${missing.join(", ")}`,
            latencyMs: ms,
          });
        } else {
          updateCheck("utilities_tables", {
            status: "ok",
            detail: "Tabelas e RPCs de Pause/Enquetes operacionais.",
            latencyMs: ms,
          });
        }
      } catch (err: any) {
        updateCheck("utilities_tables", {
          status: "error",
          detail: err?.message || "Erro ao verificar Pause & Enquetes.",
        });
      }
    }

    // 8. Storage bucket audio-tracks
    {
      const t0 = performance.now();
      try {
        const { error } = await supabase.storage
          .from("audio-tracks")
          .list("", { limit: 1 });
        const ms = Math.round(performance.now() - t0);
        if (error) {
          updateCheck("storage", {
            status: "error",
            detail: error.message || "Bucket audio-tracks inacessível.",
            latencyMs: ms,
          });
        } else {
          updateCheck("storage", {
            status: "ok",
            detail: "Bucket público audio-tracks acessível.",
            latencyMs: ms,
          });
        }
      } catch (err: any) {
        updateCheck("storage", {
          status: "error",
          detail: err?.message || "Erro ao acessar Storage.",
        });
      }
    }

    // 9. Realtime WebSocket test
    {
      const t0 = performance.now();
      const channelName = `diag_realtime_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await new Promise<void>((resolve) => {
        let settled = false;
        const ch = supabase.channel(channelName);

        const finish = (status: CheckStatus, detail: string) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          supabase.removeChannel(ch);
          updateCheck("realtime", {
            status,
            detail,
            latencyMs: Math.round(performance.now() - t0),
          });
          resolve();
        };

        const timer = setTimeout(() => {
          finish("warn", "Tempo esgotado (6s) aguardando Realtime WebSocket.");
        }, 6000);

        ch.subscribe((status) => {
          if (status === "SUBSCRIBED") {
            finish("ok", "Canal Realtime conectado (SUBSCRIBED).");
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            finish("error", `Falha no canal Realtime (${status}).`);
          }
        });
      });
    }

    setIsRunning(false);
    runningRef.current = false;
  }, [updateCheck]);

  const handleCopySql = useCallback(async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullSetupSql);
      } else {
        const ta = document.createElement("textarea");
        ta.value = fullSetupSql;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      setShowSqlPreview(true);
    }
  }, []);

  const okCount = checks.filter((c) => c.status === "ok").length;
  const errCount = checks.filter((c) => c.status === "error").length;

  return (
    <div className="w-full mt-5 bg-[#0c0c10] border border-[#1f1f28] p-5 sm:p-6 text-left">
      <div className="flex items-center justify-between gap-3 border-b border-[#1f1f28] pb-3.5 mb-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <Database size={16} className="text-blood-red shrink-0" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider truncate">
              Teste do Supabase
            </h3>
            <p className="text-[11px] text-[#8a8b96] font-mono">
              Valida tabelas, RLS, RPCs, Storage e Realtime
            </p>
          </div>
        </div>
        {hasRun && !isRunning && (
          <span
            className={`shrink-0 px-2 py-0.5 text-[10px] font-mono font-bold uppercase tracking-wider border ${
              errCount === 0
                ? "bg-emerald-950/50 border-emerald-600/50 text-emerald-300"
                : "bg-red-950/50 border-blood-red/60 text-red-300"
            }`}
          >
            {okCount}/{checks.length} OK
          </span>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 mb-4">
        <button
          type="button"
          onClick={runDiagnostics}
          disabled={isRunning}
          className="flex-1 min-h-[44px] py-2.5 px-4 text-xs font-mono font-bold uppercase tracking-wider rounded-none transition-all cursor-pointer touch-manipulation border bg-[#1a0505] border-blood-red hover:bg-[#2c0707] disabled:opacity-60 text-white flex items-center justify-center gap-2"
        >
          <RefreshCw size={14} className={isRunning ? "animate-spin" : ""} />
          <span>{isRunning ? "Executando Teste..." : "Executar Teste do Supabase"}</span>
        </button>

        <button
          type="button"
          onClick={handleCopySql}
          className="min-h-[44px] py-2.5 px-4 text-xs font-mono font-bold uppercase tracking-wider rounded-none transition-all cursor-pointer touch-manipulation border border-[#2c2c38] bg-[#12121a] hover:border-[#4b4b5c] text-[#d1d5db] hover:text-white flex items-center justify-center gap-2"
        >
          {copiedSql ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          <span>{copiedSql ? "SQL Copiado" : "Copiar SQL"}</span>
        </button>
      </div>

      {hasRun && (
        <div className="space-y-1.5 border-t border-[#1b1b24] pt-3">
          {checks.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2.5 px-2.5 py-2 bg-[#08080c] border border-[#191922]"
            >
              <div className="mt-0.5 shrink-0">
                {item.status === "ok" && (
                  <CheckCircle2 size={14} className="text-emerald-400" />
                )}
                {item.status === "error" && (
                  <XCircle size={14} className="text-red-500" />
                )}
                {item.status === "warn" && (
                  <AlertTriangle size={14} className="text-amber-400" />
                )}
                {(item.status === "running" || item.status === "idle") && (
                  <RefreshCw
                    size={14}
                    className={
                      item.status === "running"
                        ? "text-[#8a8b96] animate-spin"
                        : "text-[#4a4b56]"
                    }
                  />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-[#e5e7eb] truncate">
                    {item.label}
                  </span>
                  {typeof item.latencyMs === "number" && (
                    <span className="text-[10px] font-mono text-[#6b6d7a] shrink-0">
                      {item.latencyMs}ms
                    </span>
                  )}
                </div>
                <p
                  className={`text-[10px] font-mono leading-snug break-words mt-0.5 ${
                    item.status === "error"
                      ? "text-red-300"
                      : item.status === "warn"
                        ? "text-amber-300"
                        : "text-[#8a8b96]"
                  }`}
                >
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-3 pt-2.5 border-t border-[#181820]">
        <button
          type="button"
          onClick={() => setShowSqlPreview((v) => !v)}
          className="w-full min-h-[36px] flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#8a8b96] hover:text-white cursor-pointer"
        >
          <span>Ver SQL Completo (Supabase SQL Editor)</span>
          {showSqlPreview ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {showSqlPreview && (
          <pre className="mt-2 text-[10px] text-[#c4c5d0] font-mono bg-[#060609] p-3 border border-[#1f1f28] overflow-x-auto max-h-[240px] whitespace-pre select-all">
            {fullSetupSql}
          </pre>
        )}
      </div>
    </div>
  );
};
