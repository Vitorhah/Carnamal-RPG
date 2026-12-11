import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type {
  BaseAccessActionResult,
  BaseAccessRequest,
  BaseAccessRoomState,
  BaseMemberState,
} from "../types/baseAccess";
import {
  approveBaseAccessRequest,
  areBaseAccessStatesEqual,
  createDefaultBaseAccessState,
  denyBaseAccessRequest,
  getBaseAccessLocalKey,
  getBaseAccessRecordId,
  getPendingBaseAccessRequests,
  leaveBaseAccess,
  mergeBaseAccessStates,
  normalizeBaseAccessState,
  resetBaseAccessState,
  upsertBaseAccessRequest,
} from "../utils/baseAccess";
import { sanitizeRoomKey } from "../utils/tabletopCustomization";
import { createVisibilityPoller } from "../utils/visibilityPolling";

export interface UseBaseAccessSyncOptions {
  roomId: string;
  userUid: string | null;
  isMestreAuth: boolean;
  isOnline: boolean;
}

export interface UseBaseAccessSyncReturn {
  roomId: string;
  state: BaseAccessRoomState;
  pendingRequests: BaseAccessRequest[];
  currentPlayerRequest: BaseAccessRequest | null;
  currentPlayerMember: BaseMemberState | null;
  isCurrentPlayerUnlocked: boolean;
  isCurrentPlayerInBase: boolean;
  isSubmitting: boolean;
  resolvingPlayerId: string | null;
  syncError: string | null;
  requestAccess: (playerName: string) => Promise<BaseAccessActionResult>;
  approveRequest: (playerId: string) => Promise<BaseAccessActionResult>;
  denyRequest: (playerId: string) => Promise<BaseAccessActionResult>;
  leaveBase: (playerName?: string) => Promise<BaseAccessActionResult>;
  resetAllAccess: () => Promise<BaseAccessActionResult>;
}

function loadCachedBaseAccess(roomId: string): BaseAccessRoomState {
  try {
    const raw = localStorage.getItem(getBaseAccessLocalKey(roomId));
    if (!raw) return createDefaultBaseAccessState(roomId, 0);
    return normalizeBaseAccessState(JSON.parse(raw), roomId);
  } catch {
    return createDefaultBaseAccessState(roomId, 0);
  }
}

function saveCachedBaseAccess(roomId: string, state: BaseAccessRoomState): void {
  try {
    localStorage.setItem(getBaseAccessLocalKey(roomId), JSON.stringify(state));
  } catch {
    // ignore storage quota restrictions
  }
}

/**
 * Sincroniza pedidos de acesso à aba Base e liberações do Mestre em tempo real via Supabase
 * (`public.players` + Realtime postgres_changes + Broadcast).
 */
