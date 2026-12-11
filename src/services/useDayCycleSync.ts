import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type {
  DayCycleActionResult,
  DayCycleState,
  DayPeriod,
} from "../types/dayCycle";
import type { TemperatureReading } from "../types/temperature";
import {
  DAY_CYCLE_DEFAULT_DAY_MINUTE,
  DAY_CYCLE_DEFAULT_NIGHT_MINUTE,
  advanceDayCycleHours,
  areDayCycleStatesEqual,
  createDefaultDayCycleState,
  formatBrasiliaTime,
  getCurrentBrasiliaMinuteOfDay,
  getDayCycleLocalKey,
  getDayCycleRecordId,
  getNextPeriodTransition,
  normalizeDayCycleState,
  resetDayCycleState,
  resolveDayPeriod,
  setDayCycleDay,
  setDayCycleTime,
} from "../utils/dayCycle";
import { calculateAmbientTemperature } from "../utils/temperatureSystem";
import { sanitizeRoomKey } from "../utils/tabletopCustomization";
import { createVisibilityPoller } from "../utils/visibilityPolling";

export interface UseDayCycleSyncOptions {
  roomId: string;
  userUid: string | null;
  isMestreAuth: boolean;
  isOnline: boolean;
}

export interface UseDayCycleSyncReturn {
  roomId: string;
  state: DayCycleState;
  period: DayPeriod;
  isNight: boolean;
  formattedTime: string;
  temperature: TemperatureReading;
  nextTransition: {
    nextPeriod: DayPeriod;
    transitionMinute: number;
    remainingMinutes: number;
  };
  syncStatus: "synced" | "syncing" | "offline";
  isHydrated: boolean;
  isSaving: boolean;
  syncError: string | null;
  advanceHours: (hours: number) => Promise<DayCycleActionResult>;
  setTime: (hour: number, minute: number) => Promise<DayCycleActionResult>;
  setPeriodPreset: (period: DayPeriod) => Promise<DayCycleActionResult>;
  syncToBrasiliaNow: () => Promise<DayCycleActionResult>;
  setDay: (day: number) => Promise<DayCycleActionResult>;
  resetDays: () => Promise<DayCycleActionResult>;
}

function loadCachedDayCycle(roomId: string): DayCycleState {
  try {
    const raw = localStorage.getItem(getDayCycleLocalKey(roomId));
    if (!raw) return createDefaultDayCycleState(roomId, 0);
    return normalizeDayCycleState(JSON.parse(raw), roomId);
  } catch {
    return createDefaultDayCycleState(roomId, 0);
  }
}

function saveCachedDayCycle(roomId: string, state: DayCycleState): void {
  try {
    localStorage.setItem(getDayCycleLocalKey(roomId), JSON.stringify(state));
  } catch {
    // ignore storage quota restrictions
  }
}

/**
 * Sincroniza o Sistema de Dias (Dia/Noite + Horário de Brasília / Natal-RS)
 * para toda a mesa em tempo real via Supabase (`public.players` + Realtime + Broadcast).
 */
