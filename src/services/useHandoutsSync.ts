import { useState, useEffect, useRef, useCallback } from "react";
import { SupabaseClient } from "@supabase/supabase-js";
import {
  HandoutItem,
  HandoutFolder,
  HandoutVisibility,
  HandoutBroadcastEvent,
  HANDOUT_MASTER_RECORD_ID,
  HANDOUT_SHARED_RECORD_ID,
  HANDOUT_INDIV_PREFIX,
  normalizeHandoutItem,
  normalizeHandoutFolders,
  sanitizeHandoutForPlayer,
} from "../types/handouts";

const LOCAL_MASTER_CACHE_KEY = "demologia_handouts_master_v1";
const LOCAL_PLAYER_SEEN_KEY = "demologia_handouts_seen_v1";

interface UseHandoutsSyncParams {
  supabase: SupabaseClient;
  userUid: string | null;
  isMestreAuth: boolean;
  isOnline: boolean;
  players: { id: string; name?: string }[];
}

export function useHandoutsSync({
  supabase,
  userUid,
  isMestreAuth,
  isOnline,
  players,
}: UseHandoutsSyncParams) {
  const [handouts, setHandouts] = useState<HandoutItem[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_MASTER_CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.handouts)) {
          return parsed.handouts.map(normalizeHandoutItem);
        }
      }
    } catch {}
    return [];
  });

  const [folders, setFolders] = useState<HandoutFolder[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_MASTER_CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return normalizeHandoutFolders(parsed?.folders);
      }
    } catch {}
    return [];
  });

  const [notification, setNotification] =
    useState<HandoutBroadcastEvent | null>(null);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const handoutsRef = useRef<HandoutItem[]>(handouts);
  const foldersRef = useRef<HandoutFolder[]>(folders);
  const channelRef = useRef<any>(null);
  const knownSharedMapRef = useRef<
    Record<string, { sharedAt?: number; secretRevealed: boolean }>
  >({});
  const initialLoadDoneRef = useRef(false);

  useEffect(() => {
    handoutsRef.current = handouts;
  }, [handouts]);

  useEffect(() => {
    foldersRef.current = folders;
  }, [folders]);

  // Persist master cache locally when Master edits
  const saveLocalMasterCache = useCallback(
    (nextHandouts: HandoutItem[], nextFolders: HandoutFolder[]) => {
      try {
        localStorage.setItem(
          LOCAL_MASTER_CACHE_KEY,
          JSON.stringify({
            handouts: nextHandouts,
            folders: nextFolders,
            updatedAt: Date.now(),
          })
        );
      } catch {}
    },
    []
  );

  // Check for newly shared or newly revealed handouts for player notifications
  const processIncomingPlayerHandouts = useCallback(
    (incomingList: HandoutItem[], incomingFolders: HandoutFolder[]) => {
      let seenIds: Record<string, number> = {};
      try {
        const rawSeen = localStorage.getItem(LOCAL_PLAYER_SEEN_KEY);
        if (rawSeen) seenIds = JSON.parse(rawSeen) || {};
      } catch {}

      if (!initialLoadDoneRef.current) {
        incomingList.forEach((h) => {
          knownSharedMapRef.current[h.id] = {
            sharedAt: h.sharedAt || h.updatedAt,
            secretRevealed: Boolean(h.secretRevealed),
          };
        });
        initialLoadDoneRef.current = true;
      } else {
        for (const h of incomingList) {
          const prev = knownSharedMapRef.current[h.id];
          if (!prev) {
            // Brand new shared handout
            setNotification({
              eventId: `${h.id}_shared_${Date.now()}`,
              action: "shared",
              handoutId: h.id,
              title: h.title,
              type: h.type,
              visibility: h.visibility,
              sharedWith: h.sharedWith,
              timestamp: Date.now(),
            });
            setUnreadCount((c) => c + 1);
          } else if (!prev.secretRevealed && h.secretRevealed) {
            // Secret was just revealed!
            setNotification({
              eventId: `${h.id}_secret_${Date.now()}`,
              action: "secret_revealed",
              handoutId: h.id,
              title: h.title,
              type: h.type,
              visibility: h.visibility,
              sharedWith: h.sharedWith,
              timestamp: Date.now(),
            });
            setUnreadCount((c) => c + 1);
          }
          knownSharedMapRef.current[h.id] = {
            sharedAt: h.sharedAt || h.updatedAt,
            secretRevealed: Boolean(h.secretRevealed),
          };
        }

        // Clean up removed handouts from known map
        const currentIds = new Set(incomingList.map((i) => i.id));
        Object.keys(knownSharedMapRef.current).forEach((id) => {
          if (!currentIds.has(id)) {
            delete knownSharedMapRef.current[id];
          }
        });
      }

      // Compute unread count from seen map
      const unread = incomingList.filter(
        (h) => !seenIds[h.id] || seenIds[h.id] < (h.secretRevealedAt || h.sharedAt || 0)
      ).length;
      setUnreadCount(unread);

      setFolders(incomingFolders);
      setHandouts(incomingList);
    },
    []
  );

  // Fetch function depending on role (Master fetches HANDOUTS_MASTER; Player fetches HANDOUTS_SHARED + HANDOUTS_INDIV_<uid>)
  const fetchHandoutsFromSupabase = useCallback(async () => {
    if (!userUid || !isOnline) return;

    if (isMestreAuth) {
      const { data, error } = await supabase
        .from("players")
        .select("data")
        .eq("id", HANDOUT_MASTER_RECORD_ID)
        .maybeSingle();

      if (!error && data?.data) {
        const remoteHandouts = Array.isArray(data.data.handouts)
          ? data.data.handouts.map(normalizeHandoutItem)
          : [];
        const remoteFolders = normalizeHandoutFolders(data.data.folders);
        setHandouts(remoteHandouts);
        setFolders(remoteFolders);
        saveLocalMasterCache(remoteHandouts, remoteFolders);
      }
    } else {
      const indivRecordId = `${HANDOUT_INDIV_PREFIX}${userUid}`;
      const { data, error } = await supabase
        .from("players")
        .select("id, data")
        .in("id", [HANDOUT_SHARED_RECORD_ID, indivRecordId]);

      if (!error && data) {
        let publicHandouts: HandoutItem[] = [];
        let indivHandouts: HandoutItem[] = [];
        let sharedFolders: HandoutFolder[] = [];

        data.forEach((row) => {
          if (row.id === HANDOUT_SHARED_RECORD_ID && row.data) {
            publicHandouts = Array.isArray(row.data.handouts)
              ? row.data.handouts
                  .map(normalizeHandoutItem)
                  .map(sanitizeHandoutForPlayer)
              : [];
            sharedFolders = normalizeHandoutFolders(row.data.folders);
          } else if (row.id === indivRecordId && row.data) {
            indivHandouts = Array.isArray(row.data.handouts)
              ? row.data.handouts
                  .map(normalizeHandoutItem)
                  .map(sanitizeHandoutForPlayer)
              : [];
            if (sharedFolders.length === 0 && row.data.folders) {
              sharedFolders = normalizeHandoutFolders(row.data.folders);
            }
          }
        });

        // Merge public ("all") and individual ("individual" for this userUid)
        const mergedMap = new Map<string, HandoutItem>();
        publicHandouts.forEach((h) => {
          if (h.visibility === "all") mergedMap.set(h.id, h);
        });
        indivHandouts.forEach((h) => {
          if (
            h.visibility === "individual" &&
            Array.isArray(h.sharedWith) &&
            h.sharedWith.includes(userUid)
          ) {
            mergedMap.set(h.id, h);
          }
        });

        processIncomingPlayerHandouts(
          Array.from(mergedMap.values()),
          sharedFolders
        );
      }
    }
  }, [
    supabase,
    userUid,
    isMestreAuth,
    isOnline,
    saveLocalMasterCache,
    processIncomingPlayerHandouts,
  ]);

  // Persist Master Vault + Sanitized Shared & Per-Player Records to Supabase
  const persistMasterChanges = useCallback(
    async (
      nextHandouts: HandoutItem[],
      nextFolders: HandoutFolder[],
      broadcastEvent?: HandoutBroadcastEvent
    ) => {
      setHandouts(nextHandouts);
      setFolders(nextFolders);
      saveLocalMasterCache(nextHandouts, nextFolders);

      if (!isOnline) return;

      const nowIso = new Date().toISOString();
      const nowMs = Date.now();

      // 1. Save full vault to HANDOUTS_MASTER
      await supabase.from("players").upsert({
        id: HANDOUT_MASTER_RECORD_ID,
        data: {
          folders: nextFolders,
          handouts: nextHandouts,
          updatedAt: nowMs,
        },
        updated_at: nowIso,
      });

      // 2. Save sanitized public handouts ("all") to HANDOUTS_SHARED (unrevealed secrets stripped!)
      const publicShared = nextHandouts
        .filter((h) => h.visibility === "all")
        .map(sanitizeHandoutForPlayer);

      await supabase.from("players").upsert({
        id: HANDOUT_SHARED_RECORD_ID,
        data: {
          folders: nextFolders,
          handouts: publicShared,
          updatedAt: nowMs,
        },
        updated_at: nowIso,
      });

      // 3. Save sanitized individual handouts per targeted player ID
      const playerBuckets = new Map<string, HandoutItem[]>();
      players.forEach((p) => {
        if (p?.id) playerBuckets.set(p.id, []);
      });

      nextHandouts
        .filter((h) => h.visibility === "individual")
        .forEach((h) => {
          const sanitized = sanitizeHandoutForPlayer(h);
          (h.sharedWith || []).forEach((pid) => {
            const list = playerBuckets.get(pid) || [];
            list.push(sanitized);
            playerBuckets.set(pid, list);
          });
        });

      const indivUpserts = Array.from(playerBuckets.entries()).map(
        ([pid, list]) => ({
          id: `${HANDOUT_INDIV_PREFIX}${pid}`,
          data: {
            folders: nextFolders,
            handouts: list,
            updatedAt: nowMs,
          },
          updated_at: nowIso,
        })
      );

      if (indivUpserts.length > 0) {
        await supabase.from("players").upsert(indivUpserts);
      }

      // 4. Broadcast real-time event if applicable
      if (broadcastEvent && channelRef.current) {
        channelRef.current.send({
          type: "broadcast",
          event: "handout_event",
          payload: broadcastEvent,
        });
      }
    },
    [supabase, isOnline, players, saveLocalMasterCache]
  );

  // Subscribe to real-time changes
  useEffect(() => {
    if (!userUid || !isOnline) return;

    fetchHandoutsFromSupabase();
    const interval = setInterval(fetchHandoutsFromSupabase, 12000);

    const channel = supabase
      .channel("handouts_realtime_channel", {
        config: { broadcast: { ack: false, self: false } },
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "players" },
        (payload) => {
          const recId = (payload.new as any)?.id || (payload.old as any)?.id;
          if (!recId) return;

          if (isMestreAuth && recId === HANDOUT_MASTER_RECORD_ID) {
            fetchHandoutsFromSupabase();
          } else if (
            !isMestreAuth &&
            (recId === HANDOUT_SHARED_RECORD_ID ||
              recId === `${HANDOUT_INDIV_PREFIX}${userUid}`)
          ) {
            fetchHandoutsFromSupabase();
          }
        }
      )
      .on("broadcast", { event: "handout_event" }, ({ payload }) => {
        if (!payload) return;
        const ev = payload as HandoutBroadcastEvent;
        if (!isMestreAuth) {
          const isForMe =
            ev.visibility === "all" ||
            (ev.visibility === "individual" &&
              userUid &&
              Array.isArray(ev.sharedWith) &&
              ev.sharedWith.includes(userUid));

          if (isForMe) {
            fetchHandoutsFromSupabase();
            if (ev.action === "shared" || ev.action === "secret_revealed") {
              setNotification(ev);
            }
          } else {
            fetchHandoutsFromSupabase();
          }
        }
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [supabase, userUid, isMestreAuth, isOnline, fetchHandoutsFromSupabase]);

  // Master CRUD actions
  const handleSaveHandout = useCallback(
    async (
      data: Omit<HandoutItem, "id" | "createdAt" | "updatedAt">,
      existingId?: string
    ) => {
      const now = Date.now();
      const current = [...handoutsRef.current];
      let targetItem: HandoutItem;
      let broadcastAction: HandoutBroadcastEvent["action"] | null = null;

      if (existingId) {
        const idx = current.findIndex((h) => h.id === existingId);
        const prev = idx >= 0 ? current[idx] : null;
        const wasShared = prev && prev.visibility !== "private";
        const isNowShared = data.visibility !== "private";
        const newlyRevealed =
          prev && !prev.secretRevealed && data.secretRevealed;

        targetItem = normalizeHandoutItem({
          ...(prev || {}),
          ...data,
          id: existingId,
          createdAt: prev?.createdAt || now,
          updatedAt: now,
          sharedAt:
            !wasShared && isNowShared ? now : prev?.sharedAt || data.sharedAt,
          secretRevealedAt: newlyRevealed
            ? now
            : prev?.secretRevealedAt || data.secretRevealedAt,
        });

        if (idx >= 0) current[idx] = targetItem;
        else current.unshift(targetItem);

        if (!wasShared && isNowShared) {
          broadcastAction = "shared";
        } else if (newlyRevealed && isNowShared) {
          broadcastAction = "secret_revealed";
        } else {
          broadcastAction = "updated";
        }
      } else {
        targetItem = normalizeHandoutItem({
          ...data,
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
          sharedAt: data.visibility !== "private" ? now : undefined,
          secretRevealedAt: data.secretRevealed ? now : undefined,
        });
        current.unshift(targetItem);
        if (targetItem.visibility !== "private") {
          broadcastAction = "shared";
        }
      }

      const ev: HandoutBroadcastEvent | undefined = broadcastAction
        ? {
            eventId: `${targetItem.id}_${broadcastAction}_${now}`,
            action: broadcastAction,
            handoutId: targetItem.id,
            title: targetItem.title,
            type: targetItem.type,
            visibility: targetItem.visibility,
            sharedWith: targetItem.sharedWith,
            timestamp: now,
          }
        : undefined;

      await persistMasterChanges(current, foldersRef.current, ev);
    },
    [persistMasterChanges]
  );

  const handleDeleteHandout = useCallback(
    async (id: string) => {
      const target = handoutsRef.current.find((h) => h.id === id);
      const next = handoutsRef.current.filter((h) => h.id !== id);
      const ev: HandoutBroadcastEvent | undefined = target
        ? {
            eventId: `${id}_deleted_${Date.now()}`,
            action: "deleted",
            handoutId: id,
            title: target.title,
            type: target.type,
            visibility: target.visibility,
            sharedWith: target.sharedWith,
            timestamp: Date.now(),
          }
        : undefined;
      await persistMasterChanges(next, foldersRef.current, ev);
    },
    [persistMasterChanges]
  );

  const handleToggleRevealSecret = useCallback(
    async (handout: HandoutItem) => {
      const now = Date.now();
      const nextRevealed = !handout.secretRevealed;
      const updatedItem: HandoutItem = {
        ...handout,
        secretRevealed: nextRevealed,
        secretRevealedAt: nextRevealed ? now : undefined,
        updatedAt: now,
      };
      const next = handoutsRef.current.map((h) =>
        h.id === handout.id ? updatedItem : h
      );

      const ev: HandoutBroadcastEvent = {
        eventId: `${handout.id}_${nextRevealed ? "secret_revealed" : "updated"}_${now}`,
        action: nextRevealed ? "secret_revealed" : "updated",
        handoutId: handout.id,
        title: handout.title,
        type: handout.type,
        visibility: handout.visibility,
        sharedWith: handout.sharedWith,
        timestamp: now,
      };

      await persistMasterChanges(next, foldersRef.current, ev);
    },
    [persistMasterChanges]
  );

  const handleQuickChangeVisibility = useCallback(
    async (
      handout: HandoutItem,
      visibility: HandoutVisibility,
      sharedWith: string[] = []
    ) => {
      const now = Date.now();
      const wasShared = handout.visibility !== "private";
      const isNowShared = visibility !== "private";

      const updatedItem: HandoutItem = {
        ...handout,
        visibility,
        sharedWith: visibility === "individual" ? sharedWith : [],
        sharedAt: isNowShared ? now : undefined,
        updatedAt: now,
      };

      const next = handoutsRef.current.map((h) =>
        h.id === handout.id ? updatedItem : h
      );

      const shouldNotifyShare =
        (!wasShared && isNowShared) ||
        (visibility === "individual" &&
          sharedWith.some((id) => !(handout.sharedWith || []).includes(id)));

      const ev: HandoutBroadcastEvent = {
        eventId: `${handout.id}_${shouldNotifyShare ? "shared" : "updated"}_${now}`,
        action: shouldNotifyShare ? "shared" : "updated",
        handoutId: handout.id,
        title: handout.title,
        type: handout.type,
        visibility: updatedItem.visibility,
        sharedWith: updatedItem.sharedWith,
        timestamp: now,
      };

      await persistMasterChanges(next, foldersRef.current, ev);
    },
    [persistMasterChanges]
  );

  const handleCreateFolder = useCallback(
    async (name: string) => {
      const newFolder: HandoutFolder = {
        id: crypto.randomUUID(),
        name: name.trim(),
        createdAt: Date.now(),
      };
      const nextFolders = [...foldersRef.current, newFolder];
      await persistMasterChanges(handoutsRef.current, nextFolders);
    },
    [persistMasterChanges]
  );

  const handleDeleteFolder = useCallback(
    async (folderId: string) => {
      const nextFolders = foldersRef.current.filter((f) => f.id !== folderId);
      const nextHandouts = handoutsRef.current.map((h) =>
        h.folderId === folderId ? { ...h, folderId: null } : h
      );
      await persistMasterChanges(nextHandouts, nextFolders);
    },
    [persistMasterChanges]
  );

  const markAllHandoutsSeen = useCallback(() => {
    setUnreadCount(0);
    try {
      const map: Record<string, number> = {};
      const now = Date.now();
      handoutsRef.current.forEach((h) => {
        map[h.id] = now;
      });
      localStorage.setItem(LOCAL_PLAYER_SEEN_KEY, JSON.stringify(map));
    } catch {}
  }, []);

  return {
    handouts,
    folders,
    notification,
    setNotification,
    unreadCount,
    markAllHandoutsSeen,
    handleSaveHandout,
    handleDeleteHandout,
    handleToggleRevealSecret,
    handleQuickChangeVisibility,
    handleCreateFolder,
    handleDeleteFolder,
  };
}
