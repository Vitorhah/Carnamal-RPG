import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type {
  MasterSurvivalCatalogState,
  SurvivalChestDispatch,
  SurvivalChestItemEntry,
  SurvivalItemCatalogEntry,
} from "../types/survivalInventory";
import {
  type CatalogItemDraft,
  CURRENT_SURVIVAL_CATALOG_VERSION,
  createDefaultMasterCatalog,
  createDefaultMasterCatalogState,
  createSurvivalChestDispatch,
  deleteMasterCatalogItem,
  dismissChestFromQueue,
  getSeenChestsLocalKey,
  getSurvivalCatalogLocalKey,
  getSurvivalCatalogRecordId,
  getSurvivalChestLocalKey,
  getSurvivalChestPlayerRecordId,
  isBuiltInCatalogId,
  normalizeMasterCatalogState,
  normalizePendingChestsQueue,
  normalizeSurvivalChestDispatch,
  removeChestItemFromQueue,
  upsertMasterCatalogItem,
} from "../utils/survivalItemsCatalog";
import { sanitizeRoomKey } from "../utils/tabletopCustomization";
import { createVisibilityPoller } from "../utils/visibilityPolling";

export interface UseSurvivalChestSyncOptions {
  roomId: string;
  userUid: string | null;
  isMestreAuth: boolean;
  isOnline: boolean;
}

export interface ChestActionResult {
  ok: boolean;
  error?: string;
  sentCount?: number;
}

function loadLocalCatalog(roomId: string): MasterSurvivalCatalogState {
  try {
    const raw = localStorage.getItem(getSurvivalCatalogLocalKey(roomId));
    if (!raw) return createDefaultMasterCatalogState(0);
    return normalizeMasterCatalogState(JSON.parse(raw));
  } catch {
    return createDefaultMasterCatalogState(0);
  }
}

function saveLocalCatalog(
  roomId: string,
  state: MasterSurvivalCatalogState,
): void {
  try {
    localStorage.setItem(
      getSurvivalCatalogLocalKey(roomId),
      JSON.stringify(state),
    );
  } catch {}
}

function loadLocalChests(
  roomId: string,
  playerId: string | null,
): SurvivalChestDispatch[] {
  if (!playerId) return [];
  try {
    const raw = localStorage.getItem(getSurvivalChestLocalKey(roomId, playerId));
    if (!raw) return [];
    return normalizePendingChestsQueue(JSON.parse(raw), roomId);
  } catch {
    return [];
  }
}

function saveLocalChests(
  roomId: string,
  playerId: string | null,
  chests: SurvivalChestDispatch[],
): void {
  if (!playerId) return;
  try {
    localStorage.setItem(
      getSurvivalChestLocalKey(roomId, playerId),
      JSON.stringify({ chests, updatedAt: Date.now() }),
    );
  } catch {}
}