export function useDayCycleSync({
  roomId,
  userUid,
  isMestreAuth,
  isOnline,
}: UseDayCycleSyncOptions): UseDayCycleSyncReturn {
  const safeRoom = sanitizeRoomKey(roomId);
  const recordId = getDayCycleRecordId(safeRoom);

  const [state, setState] = useState<DayCycleState>(() =>
    loadCachedDayCycle(safeRoom),
  );
  const [syncStatus, setSyncStatus] = useState<"synced" | "syncing" | "offline">(
    isOnline ? "synced" : "offline",
  );
  const [isHydrated, setIsHydrated] = useState<boolean>(() => !isOnline);
  const [isSaving, setIsSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const localMutationTsRef = useRef<number>(0);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  useEffect(() => {
    setState(loadCachedDayCycle(safeRoom));
    localMutationTsRef.current = 0;
    setIsHydrated(!isOnline);
  }, [safeRoom, isOnline]);

  const applyIncomingState = useCallback(
    (rawState: unknown, payloadTs?: number) => {
      if (
        typeof payloadTs === "number" &&
        payloadTs > 0 &&
        localMutationTsRef.current > 0 &&
        payloadTs < localMutationTsRef.current
      ) {
        return;
      }

      if (!rawState || typeof rawState !== "object") return;
      const normalized = normalizeDayCycleState(rawState, safeRoom);
      if (
        normalized.updatedAt > 0 &&
        localMutationTsRef.current > 0 &&
        normalized.updatedAt < localMutationTsRef.current
      ) {
        return;
      }

      const prev = stateRef.current;
      if (
        !areDayCycleStatesEqual(prev, normalized) ||
        normalized.updatedAt > prev.updatedAt
      ) {
        stateRef.current = normalized;
        setState(normalized);
        saveCachedDayCycle(safeRoom, normalized);
      }
    },
    [safeRoom],
  );

  useEffect(() => {
    if (!isOnline) {
      setSyncStatus("offline");
      setIsHydrated(true);
      return;
    }

    let cancelled = false;

    const fetchRemoteDayCycle = async () => {
      try {
        const { data, error } = await supabase
          .from("players")
          .select("id, data")
          .eq("id", recordId)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          console.warn("[DayCycle] Erro ao carregar ciclo de dias:", error.message);
          setIsHydrated(true);
          return;
        }

        const rowData = data?.data;
        if (rowData && typeof rowData === "object") {
          const remoteTs =
            typeof rowData.updated_at === "string"
              ? Date.parse(rowData.updated_at) || 0
              : 0;
          applyIncomingState(rowData.dayCycle ?? rowData, remoteTs);
        }
        setSyncStatus("synced");
        setIsHydrated(true);
      } catch (err: any) {
        if (!cancelled) {
          console.warn("[DayCycle] Falha de rede ao consultar dias:", err?.message || err);
          setIsHydrated(true);
        }
      }
    };

    void fetchRemoteDayCycle();

    const poller = createVisibilityPoller(fetchRemoteDayCycle, {
      intervalMs: 60_000,
      minWakeGapMs: 2_500,
      runImmediately: false,
    });

    const channel = supabase
      .channel(`tabletop_day_cycle_${safeRoom}`, {
        config: { broadcast: { ack: false, self: false } },
      })
      .on("broadcast", { event: "day_cycle_update" }, ({ payload }) => {
        if (cancelled || !payload) return;
        applyIncomingState(payload.dayCycle ?? payload, payload.updatedAt);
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
            const remoteTs =
              typeof nextRow.updated_at === "string"
                ? Date.parse(nextRow.updated_at) || 0
                : 0;
            applyIncomingState(nextRow.dayCycle ?? nextRow, remoteTs);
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

  const persistNextState = useCallback(
    async (next: DayCycleState): Promise<DayCycleActionResult> => {
      if (!isMestreAuth) {
        return {
          ok: false,
          error: "Apenas o Mestre autenticado pode alterar o ciclo de dias.",
        };
      }

      const stamped: DayCycleState = {
        ...next,
        roomId: safeRoom,
        updatedAt: Date.now(),
        updatedBy: userUid || "master",
      };

      setSyncError(null);

      if (!isOnline) {
        const msg =
          "Sem conexão com o servidor. Conecte-se para sincronizar o dia/noite com a mesa.";
        setSyncError(msg);
        return { ok: false, error: msg };
      }

      const prevSnapshot = stateRef.current;
      localMutationTsRef.current = stamped.updatedAt;
      stateRef.current = stamped;
      setState(stamped);
      setIsHydrated(true);
      saveCachedDayCycle(safeRoom, stamped);
      setIsSaving(true);
      setSyncStatus("syncing");

      try {
        const isoNow = new Date(stamped.updatedAt).toISOString();
        const { error } = await supabase.from("players").upsert({
          id: recordId,
          data: {
            dayCycle: stamped,
            updated_at: isoNow,
          },
          updated_at: isoNow,
        });

        if (error) {
          // Reverte otimismo se o banco recusou a gravação
          stateRef.current = prevSnapshot;
          setState(prevSnapshot);
          saveCachedDayCycle(safeRoom, prevSnapshot);
          const msg = error.message || "Falha ao salvar o ciclo de dias no banco.";
          setSyncError(msg);
          setSyncStatus("synced");
          return { ok: false, error: msg };
        }

        try {
          await channelRef.current?.send({
            type: "broadcast",
            event: "day_cycle_update",
            payload: {
              dayCycle: stamped,
              updatedAt: stamped.updatedAt,
            },
          });
        } catch {
          // postgres_changes garante entrega caso o broadcast falhe
        }

        setSyncStatus("synced");
        return { ok: true };
      } catch (err: any) {
        stateRef.current = prevSnapshot;
        setState(prevSnapshot);
        saveCachedDayCycle(safeRoom, prevSnapshot);
        const msg = err?.message || "Erro de rede ao sincronizar ciclo de dias.";
        setSyncError(msg);
        setSyncStatus("synced");
        return { ok: false, error: msg };
      } finally {
        setIsSaving(false);
      }
    },
    [isMestreAuth, isOnline, safeRoom, recordId, userUid],
  );

  const advanceHours = useCallback(
    async (hours: number) => {
      const next = advanceDayCycleHours(
        stateRef.current,
        hours,
        Date.now(),
        userUid || "master",
      );
      return persistNextState(next);
    },
    [persistNextState, userUid],
  );

  const setTime = useCallback(
    async (hour: number, minute: number) => {
      const next = setDayCycleTime(
        stateRef.current,
        hour,
        minute,
        Date.now(),
        userUid || "master",
      );
      return persistNextState(next);
    },
    [persistNextState, userUid],
  );

  const setPeriodPreset = useCallback(
    async (period: DayPeriod) => {
      const targetMin =
        period === "day"
          ? DAY_CYCLE_DEFAULT_DAY_MINUTE
          : DAY_CYCLE_DEFAULT_NIGHT_MINUTE;
      const next: DayCycleState = {
        ...stateRef.current,
        minuteOfDay: targetMin,
        updatedAt: Date.now(),
        updatedBy: userUid || "master",
      };
      return persistNextState(next);
    },
    [persistNextState, userUid],
  );

  const syncToBrasiliaNow = useCallback(async () => {
    const brtMin = getCurrentBrasiliaMinuteOfDay(new Date());
    const next: DayCycleState = {
      ...stateRef.current,
      minuteOfDay: brtMin,
      updatedAt: Date.now(),
      updatedBy: userUid || "master",
    };
    return persistNextState(next);
  }, [persistNextState, userUid]);

  const setDay = useCallback(
    async (day: number) => {
      const next = setDayCycleDay(
        stateRef.current,
        day,
        Date.now(),
        userUid || "master",
      );
      return persistNextState(next);
    },
    [persistNextState, userUid],
  );

  const resetDays = useCallback(async () => {
    const next = resetDayCycleState(
      safeRoom,
      Date.now(),
      new Date(),
      userUid || "master",
    );
    return persistNextState(next);
  }, [safeRoom, persistNextState, userUid]);

  const period = useMemo(
    () => resolveDayPeriod(state.minuteOfDay),
    [state.minuteOfDay],
  );
  const formattedTime = useMemo(
    () => formatBrasiliaTime(state.minuteOfDay),
    [state.minuteOfDay],
  );
  const nextTransition = useMemo(
    () => getNextPeriodTransition(state.minuteOfDay),
    [state.minuteOfDay],
  );
  const temperature = useMemo(
    () =>
      calculateAmbientTemperature({
        day: state.day,
        minuteOfDay: state.minuteOfDay,
      }),
    [state.day, state.minuteOfDay],
  );

  return {
    roomId: safeRoom,
    state,
    period,
    isNight: period === "night",
    formattedTime,
    temperature,
    nextTransition,
    syncStatus,
    isHydrated,
    isSaving,
    syncError,
    advanceHours,
    setTime,
    setPeriodPreset,
    syncToBrasiliaNow,
    setDay,
    resetDays,
  };
}
