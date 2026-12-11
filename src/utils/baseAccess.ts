import type {
  BaseAccessRequest,
  BaseAccessRequestStatus,
  BaseAccessRoomState,
  BaseMemberState,
} from "../types/baseAccess";
import { sanitizeRoomKey } from "./tabletopCustomization";

export const BASE_ACCESS_RECORD_PREFIX = "BASE_ACCESS_";

/**
 * Tag oficial em código atribuída ao jogador quando o Mestre libera o acesso à Base.
 */
export const IN_BASE_TAG = "está na base" as const;

export function getBaseAccessRecordId(roomId: string): string {
  return `${BASE_ACCESS_RECORD_PREFIX}${sanitizeRoomKey(roomId)}`;
}

export function getBaseAccessLocalKey(roomId: string): string {
  return `carnamal_base_access_${sanitizeRoomKey(roomId)}_v1`;
}

export function createDefaultBaseAccessState(
  roomId: string,
  now: number = 0,
  resetEpoch: number = 0,
): BaseAccessRoomState {
  return {
    roomId: sanitizeRoomKey(roomId),
    requests: {},
    members: {},
    resetEpoch: Number.isFinite(resetEpoch) && resetEpoch >= 0 ? Math.floor(resetEpoch) : 0,
    updatedAt: Number.isFinite(now) && now >= 0 ? Math.floor(now) : 0,
  };
}

function normalizeTagsList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
  }
  return out;
}

export function hasBaseTag(tags: unknown): boolean {
  return normalizeTagsList(tags).includes(IN_BASE_TAG);
}

export function ensureBaseTag(tags: unknown): string[] {
  const list = normalizeTagsList(tags);
  if (list.includes(IN_BASE_TAG)) return list;
  return [...list, IN_BASE_TAG];
}

export function removeBaseTag(tags: unknown): string[] {
  return normalizeTagsList(tags).filter((tag) => tag !== IN_BASE_TAG);
}

function normalizeRequestStatus(raw: unknown): BaseAccessRequestStatus {
  if (raw === "approved" || raw === "denied") return raw;
  return "pending";
}

function normalizeBaseAccessRequest(
  raw: unknown,
  fallbackPlayerId: string,
): BaseAccessRequest | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const playerId =
    typeof obj.playerId === "string" && obj.playerId.trim()
      ? obj.playerId.trim().slice(0, 128)
      : fallbackPlayerId.trim().slice(0, 128);
  if (!playerId) return null;

  const requestedAt = Number(obj.requestedAt);
  const resolvedAt = Number(obj.resolvedAt);

  return {
    id:
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 128)
        : `base_req_${playerId}`,
    playerId,
    playerName:
      typeof obj.playerName === "string" && obj.playerName.trim()
        ? obj.playerName.trim().slice(0, 80)
        : "Jogador",
    status: normalizeRequestStatus(obj.status),
    requestedAt:
      Number.isFinite(requestedAt) && requestedAt > 0
        ? Math.floor(requestedAt)
        : 0,
    resolvedAt:
      Number.isFinite(resolvedAt) && resolvedAt > 0
        ? Math.floor(resolvedAt)
        : undefined,
    resolvedBy:
      typeof obj.resolvedBy === "string" && obj.resolvedBy.trim()
        ? obj.resolvedBy.trim().slice(0, 96)
        : undefined,
  };
}

function normalizeBaseMemberState(
  raw: unknown,
  fallbackPlayerId: string,
): BaseMemberState | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const playerId =
    typeof obj.playerId === "string" && obj.playerId.trim()
      ? obj.playerId.trim().slice(0, 128)
      : fallbackPlayerId.trim().slice(0, 128);
  if (!playerId) return null;

  const unlocked = Boolean(obj.unlocked);
  const inBase = unlocked && obj.inBase !== false;
  const baseTags = normalizeTagsList(obj.tags);
  const tags = inBase ? ensureBaseTag(baseTags) : removeBaseTag(baseTags);
  const approvedAt = Number(obj.approvedAt);

  return {
    playerId,
    playerName:
      typeof obj.playerName === "string" && obj.playerName.trim()
        ? obj.playerName.trim().slice(0, 80)
        : "Jogador",
    unlocked,
    inBase,
    tag: inBase ? IN_BASE_TAG : null,
    tags,
    approvedAt:
      Number.isFinite(approvedAt) && approvedAt > 0
        ? Math.floor(approvedAt)
        : 0,
    approvedBy:
      typeof obj.approvedBy === "string" && obj.approvedBy.trim()
        ? obj.approvedBy.trim().slice(0, 96)
        : undefined,
  };
}