function loadDismissedChestIds(playerId: string | null): Set<string> {
  try {
    const raw = localStorage.getItem(getSeenChestsLocalKey(playerId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function saveDismissedChestIds(playerId: string | null, ids: Set<string>): void {
  try {
    localStorage.setItem(
      getSeenChestsLocalKey(playerId),
      JSON.stringify(Array.from(ids).slice(-100)),
    );
  } catch {}
}

export function useSurvivalChestSync({
  roomId,
  userUid,
  isMestreAuth,
  isOnline,
}: UseSurvivalChestSyncOptions) {
  const safeRoom = sanitizeRoomKey(roomId);
  const catalogRecordId = getSurvivalCatalogRecordId(safeRoom);
  const effectivePlayerId = userUid || "local";
  const chestRecordId = getSurvivalChestPlayerRecordId(
    safeRoom,
    effectivePlayerId,
  );

  const [catalogState, setCatalogState] = useState<MasterSurvivalCatalogState>(
    () => loadLocalCatalog(safeRoom),
  );
  const [pendingChests, setPendingChests] = useState<SurvivalChestDispatch[]>(
    () => loadLocalChests(safeRoom, effectivePlayerId),
  );
  const [isSavingCatalog, setIsSavingCatalog] = useState(false);
  const [isSendingChest, setIsSendingChest] = useState(false);

  const catalogRef = useRef(catalogState);
  catalogRef.current = catalogState;
  const chestsRef = useRef(pendingChests);
  chestsRef.current = pendingChests;

  const localCatalogTsRef = useRef<number>(0);
  const dismissedIdsRef = useRef<Set<string>>(
    loadDismissedChestIds(effectivePlayerId),
  );
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    setCatalogState(loadLocalCatalog(safeRoom));
    setPendingChests(loadLocalChests(safeRoom, effectivePlayerId));
    dismissedIdsRef.current = loadDismissedChestIds(effectivePlayerId);
    localCatalogTsRef.current = 0;
  }, [safeRoom, effectivePlayerId]);

  const persistCatalogToRemote = useCallback(
    async (
      nextState: MasterSurvivalCatalogState,
    ): Promise<ChestActionResult> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre pode alterar os itens da Biblioteca.",
        };
      }
      localCatalogTsRef.current = nextState.updatedAt;
      catalogRef.current = nextState;
      setCatalogState(nextState);
      saveLocalCatalog(safeRoom, nextState);

      if (!isOnline) {
        return { ok: true };
      }

      setIsSavingCatalog(true);
      try {
        const { error } = await supabase.from("players").upsert({
          id: catalogRecordId,
          data: nextState,
          updated_at: new Date(nextState.updatedAt).toISOString(),
        });
        if (error) {
          return {
            ok: false,
            error: `Erro ao salvar catálogo no Supabase: ${error.message}`,
          };
        }
        return { ok: true };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || "Falha de rede ao salvar catálogo de itens.",
        };
      } finally {
        setIsSavingCatalog(false);
      }
    },
    [catalogRecordId, isMestreAuth, isOnline, safeRoom],
  );

  // Carrega e observa o catálogo editável do Mestre
  useEffect(() => {
    if (!isMestreAuth || !isOnline) return;
    let cancelled = false;

    const fetchCatalog = async () => {
      try {
        const { data, error } = await supabase
          .from("players")
          .select("data")
          .eq("id", catalogRecordId)
          .maybeSingle();
        if (cancelled || error || !data?.data) return;
        const rawRemote = data.data as Record<string, unknown>;
        const rawRemoteVersion = Number(rawRemote.catalogVersion);
        const remoteWasLegacy =
          !Number.isFinite(rawRemoteVersion) ||
          rawRemoteVersion < CURRENT_SURVIVAL_CATALOG_VERSION;

        const normalized = normalizeMasterCatalogState(rawRemote);
        const shouldApplyRemote =
          (normalized.updatedAt > 0 &&
            normalized.updatedAt >= localCatalogTsRef.current &&
            normalized.updatedAt > catalogRef.current.updatedAt) ||
          (remoteWasLegacy &&
            normalized.updatedAt >= catalogRef.current.updatedAt);

        if (shouldApplyRemote) {
          catalogRef.current = normalized;
          setCatalogState(normalized);
          saveLocalCatalog(safeRoom, normalized);
        }

        // Atualiza silenciosamente o registro remoto legado para gravar Madeira/Sucata migrados
        if (remoteWasLegacy && normalized.items.length > 0) {
          const upgraded: MasterSurvivalCatalogState = {
            ...normalized,
            catalogVersion: CURRENT_SURVIVAL_CATALOG_VERSION,
            updatedAt: Math.max(normalized.updatedAt, Date.now()),
          };
          localCatalogTsRef.current = upgraded.updatedAt;
          catalogRef.current = upgraded;
          setCatalogState(upgraded);
          saveLocalCatalog(safeRoom, upgraded);
          await supabase.from("players").upsert({
            id: catalogRecordId,
            data: upgraded,
            updated_at: new Date(upgraded.updatedAt).toISOString(),
          });
        }
      } catch {}
    };

    void fetchCatalog();
    return () => {
      cancelled = true;
    };
  }, [catalogRecordId, isMestreAuth, isOnline, safeRoom]);

  // Helper para mesclar fila de baús recebida sem reabrir baús já coletados/descartados
  const applyRemoteChests = useCallback(
    (raw: unknown) => {
      const incoming = normalizePendingChestsQueue(raw, safeRoom).filter(
        (c) => !dismissedIdsRef.current.has(c.id),
      );
      setPendingChests(incoming);
      saveLocalChests(safeRoom, effectivePlayerId, incoming);
    },
    [effectivePlayerId, safeRoom],
  );

  const enqueueIncomingChest = useCallback(
    (rawChest: unknown) => {
      const chest = normalizeSurvivalChestDispatch(rawChest, safeRoom);
      if (!chest) return;
      if (dismissedIdsRef.current.has(chest.id)) return;

      const targetsMine =
        chest.targetPlayerIds.includes(effectivePlayerId) ||
        chest.targetPlayerIds.includes("ALL");
      if (!targetsMine) return;

      setPendingChests((prev) => {
        if (prev.some((c) => c.id === chest.id)) return prev;
        const next = [...prev, chest].slice(-12);
        saveLocalChests(safeRoom, effectivePlayerId, next);
        return next;
      });
    },
    [effectivePlayerId, safeRoom],
  );

  // Sincronização em tempo real dos Baús do jogador (Postgres + Broadcast + Poller)
  useEffect(() => {
    if (!userUid || !isOnline) return;
    let cancelled = false;

    const fetchMyChests = async () => {
      try {
        const { data, error } = await supabase
          .from("players")
          .select("data")
          .eq("id", chestRecordId)
          .maybeSingle();
        if (cancelled || error) return;
        if (data?.data) {
          applyRemoteChests(data.data);
        }
      } catch {}
    };

    const poller = createVisibilityPoller(fetchMyChests, {
      intervalMs: 35000,
      minWakeGapMs: 2000,
      runImmediately: true,
    });

    const channel = supabase
      .channel(`survival_chests_${safeRoom}`, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `id=eq.${chestRecordId}`,
        },
        (payload) => {
          if (cancelled || payload.eventType === "DELETE") return;
          const rec = payload.new as { data?: any } | undefined;
          if (rec?.data) {
            applyRemoteChests(rec.data);
          }
        },
      )
      .on("broadcast", { event: "survival_chest_dispatch" }, ({ payload }) => {
        if (cancelled || !payload) return;
        enqueueIncomingChest((payload as any).chest ?? payload);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      cancelled = true;
      poller.stop();
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [
    applyRemoteChests,
    chestRecordId,
    enqueueIncomingChest,
    isOnline,
    safeRoom,
    userUid,
  ]);

  const saveCatalogItem = useCallback(
    async (draft: CatalogItemDraft): Promise<ChestActionResult> => {
      const res = upsertMasterCatalogItem(catalogRef.current.items, draft);
      if ("error" in res) {
        return { ok: false, error: res.error };
      }
      const nextDeleted = (catalogRef.current.deletedDefaultIds || []).filter(
        (id) => id !== res.savedItem.catalogId,
      );
      return persistCatalogToRemote({
        items: res.next,
        updatedAt: Date.now(),
        catalogVersion: CURRENT_SURVIVAL_CATALOG_VERSION,
        deletedDefaultIds: nextDeleted,
      });
    },
    [persistCatalogToRemote],
  );

  const deleteCatalogItem = useCallback(
    async (catalogId: string): Promise<ChestActionResult> => {
      const nextItems = deleteMasterCatalogItem(
        catalogRef.current.items,
        catalogId,
      );
      const prevDeleted = catalogRef.current.deletedDefaultIds || [];
      const nextDeleted =
        isBuiltInCatalogId(catalogId) && !prevDeleted.includes(catalogId)
          ? [...prevDeleted, catalogId]
          : prevDeleted;
      return persistCatalogToRemote({
        items: nextItems,
        updatedAt: Date.now(),
        catalogVersion: CURRENT_SURVIVAL_CATALOG_VERSION,
        deletedDefaultIds: nextDeleted,
      });
    },
    [persistCatalogToRemote],
  );

  const resetCatalogToDefaults =
    useCallback(async (): Promise<ChestActionResult> => {
      return persistCatalogToRemote({
        items: createDefaultMasterCatalog(),
        updatedAt: Date.now(),
        catalogVersion: CURRENT_SURVIVAL_CATALOG_VERSION,
        deletedDefaultIds: [],
      });
    }, [persistCatalogToRemote]);

  const persistPlayerChestQueue = useCallback(
    async (nextQueue: SurvivalChestDispatch[]) => {
      chestsRef.current = nextQueue;
      setPendingChests(nextQueue);
      saveLocalChests(safeRoom, effectivePlayerId, nextQueue);

      if (!userUid || !isOnline) return;
      try {
        await supabase.from("players").upsert({
          id: chestRecordId,
          data: { chests: nextQueue, updatedAt: Date.now() },
          updated_at: new Date().toISOString(),
        });
      } catch {}
    },
    [chestRecordId, effectivePlayerId, isOnline, safeRoom, userUid],
  );

  const removeChestItem = useCallback(
    (chestId: string, chestItemId: string) => {
      const next = removeChestItemFromQueue(
        chestsRef.current,
        chestId,
        chestItemId,
      );
      const stillHasChest = next.some((c) => c.id === chestId);
      if (!stillHasChest) {
        dismissedIdsRef.current.add(chestId);
        saveDismissedChestIds(effectivePlayerId, dismissedIdsRef.current);
      }
      void persistPlayerChestQueue(next);
    },
    [effectivePlayerId, persistPlayerChestQueue],
  );

  const dismissChest = useCallback(
    (chestId: string) => {
      dismissedIdsRef.current.add(chestId);
      saveDismissedChestIds(effectivePlayerId, dismissedIdsRef.current);
      const next = dismissChestFromQueue(chestsRef.current, chestId);
      void persistPlayerChestQueue(next);
    },
    [effectivePlayerId, persistPlayerChestQueue],
  );

  const sendChestToPlayers = useCallback(
    async (params: {
      title: string;
      description?: string;
      items: SurvivalChestItemEntry[];
      targetPlayerIds: string[];
      createdBy?: string;
      localTestPreview?: boolean;
    }): Promise<ChestActionResult> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre pode enviar baús aos jogadores.",
        };
      }

      const targets = [...params.targetPlayerIds];
      if (params.localTestPreview && !targets.includes(effectivePlayerId)) {
        targets.push(effectivePlayerId);
      }

      const chest = createSurvivalChestDispatch({
        roomId: safeRoom,
        title: params.title,
        description: params.description,
        items: params.items,
        targetPlayerIds: targets,
        createdBy: params.createdBy,
      });

      if (!chest) {
        return {
          ok: false,
          error: "Adicione pelo menos 1 item e selecione ao menos 1 destinatário.",
        };
      }

      // Se o destinatário inclui a sessão atual (ex: teste local do Mestre), abre já na tela
      if (targets.includes(effectivePlayerId)) {
        setPendingChests((prev) => {
          const next = [...prev, chest].slice(-12);
          saveLocalChests(safeRoom, effectivePlayerId, next);
          return next;
        });
      }

      if (!isOnline) {
        if (targets.includes(effectivePlayerId)) {
          return { ok: true, sentCount: 1 };
        }
        return {
          ok: false,
          error: "Sessão offline. Conecte-se ao Supabase para enviar aos players.",
        };
      }

      setIsSendingChest(true);
      try {
        const recordIds = targets.map((pid) =>
          getSurvivalChestPlayerRecordId(safeRoom, pid),
        );
        const { data: existingRows, error: fetchErr } = await supabase
          .from("players")
          .select("id, data")
          .in("id", recordIds);

        if (fetchErr) {
          return {
            ok: false,
            error: `Erro ao consultar baús dos jogadores: ${fetchErr.message}`,
          };
        }

        const existingMap = new Map<string, SurvivalChestDispatch[]>();
        (existingRows || []).forEach((row: any) => {
          existingMap.set(
            row.id,
            normalizePendingChestsQueue(row.data, safeRoom),
          );
        });

        const nowIso = new Date().toISOString();
        const upsertRows = targets.map((pid) => {
          const recId = getSurvivalChestPlayerRecordId(safeRoom, pid);
          const currentQueue = existingMap.get(recId) || [];
          const nextQueue = [...currentQueue, chest].slice(-12);
          return {
            id: recId,
            data: { chests: nextQueue, updatedAt: Date.now() },
            updated_at: nowIso,
          };
        });

        const { error: upsertErr } = await supabase
          .from("players")
          .upsert(upsertRows);

        if (upsertErr) {
          return {
            ok: false,
            error: `Erro ao entregar baú no Supabase: ${upsertErr.message}`,
          };
        }

        try {
          channelRef.current?.send({
            type: "broadcast",
            event: "survival_chest_dispatch",
            payload: { chest },
          });
        } catch {}

        return { ok: true, sentCount: targets.length };
      } catch (err: any) {
        return {
          ok: false,
          error: err?.message || "Erro inesperado ao enviar baú.",
        };
      } finally {
        setIsSendingChest(false);
      }
    },
    [effectivePlayerId, isMestreAuth, isOnline, safeRoom],
  );

  return {
    catalogItems: catalogState.items as SurvivalItemCatalogEntry[],
    pendingChests,
    isSavingCatalog,
    isSendingChest,
    saveCatalogItem,
    deleteCatalogItem,
    resetCatalogToDefaults,
    sendChestToPlayers,
    removeChestItem,
    dismissChest,
  };
}
