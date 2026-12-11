import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type {
  BaseFridgeItem,
  BaseSharedState,
  BaseStateActionResult,
} from "../types/baseSystem";
import type { SurvivalInventoryItem } from "../types/survivalInventory";
import {
  adjustBaseResourcesMaster,
  applyDayCycleToBaseState,
  areBaseSharedStatesEqual,
  collectWaterFromFilter,
  createDefaultBaseSharedState,
  depositBaseResources,
  getBaseStateLocalKey,
  getBaseStateRecordId,
  mergeBaseSharedStates,
  normalizeBaseSharedState,
  resetBaseSharedState,
  storeFoodInBaseFridge,
  toggleBaseFireplace,
  unlockBaseSkillNode,
  withdrawFoodFromBaseFridge,
} from "../utils/baseSystem";
import { sanitizeRoomKey } from "../utils/tabletopCustomization";
import { createVisibilityPoller } from "../utils/visibilityPolling";

export interface UseBaseStateSyncOptions {
  roomId: string;
  userUid: string | null;
  isMestreAuth: boolean;
  isOnline: boolean;
  currentClockTotalMinutes: number;
}

export interface UseBaseStateSyncReturn {
  roomId: string;
  state: BaseSharedState;
  isSaving: boolean;
  syncError: string | null;
  depositResources: (params: {
    wood: number;
    scrap: number;
    actorName: string;
  }) => Promise<BaseStateActionResult>;
  adjustResourcesMaster: (params: {
    woodDelta: number;
    scrapDelta: number;
    actorName?: string;
  }) => Promise<BaseStateActionResult>;
  unlockNode: (
    nodeId: string,
    actorName: string,
  ) => Promise<BaseStateActionResult>;
  setFireplaceLit: (
    lit: boolean,
    actorName: string,
  ) => Promise<BaseStateActionResult>;
  collectWaterBottle: (
    actorName: string,
  ) => Promise<BaseStateActionResult>;
  storeFoodInFridge: (params: {
    item: SurvivalInventoryItem;
    quantity: number;
    actorName: string;
  }) => Promise<BaseStateActionResult>;
  withdrawFoodFromFridge: (params: {
    fridgeItemId: string;
    actorName: string;
  }) => Promise<BaseStateActionResult & { item?: BaseFridgeItem }>;
  syncBaseWithClock: (totalMinutes: number) => Promise<void>;
  resetBase: () => Promise<BaseStateActionResult>;
}

function loadCachedBaseState(roomId: string): BaseSharedState {
  try {
    const raw = localStorage.getItem(getBaseStateLocalKey(roomId));
    if (!raw) return createDefaultBaseSharedState(roomId, 0, 0);
    return normalizeBaseSharedState(JSON.parse(raw), roomId);
  } catch {
    return createDefaultBaseSharedState(roomId, 0, 0);
  }
}

