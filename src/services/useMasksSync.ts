import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  MaskDefinition,
  MasksCatalogRecordData,
  ResolvedMaskLibraryRefs,
} from "../types/masks";
import type { MasterLibraryItem } from "../types/masterLibrary";
import {
  MASKS_CATALOG_LOCAL_KEY,
  MASKS_CATALOG_RECORD_ID,
  buildResolvedMaskLibraryRefs,
  normalizeMaskDefinition,
  normalizeMasksList,
  normalizeResolvedMaskLibraryRefs,
} from "../utils/masks";
import { createVisibilityPoller } from "../utils/visibilityPolling";

interface UseMasksSyncOptions {
  userUid: string | null;
  isMestreAuth: boolean;
  isOnline: boolean;
  libraryItems: readonly MasterLibraryItem[];
}

export interface MasksActionResult {
  ok: boolean;
  error?: string;
  mask?: MaskDefinition;
}

function loadLocalMasksCatalog(): {
  masks: MaskDefinition[];
  libraryRefs: ResolvedMaskLibraryRefs;
} {
  try {
    const raw = localStorage.getItem(MASKS_CATALOG_LOCAL_KEY);
    if (!raw) return { masks: [], libraryRefs: { rituals: {}, skills: {} } };
    const parsed = JSON.parse(raw);
    return {
      masks: normalizeMasksList(parsed?.masks),
      libraryRefs: normalizeResolvedMaskLibraryRefs(parsed?.libraryRefs),
    };
  } catch {
    return { masks: [], libraryRefs: { rituals: {}, skills: {} } };
  }
}

function saveLocalMasksCatalog(
  masks: MaskDefinition[],
  libraryRefs: ResolvedMaskLibraryRefs,
) {
  try {
    localStorage.setItem(
      MASKS_CATALOG_LOCAL_KEY,
      JSON.stringify({
        masks,
        libraryRefs,
        updatedAt: Date.now(),
      }),
    );
  } catch {}
}