export function normalizeBaseAccessState(
  raw: unknown,
  roomId: string,
): BaseAccessRoomState {
  const safeRoom = sanitizeRoomKey(roomId);
  if (!raw || typeof raw !== "object") {
    return createDefaultBaseAccessState(safeRoom, 0);
  }
  const obj = raw as Record<string, unknown>;
  const requests: Record<string, BaseAccessRequest> = {};
  if (obj.requests && typeof obj.requests === "object") {
    for (const [key, val] of Object.entries(
      obj.requests as Record<string, unknown>,
    )) {
      const normalized = normalizeBaseAccessRequest(val, key);
      if (normalized) {
        requests[normalized.playerId] = normalized;
      }
    }
  }

  const members: Record<string, BaseMemberState> = {};
  if (obj.members && typeof obj.members === "object") {
    for (const [key, val] of Object.entries(
      obj.members as Record<string, unknown>,
    )) {
      const normalized = normalizeBaseMemberState(val, key);
      if (normalized) {
        members[normalized.playerId] = normalized;
      }
    }
  }

  const updatedAt = Number(obj.updatedAt);
  const resetEpoch = Number(obj.resetEpoch);

  return {
    roomId: safeRoom,
    requests,
    members,
    resetEpoch:
      Number.isFinite(resetEpoch) && resetEpoch >= 0 ? Math.floor(resetEpoch) : 0,
    updatedAt:
      Number.isFinite(updatedAt) && updatedAt >= 0 ? Math.floor(updatedAt) : 0,
  };
}

/**
 * Faz merge não-destrutivo entre dois snapshots de sala por timestamp de cada entrada,
 * evitando que pedidos simultâneos de jogadores diferentes se sobrescrevam.
 */
export function mergeBaseAccessStates(
  base: BaseAccessRoomState,
  incoming: BaseAccessRoomState,
): BaseAccessRoomState {
  const baseEpoch = base.resetEpoch ?? 0;
  const incomingEpoch = incoming.resetEpoch ?? 0;
  if (incomingEpoch > baseEpoch) {
    return {
      ...incoming,
      roomId: base.roomId,
      resetEpoch: incomingEpoch,
    };
  }
  if (incomingEpoch < baseEpoch) {
    return base;
  }

  const requests: Record<string, BaseAccessRequest> = { ...base.requests };
  for (const [pid, incReq] of Object.entries(incoming.requests)) {
    const curReq = requests[pid];
    if (!curReq) {
      requests[pid] = incReq;
      continue;
    }
    const curTs = Math.max(curReq.requestedAt, curReq.resolvedAt ?? 0);
    const incTs = Math.max(incReq.requestedAt, incReq.resolvedAt ?? 0);
    if (incTs >= curTs) {
      requests[pid] = incReq;
    }
  }

  const members: Record<string, BaseMemberState> = { ...base.members };
  for (const [pid, incMem] of Object.entries(incoming.members)) {
    const curMem = members[pid];
    if (!curMem || incMem.approvedAt >= curMem.approvedAt) {
      members[pid] = incMem;
    }
  }

  return {
    roomId: base.roomId,
    requests,
    members,
    resetEpoch: baseEpoch,
    updatedAt: Math.max(base.updatedAt, incoming.updatedAt),
  };
}

export function resetBaseAccessState(
  state: BaseAccessRoomState,
  now: number = Date.now(),
): BaseAccessRoomState {
  const nextEpoch = Math.max(0, Math.floor(state.resetEpoch ?? 0)) + 1;
  return {
    roomId: state.roomId,
    requests: {},
    members: {},
    resetEpoch: nextEpoch,
    updatedAt: Number.isFinite(now) && now > 0 ? Math.floor(now) : Date.now(),
  };
}