export function useBaseAccessSync({
  roomId,
  userUid,
  isMestreAuth,
  isOnline,
}: UseBaseAccessSyncOptions): UseBaseAccessSyncReturn {
  const safeRoom = sanitizeRoomKey(roomId);
  const recordId = getBaseAccessRecordId(safeRoom);

  const [state, setState] = useState<BaseAccessRoomState>(() =>
    loadCachedBaseAccess(safeRoom),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resolvingPlayerId, setResolvingPlayerId] = useState<string | null>(
    null,
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    setState(loadCachedBaseAccess(safeRoom));
    setSyncError(null);
  }, [safeRoom]);

  const applyIncomingState = useCallback(
    (rawState: unknown) => {
      if (!rawState || typeof rawState !== "object") return;
      const normalized = normalizeBaseAccessState(rawState, safeRoom);
      const merged = mergeBaseAccessStates(stateRef.current, normalized);
      if (
        !areBaseAccessStatesEqual(stateRef.current, merged) ||
        merged.updatedAt > stateRef.current.updatedAt
      ) {
        stateRef.current = merged;
        setState(merged);
        saveCachedBaseAccess(safeRoom, merged);
      }
    },
    [safeRoom],
  );

  useEffect(() => {
    if (!isOnline) return;

    let cancelled = false;

    const fetchRemoteBaseAccess = async () => {
      try {
        const { data, error } = await supabase
          .from("players")
          .select("id, data")
          .eq("id", recordId)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          console.warn(
            "[BaseAccess] Erro ao carregar acessos da Base:",
            error.message,
          );
          return;
        }

        const rowData = data?.data;
        if (rowData && typeof rowData === "object") {
          applyIncomingState(rowData.baseAccess ?? rowData);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.warn(
            "[BaseAccess] Falha de rede ao consultar acessos da Base:",
            err?.message || err,
          );
        }
      }
    };

    void fetchRemoteBaseAccess();

    const poller = createVisibilityPoller(fetchRemoteBaseAccess, {
      intervalMs: 30_000,
      minWakeGapMs: 2_500,
      runImmediately: false,
    });

    const channel = supabase
      .channel(`tabletop_base_access_${safeRoom}`, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on("broadcast", { event: "base_access_update" }, ({ payload }) => {
        if (cancelled || !payload) return;
        applyIncomingState(payload.baseAccess ?? payload);
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `id=eq.${recordId}`,
        },
        (payload) => {
          if (cancelled) return;
          const nextRow = (payload.new as any)?.data;
          if (nextRow && typeof nextRow === "object") {
            applyIncomingState(nextRow.baseAccess ?? nextRow);
          }
        },
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      cancelled = true;
      poller.stop();
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [isOnline, safeRoom, recordId, applyIncomingState]);

  const persistMergedMutation = useCallback(
    async (
      mutate: (latest: BaseAccessRoomState) => BaseAccessRoomState,
    ): Promise<BaseAccessActionResult> => {
      setSyncError(null);

      if (!isOnline) {
        const msg =
          "Sem conexão com o servidor. Conecte-se para enviar ou liberar solicitações da Base.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }

      try {
        // Lê o estado mais recente antes de gravar para evitar perder pedidos simultâneos
        let latestBase = stateRef.current;
        const { data: existingRow } = await supabase
          .from("players")
          .select("data")
          .eq("id", recordId)
          .maybeSingle();

        const rawRemote = existingRow?.data;
        if (rawRemote && typeof rawRemote === "object") {
          const remoteNormalized = normalizeBaseAccessState(
            rawRemote.baseAccess ?? rawRemote,
            safeRoom,
          );
          latestBase = mergeBaseAccessStates(latestBase, remoteNormalized);
        }

        const nextState = mutate(latestBase);
        const isoNow = new Date(nextState.updatedAt || Date.now()).toISOString();

        const { error } = await supabase.from("players").upsert({
          id: recordId,
          data: {
            baseAccess: nextState,
            updated_at: isoNow,
          },
          updated_at: isoNow,
        });

        if (error) {
          const msg =
            error.message || "Falha ao sincronizar acesso da Base com o servidor.";
          setSyncError(msg);
          return { ok: false, error: msg };
        }

        stateRef.current = nextState;
        setState(nextState);
        saveCachedBaseAccess(safeRoom, nextState);

        try {
          await channelRef.current?.send({
            type: "broadcast",
            event: "base_access_update",
            payload: {
              baseAccess: nextState,
              updatedAt: nextState.updatedAt,
            },
          });
        } catch {
          // postgres_changes garante entrega caso o broadcast falhe
        }

        return { ok: true };
      } catch (err: any) {
        const msg =
          err?.message || "Erro de rede ao sincronizar acesso da Base.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [isOnline, recordId, safeRoom],
  );

  const requestAccess = useCallback(
    async (playerName: string): Promise<BaseAccessActionResult> => {
      if (!userUid) {
        const msg =
          "Sessão do jogador ainda não identificada. Aguarde a conexão e tente novamente.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      setIsSubmitting(true);
      try {
        return await persistMergedMutation((latest) =>
          upsertBaseAccessRequest(latest, {
            playerId: userUid,
            playerName: playerName || "Jogador",
            now: Date.now(),
          }),
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [userUid, persistMergedMutation],
  );

  const approveRequest = useCallback(
    async (playerId: string): Promise<BaseAccessActionResult> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre autenticado pode liberar o acesso à Base.",
        };
      }
      setResolvingPlayerId(playerId);
      try {
        return await persistMergedMutation((latest) =>
          approveBaseAccessRequest(latest, {
            playerId,
            approvedBy: userUid || "master",
            now: Date.now(),
          }),
        );
      } finally {
        setResolvingPlayerId(null);
      }
    },
    [isMestreAuth, userUid, persistMergedMutation],
  );

  const denyRequest = useCallback(
    async (playerId: string): Promise<BaseAccessActionResult> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre autenticado pode responder a solicitações.",
        };
      }
      setResolvingPlayerId(playerId);
      try {
        return await persistMergedMutation((latest) =>
          denyBaseAccessRequest(latest, {
            playerId,
            resolvedBy: userUid || "master",
            now: Date.now(),
          }),
        );
      } finally {
        setResolvingPlayerId(null);
      }
    },
    [isMestreAuth, userUid, persistMergedMutation],
  );

  const leaveBase = useCallback(
    async (playerName?: string): Promise<BaseAccessActionResult> => {
      if (!userUid) {
        return {
          ok: false,
          error: "Sessão do jogador ainda não identificada.",
        };
      }
      setIsSubmitting(true);
      try {
        return await persistMergedMutation((latest) =>
          leaveBaseAccess(latest, {
            playerId: userUid,
            playerName,
            now: Date.now(),
          }),
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [userUid, persistMergedMutation],
  );

  const resetAllAccess = useCallback(async (): Promise<BaseAccessActionResult> => {
    if (!isMestreAuth) {
      return {
        ok: false,
        error: "Apenas o Mestre autenticado pode resetar os acessos da Base.",
      };
    }
    setIsSubmitting(true);
    try {
      return await persistMergedMutation((latest) =>
        resetBaseAccessState(latest, Date.now()),
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [isMestreAuth, persistMergedMutation]);

  const pendingRequests = useMemo(
    () => getPendingBaseAccessRequests(state),
    [state],
  );

  const currentPlayerRequest = useMemo(() => {
    if (!userUid) return null;
    return state.requests[userUid] ?? null;
  }, [state.requests, userUid]);

  const currentPlayerMember = useMemo(() => {
    if (!userUid) return null;
    return state.members[userUid] ?? null;
  }, [state.members, userUid]);

  const isCurrentPlayerUnlocked = Boolean(currentPlayerMember?.unlocked);
  const isCurrentPlayerInBase = Boolean(currentPlayerMember?.inBase);

  return {
    roomId: safeRoom,
    state,
    pendingRequests,
    currentPlayerRequest,
    currentPlayerMember,
    isCurrentPlayerUnlocked,
    isCurrentPlayerInBase,
    isSubmitting,
    resolvingPlayerId,
    syncError,
    requestAccess,
    approveRequest,
    denyRequest,
    leaveBase,
    resetAllAccess,
  };
}
