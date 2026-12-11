export type BaseAccessRequestStatus = "pending" | "approved" | "denied";

export interface BaseAccessRequest {
  id: string;
  playerId: string;
  playerName: string;
  status: BaseAccessRequestStatus;
  requestedAt: number;
  resolvedAt?: number;
  resolvedBy?: string;
}

export interface BaseMemberState {
  playerId: string;
  playerName: string;
  unlocked: boolean;
  inBase: boolean;
  /** Tag oficial em código aplicada ao jogador ao ser liberado na Base ("está na base"). */
  tag: string | null;
  tags: string[];
  approvedAt: number;
  approvedBy?: string;
}

export interface BaseAccessRoomState {
  roomId: string;
  requests: Record<string, BaseAccessRequest>;
  members: Record<string, BaseMemberState>;
  resetEpoch?: number;
  updatedAt: number;
}

export interface BaseAccessActionResult {
  ok: boolean;
  error?: string;
}