export function upsertBaseAccessRequest(
  state: BaseAccessRoomState,
  params: {
    playerId: string;
    playerName: string;
    now?: number;
  },
): BaseAccessRoomState {
  const playerId = params.playerId.trim();
  if (!playerId) return state;
  const now = params.now ?? Date.now();
  const safeName = params.playerName.trim().slice(0, 80) || "Jogador";

  const nextReq: BaseAccessRequest = {
    id: `base_req_${playerId}_${now}`,
    playerId,
    playerName: safeName,
    status: "pending",
    requestedAt: now,
  };

  return {
    ...state,
    requests: {
      ...state.requests,
      [playerId]: nextReq,
    },
    updatedAt: now,
  };
}

export function approveBaseAccessRequest(
  state: BaseAccessRoomState,
  params: {
    playerId: string;
    approvedBy?: string;
    now?: number;
  },
): BaseAccessRoomState {
  const playerId = params.playerId.trim();
  if (!playerId) return state;
  const now = params.now ?? Date.now();
  const existingReq = state.requests[playerId];
  const existingMem = state.members[playerId];
  const playerName =
    existingReq?.playerName || existingMem?.playerName || "Jogador";

  const nextReq: BaseAccessRequest = {
    id: existingReq?.id || `base_req_${playerId}`,
    playerId,
    playerName,
    status: "approved",
    requestedAt: existingReq?.requestedAt || now,
    resolvedAt: now,
    resolvedBy: params.approvedBy || "master",
  };

  const nextMember: BaseMemberState = {
    playerId,
    playerName,
    unlocked: true,
    inBase: true,
    tag: IN_BASE_TAG,
    tags: ensureBaseTag(existingMem?.tags),
    approvedAt: now,
    approvedBy: params.approvedBy || "master",
  };

  return {
    ...state,
    requests: {
      ...state.requests,
      [playerId]: nextReq,
    },
    members: {
      ...state.members,
      [playerId]: nextMember,
    },
    updatedAt: now,
  };
}

export function denyBaseAccessRequest(
  state: BaseAccessRoomState,
  params: {
    playerId: string;
    resolvedBy?: string;
    now?: number;
  },
): BaseAccessRoomState {
  const playerId = params.playerId.trim();
  if (!playerId) return state;
  const existingReq = state.requests[playerId];
  if (!existingReq) return state;
  const now = params.now ?? Date.now();

  return {
    ...state,
    requests: {
      ...state.requests,
      [playerId]: {
        ...existingReq,
        status: "denied",
        resolvedAt: now,
        resolvedBy: params.resolvedBy || "master",
      },
    },
    updatedAt: now,
  };
}

/**
 * Remove o jogador da Base (revoga acesso ativo e limpa a tag "está na base"),
 * preservando um timestamp mais novo (`approvedAt: now`) para que o merge distribuído
 * nunca reative uma entrada anterior.
 */
export function leaveBaseAccess(
  state: BaseAccessRoomState,
  params: {
    playerId: string;
    playerName?: string;
    now?: number;
  },
): BaseAccessRoomState {
  const playerId = params.playerId.trim();
  if (!playerId) return state;
  const now = params.now ?? Date.now();
  const existingMem = state.members[playerId];
  const existingReq = state.requests[playerId];
  const playerName =
    params.playerName?.trim().slice(0, 80) ||
    existingMem?.playerName ||
    existingReq?.playerName ||
    "Jogador";

  const nextMember: BaseMemberState = {
    playerId,
    playerName,
    unlocked: false,
    inBase: false,
    tag: null,
    tags: removeBaseTag(existingMem?.tags),
    approvedAt: Math.max(now, (existingMem?.approvedAt ?? 0) + 1),
    approvedBy: undefined,
  };

  return {
    ...state,
    members: {
      ...state.members,
      [playerId]: nextMember,
    },
    updatedAt: now,
  };
}

export function getPendingBaseAccessRequests(
  state: BaseAccessRoomState,
): BaseAccessRequest[] {
  return Object.values(state.requests)
    .filter((req) => req.status === "pending")
    .sort((a, b) => a.requestedAt - b.requestedAt);
}

export function areBaseAccessStatesEqual(
  a: BaseAccessRoomState,
  b: BaseAccessRoomState,
): boolean {
  if (a.roomId !== b.roomId) return false;
  if ((a.resetEpoch ?? 0) !== (b.resetEpoch ?? 0)) return false;
  return (
    JSON.stringify({ requests: a.requests, members: a.members }) ===
    JSON.stringify({ requests: b.requests, members: b.members })
  );
}