function saveCachedBaseState(roomId: string, state: BaseSharedState): void {
  try {
    localStorage.setItem(getBaseStateLocalKey(roomId), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Sincroniza o estoque compartilhado da Base (Madeira, Sucata), Skill Tree,
 * Lareira (1 Madeira/hora), Filtro de Barro (garrafas/3h) e Geladeira em tempo real via Supabase.
 */
export function useBaseStateSync({
  roomId,
  userUid,
  isMestreAuth,
  isOnline,
  currentClockTotalMinutes,
}: UseBaseStateSyncOptions): UseBaseStateSyncReturn {
  const safeRoom = sanitizeRoomKey(roomId);
  const recordId = getBaseStateRecordId(safeRoom);

  const [state, setState] = useState<BaseSharedState>(() =>
    loadCachedBaseState(safeRoom),
  );
  const [isSaving, setIsSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const clockRef = useRef(currentClockTotalMinutes);
  clockRef.current = currentClockTotalMinutes;
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const pendingMutationRef = useRef(false);

  useEffect(() => {
    const cached = loadCachedBaseState(safeRoom);
    stateRef.current = cached;
    setState(cached);
    setSyncError(null);
  }, [safeRoom]);

  const applyIncomingState = useCallback(
    (rawState: unknown) => {
      if (!rawState || typeof rawState !== "object") return;
      const normalized = normalizeBaseSharedState(rawState, safeRoom);
      const merged = mergeBaseSharedStates(stateRef.current, normalized);
      if (
        !areBaseSharedStatesEqual(stateRef.current, merged) ||
        merged.resetEpoch !== stateRef.current.resetEpoch ||
        merged.updatedAt > stateRef.current.updatedAt
      ) {
        stateRef.current = merged;
        setState(merged);
        saveCachedBaseState(safeRoom, merged);
      }
    },
    [safeRoom],
  );

  useEffect(() => {
    if (!isOnline) return;

    let cancelled = false;

    const fetchRemoteBaseState = async () => {
      try {
        const { data, error } = await supabase
          .from("players")
          .select("id, data")
          .eq("id", recordId)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          console.warn("[BaseState] Erro ao carregar estado da Base:", error.message);
          return;
        }

        const rowData = data?.data;
        if (rowData && typeof rowData === "object") {
          applyIncomingState(rowData.baseState ?? rowData);
        }
      } catch (err: any) {
        if (!cancelled) {
          console.warn(
            "[BaseState] Falha de rede ao consultar estado da Base:",
            err?.message || err,
          );
        }
      }
    };

    void fetchRemoteBaseState();

    const poller = createVisibilityPoller(fetchRemoteBaseState, {
      intervalMs: 30_000,
      minWakeGapMs: 2_500,
      runImmediately: false,
    });

    const channel = supabase
      .channel(`tabletop_base_state_${safeRoom}`, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on("broadcast", { event: "base_state_update" }, ({ payload }) => {
        if (cancelled || !payload) return;
        applyIncomingState(payload.baseState ?? payload);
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
            applyIncomingState(nextRow.baseState ?? nextRow);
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

  const persistMutation = useCallback(
    async (
      mutate: (
        latest: BaseSharedState,
      ) => { ok: true; next: BaseSharedState } | { ok: false; error: string },
      options?: { silent?: boolean; applyClockFirst?: boolean },
    ): Promise<BaseStateActionResult> => {
      if (!options?.silent) setSyncError(null);

      if (!isOnline) {
        const msg =
          "Sem conexão com o servidor. Conecte-se para atualizar a Base sincronizada.";
        if (!options?.silent) setSyncError(msg);
        return { ok: false, error: msg };
      }

      if (pendingMutationRef.current) {
        return {
          ok: false,
          error: "Aguarde a operação anterior na Base finalizar.",
        };
      }

      pendingMutationRef.current = true;
      if (!options?.silent) setIsSaving(true);

      try {
        let latest = stateRef.current;
        const { data: existingRow, error: readErr } = await supabase
          .from("players")
          .select("data")
          .eq("id", recordId)
          .maybeSingle();

        if (readErr) {
          const msg =
            readErr.message || "Falha ao ler estado atual da Base no servidor.";
          if (!options?.silent) setSyncError(msg);
          return { ok: false, error: msg };
        }

        const rawRemote = existingRow?.data;
        if (rawRemote && typeof rawRemote === "object") {
          const remoteNormalized = normalizeBaseSharedState(
            rawRemote.baseState ?? rawRemote,
            safeRoom,
          );
          latest = mergeBaseSharedStates(latest, remoteNormalized);
        }

        if (options?.applyClockFirst !== false) {
          const clockSynced = applyDayCycleToBaseState(
            latest,
            clockRef.current,
            Date.now(),
          );
          if (clockSynced.changed) {
            latest = clockSynced.next;
          }
        }

        const result = mutate(latest);
        if ("error" in result) {
          if (!options?.silent) setSyncError(result.error);
          return { ok: false, error: result.error };
        }

        const nextState = result.next;
        const isoNow = new Date(nextState.updatedAt || Date.now()).toISOString();

        const { error: writeErr } = await supabase.from("players").upsert({
          id: recordId,
          data: {
            baseState: nextState,
            updated_at: isoNow,
          },
          updated_at: isoNow,
        });

        if (writeErr) {
          const msg =
            writeErr.message || "Falha ao salvar alterações da Base no servidor.";
          if (!options?.silent) setSyncError(msg);
          return { ok: false, error: msg };
        }

        stateRef.current = nextState;
        setState(nextState);
        saveCachedBaseState(safeRoom, nextState);

        try {
          await channelRef.current?.send({
            type: "broadcast",
            event: "base_state_update",
            payload: {
              baseState: nextState,
              updatedAt: nextState.updatedAt,
            },
          });
        } catch {
          // postgres_changes garante entrega caso broadcast falhe
        }

        return { ok: true };
      } catch (err: any) {
        const msg =
          err?.message || "Erro de rede ao sincronizar dados da Base.";
        if (!options?.silent) setSyncError(msg);
        return { ok: false, error: msg };
      } finally {
        pendingMutationRef.current = false;
        if (!options?.silent) setIsSaving(false);
      }
    },
    [isOnline, recordId, safeRoom],
  );

  const depositResources = useCallback(
    async (params: {
      wood: number;
      scrap: number;
      actorName: string;
    }): Promise<BaseStateActionResult> => {
      if (!userUid && !isMestreAuth) {
        const msg = "Sessão não identificada. Aguarde a conexão.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      const wood = Math.max(0, Math.floor(Number(params.wood) || 0));
      const scrap = Math.max(0, Math.floor(Number(params.scrap) || 0));
      if (wood === 0 && scrap === 0) {
        return {
          ok: false,
          error: "Selecione ao menos 1 Madeira ou 1 Sucata para depositar.",
        };
      }
      return persistMutation((latest) => ({
        ok: true,
        next: depositBaseResources(latest, {
          wood,
          scrap,
          actorName: params.actorName || "Agente",
          now: Date.now(),
        }),
      }));
    },
    [userUid, isMestreAuth, persistMutation],
  );

  const adjustResourcesMaster = useCallback(
    async (params: {
      woodDelta: number;
      scrapDelta: number;
      actorName?: string;
    }): Promise<BaseStateActionResult> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre autenticado pode ajustar o estoque diretamente.",
        };
      }
      return persistMutation((latest) => ({
        ok: true,
        next: adjustBaseResourcesMaster(latest, {
          woodDelta: params.woodDelta,
          scrapDelta: params.scrapDelta,
          actorName: params.actorName || "Mestre",
          now: Date.now(),
        }),
      }));
    },
    [isMestreAuth, persistMutation],
  );

  const unlockNode = useCallback(
    async (
      nodeId: string,
      actorName: string,
    ): Promise<BaseStateActionResult> => {
      if (!userUid && !isMestreAuth) {
        const msg = "Sessão não identificada. Aguarde a conexão.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      return persistMutation((latest) =>
        unlockBaseSkillNode(latest, {
          nodeId,
          actorName: actorName || "Agente",
          currentClockTotalMinutes: clockRef.current,
          now: Date.now(),
        }),
      );
    },
    [userUid, isMestreAuth, persistMutation],
  );

  const setFireplaceLit = useCallback(
    async (lit: boolean, actorName: string): Promise<BaseStateActionResult> => {
      if (!userUid && !isMestreAuth) {
        const msg = "Sessão não identificada. Aguarde a conexão.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      return persistMutation((latest) =>
        toggleBaseFireplace(latest, {
          lit,
          currentClockTotalMinutes: clockRef.current,
          actorName: actorName || "Agente",
          now: Date.now(),
        }),
      );
    },
    [userUid, isMestreAuth, persistMutation],
  );

  const collectWaterBottle = useCallback(
    async (actorName: string): Promise<BaseStateActionResult> => {
      if (!userUid && !isMestreAuth) {
        const msg = "Sessão não identificada. Aguarde a conexão.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      return persistMutation((latest) =>
        collectWaterFromFilter(latest, {
          count: 1,
          actorName: actorName || "Agente",
          now: Date.now(),
        }),
      );
    },
    [userUid, isMestreAuth, persistMutation],
  );

  const storeFoodInFridge = useCallback(
    async (params: {
      item: SurvivalInventoryItem;
      quantity: number;
      actorName: string;
    }): Promise<BaseStateActionResult> => {
      if (!userUid && !isMestreAuth) {
        const msg = "Sessão não identificada. Aguarde a conexão.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      return persistMutation((latest) =>
        storeFoodInBaseFridge(latest, {
          item: params.item,
          quantity: params.quantity,
          actorName: params.actorName || "Agente",
          now: Date.now(),
        }),
      );
    },
    [userUid, isMestreAuth, persistMutation],
  );

  const withdrawFoodFromFridge = useCallback(
    async (params: {
      fridgeItemId: string;
      actorName: string;
    }): Promise<BaseStateActionResult & { item?: BaseFridgeItem }> => {
      if (!userUid && !isMestreAuth) {
        const msg = "Sessão não identificada. Aguarde a conexão.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }
      let withdrawn: BaseFridgeItem | undefined;
      const res = await persistMutation((latest) => {
        const r = withdrawFoodFromBaseFridge(latest, {
          fridgeItemId: params.fridgeItemId,
          actorName: params.actorName || "Agente",
          now: Date.now(),
        });
        if ("error" in r) return r;
        withdrawn = r.withdrawnItem;
        return { ok: true, next: r.next };
      });
      return { ...res, item: withdrawn };
    },
    [userUid, isMestreAuth, persistMutation],
  );

  const syncBaseWithClock = useCallback(
    async (totalMinutes: number): Promise<void> => {
      if (!isOnline || pendingMutationRef.current) return;
      const preview = applyDayCycleToBaseState(
        stateRef.current,
        totalMinutes,
        Date.now(),
      );
      if (!preview.changed) return;

      await persistMutation(
        (latest) => {
          const applied = applyDayCycleToBaseState(
            latest,
            totalMinutes,
            Date.now(),
          );
          if (!applied.changed) {
            return { ok: false, error: "" };
          }
          return { ok: true, next: applied.next };
        },
        { silent: true, applyClockFirst: false },
      );
    },
    [isOnline, persistMutation],
  );

  const resetBase = useCallback(async (): Promise<BaseStateActionResult> => {
    if (!isMestreAuth) {
      return {
        ok: false,
        error: "Apenas o Mestre autenticado pode resetar a Base.",
      };
    }
    return persistMutation(
      (latest) => ({
        ok: true,
        next: resetBaseSharedState(latest, Date.now()),
      }),
      { applyClockFirst: false },
    );
  }, [isMestreAuth, persistMutation]);

  return {
    roomId: safeRoom,
    state,
    isSaving,
    syncError,
    depositResources,
    adjustResourcesMaster,
    unlockNode,
    setFireplaceLit,
    collectWaterBottle,
    storeFoodInFridge,
    withdrawFoodFromFridge,
    syncBaseWithClock,
    resetBase,
  };
}