export function useMasksSync({
  userUid,
  isMestreAuth,
  isOnline,
  libraryItems,
}: UseMasksSyncOptions) {
  const initialRef = useRef<{
    masks: MaskDefinition[];
    libraryRefs: ResolvedMaskLibraryRefs;
  } | null>(null);
  if (!initialRef.current) {
    initialRef.current = loadLocalMasksCatalog();
  }

  const [masks, setMasks] = useState<MaskDefinition[]>(initialRef.current.masks);
  const [libraryRefs, setLibraryRefs] = useState<ResolvedMaskLibraryRefs>(
    initialRef.current.libraryRefs,
  );
  const [hasLoadedRemote, setHasLoadedRemote] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<"synced" | "syncing" | "offline">(
    isOnline ? "synced" : "offline",
  );
  const [syncError, setSyncError] = useState<string | null>(null);

  const masksRef = useRef(masks);
  masksRef.current = masks;
  const libraryRefsRef = useRef(libraryRefs);
  libraryRefsRef.current = libraryRefs;
  const libraryItemsRef = useRef(libraryItems);
  libraryItemsRef.current = libraryItems;

  const localMutationTsRef = useRef<number>(0);
  const lastAppliedSigRef = useRef<string>("");

  const applyRemoteData = useCallback((rawData: any) => {
    if (!rawData || typeof rawData !== "object") return;
    const remoteUpdatedAt = Number(rawData.updatedAt) || 0;
    if (remoteUpdatedAt > 0 && remoteUpdatedAt < localMutationTsRef.current) {
      return;
    }
    const rawMasksLen = Array.isArray(rawData.masks) ? rawData.masks.length : 0;
    const sig = `${remoteUpdatedAt}|${rawMasksLen}`;
    if (remoteUpdatedAt > 0 && sig === lastAppliedSigRef.current) {
      return;
    }
    lastAppliedSigRef.current = sig;

    const nextMasks = normalizeMasksList(rawData.masks);
    const nextRefs = normalizeResolvedMaskLibraryRefs(rawData.libraryRefs);
    setMasks(nextMasks);
    setLibraryRefs(nextRefs);
    saveLocalMasksCatalog(nextMasks, nextRefs);
  }, []);

  // Load and subscribe to MASKS_CATALOG_SHARED for BOTH Master and Players
  useEffect(() => {
    if (!isOnline) {
      setSyncStatus("offline");
      return;
    }

    let isMounted = true;

    const fetchCatalog = async () => {
      try {
        const { data, error } = await supabase
          .from("players")
          .select("data")
          .eq("id", MASKS_CATALOG_RECORD_ID)
          .maybeSingle();

        if (!isMounted) return;
        if (error) {
          setSyncStatus("offline");
          setSyncError(`Erro ao sincronizar Máscaras: ${error.message}`);
          return;
        }
        if (data?.data) {
          applyRemoteData(data.data);
        } else {
          // Record doesn't exist yet in Supabase -> empty catalog loaded
          setHasLoadedRemote(true);
        }
        setHasLoadedRemote(true);
        setSyncError(null);
        setSyncStatus("synced");
      } catch {
        if (isMounted) {
          setSyncStatus("offline");
        }
      }
    };

    const poller = createVisibilityPoller(fetchCatalog, {
      intervalMs: 45000,
      minWakeGapMs: 2500,
      runImmediately: true,
    });

    const channel = supabase
      .channel("masks_catalog_shared_channel")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "players",
          filter: `id=eq.${MASKS_CATALOG_RECORD_ID}`,
        },
        (payload) => {
          if (!isMounted) return;
          if (payload.eventType === "DELETE") {
            setMasks([]);
            setLibraryRefs({ rituals: {}, skills: {} });
            saveLocalMasksCatalog([], { rituals: {}, skills: {} });
            setHasLoadedRemote(true);
            return;
          }
          const newRec = payload.new as { data?: any } | undefined;
          if (newRec?.data) {
            applyRemoteData(newRec.data);
            setHasLoadedRemote(true);
          }
        },
      )
      .subscribe();

    return () => {
      isMounted = false;
      poller.stop();
      supabase.removeChannel(channel);
    };
  }, [isOnline, applyRemoteData]);

  const persistCatalog = useCallback(
    async (
      nextMasks: MaskDefinition[],
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre pode criar, editar ou excluir Máscaras.",
        };
      }

      const prevMasks = masksRef.current;
      const prevRefs = libraryRefsRef.current;
      const nextRefs = buildResolvedMaskLibraryRefs(
        nextMasks,
        libraryItemsRef.current,
        prevRefs,
      );

      const now = Date.now();
      localMutationTsRef.current = now;
      setMasks(nextMasks);
      setLibraryRefs(nextRefs);
      saveLocalMasksCatalog(nextMasks, nextRefs);

      if (!isOnline || !userUid) {
        setSyncStatus("offline");
        return {
          ok: false,
          error:
            "Sem conexão com o Supabase. Reconecte-se para sincronizar as Máscaras com os jogadores.",
        };
      }

      setSyncStatus("syncing");
      setSyncError(null);
      try {
        const recordPayload: MasksCatalogRecordData = {
          type: "masks_catalog_v1",
          masks: nextMasks,
          libraryRefs: nextRefs,
          updatedAt: now,
        };

        const { error } = await supabase.from("players").upsert([
          {
            id: MASKS_CATALOG_RECORD_ID,
            data: recordPayload,
            updated_at: new Date(now).toISOString(),
          },
        ]);

        if (error) {
          setMasks(prevMasks);
          setLibraryRefs(prevRefs);
          saveLocalMasksCatalog(prevMasks, prevRefs);
          const msg = `Falha ao salvar Máscaras no Supabase: ${error.message}`;
          setSyncError(msg);
          setSyncStatus("offline");
          return { ok: false, error: msg };
        }

        lastAppliedSigRef.current = `${now}|${nextMasks.length}`;
        setHasLoadedRemote(true);
        setSyncStatus("synced");
        return { ok: true };
      } catch (err: any) {
        setMasks(prevMasks);
        setLibraryRefs(prevRefs);
        saveLocalMasksCatalog(prevMasks, prevRefs);
        const msg = err?.message || "Erro inesperado ao sincronizar Máscaras.";
        setSyncError(msg);
        setSyncStatus("offline");
        return { ok: false, error: msg };
      }
    },
    [isMestreAuth, isOnline, userUid],
  );

  // If the Master edits a Ritual or Skill in the Master Library that is referenced by an active Mask,
  // refresh the deduplicated libraryRefs snapshot cleanly so players immediately see the updated version.
  const prevLibrarySignatureRef = useRef<string>("");
  useEffect(() => {
    if (!isMestreAuth || !isOnline || !userUid || !hasLoadedRemote) return;
    if (masksRef.current.length === 0) return;

    const usedIds = new Set<string>();
    for (const m of masksRef.current) {
      m.ritualLibraryIds.forEach((id) => usedIds.add(id));
      m.skillLibraryIds.forEach((id) => usedIds.add(id));
    }
    if (usedIds.size === 0) return;

    const relevantItems = libraryItems.filter((it) => usedIds.has(it.id));
    const sig = relevantItems
      .map((it) => `${it.id}:${it.updatedAt}`)
      .sort()
      .join("|");

    if (!prevLibrarySignatureRef.current) {
      prevLibrarySignatureRef.current = sig;
      return;
    }
    if (sig !== prevLibrarySignatureRef.current) {
      prevLibrarySignatureRef.current = sig;
      void persistCatalog(masksRef.current);
    }
  }, [libraryItems, isMestreAuth, isOnline, userUid, hasLoadedRemote, persistCatalog]);

  const saveMask = useCallback(
    async (draft: MaskDefinition): Promise<MasksActionResult> => {
      const clean = normalizeMaskDefinition({
        ...draft,
        updatedAt: Date.now(),
      });
      if (!clean) {
        return { ok: false, error: "Dados da máscara inválidos." };
      }
      if (!draft.name || !draft.name.trim()) {
        return { ok: false, error: "Informe o nome da máscara." };
      }

      const exists = masksRef.current.some((m) => m.id === clean.id);
      const nextMasks = exists
        ? masksRef.current.map((m) => (m.id === clean.id ? clean : m))
        : [clean, ...masksRef.current];

      const saved = await persistCatalog(nextMasks);
      if (!saved.ok) return { ok: false, error: saved.error };
      return { ok: true, mask: clean };
    },
    [persistCatalog],
  );

  const deleteMask = useCallback(
    async (maskId: string): Promise<MasksActionResult> => {
      const nextMasks = masksRef.current.filter((m) => m.id !== maskId);
      const saved = await persistCatalog(nextMasks);
      if (!saved.ok) return { ok: false, error: saved.error };
      return { ok: true };
    },
    [persistCatalog],
  );

  return {
    masks,
    libraryRefs,
    hasLoadedRemote,
    syncStatus,
    syncError,
    saveMask,
    deleteMask,
  };
}
