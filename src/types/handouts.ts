export type HandoutType = "documento" | "imagem" | "texto" | "pista" | "outro";

export type HandoutVisibility = "private" | "all" | "individual";

export interface HandoutFolder {
  id: string;
  name: string;
  createdAt: number;
}

export interface HandoutItem {
  id: string;
  title: string;
  description?: string;
  type: HandoutType;
  folderId: string | null;
  content: string;
  imageUrl?: string;
  hasBackSide?: boolean;
  backText?: string;
  backImageUrl?: string;
  secretText?: string;
  secretImageUrl?: string;
  secretRevealed: boolean;
  visibility: HandoutVisibility;
  sharedWith: string[];
  createdAt: number;
  updatedAt: number;
  sharedAt?: number;
  secretRevealedAt?: number;
}

export interface HandoutsVaultData {
  folders: HandoutFolder[];
  handouts: HandoutItem[];
  updatedAt: number;
}

export interface HandoutBroadcastEvent {
  eventId: string;
  action: "shared" | "secret_revealed" | "updated" | "deleted";
  handoutId: string;
  title: string;
  type: HandoutType;
  visibility: HandoutVisibility;
  sharedWith: string[];
  timestamp: number;
}

export const HANDOUT_MASTER_RECORD_ID = "HANDOUTS_MASTER";
export const HANDOUT_SHARED_RECORD_ID = "HANDOUTS_SHARED";
export const HANDOUT_INDIV_PREFIX = "HANDOUTS_INDIV_";

export const HANDOUT_TYPE_META: Record<
  HandoutType,
  { label: string; shortLabel: string }
> = {
  documento: { label: "Documentos e Cartas", shortLabel: "Documento" },
  imagem: { label: "Imagens e Fotografias", shortLabel: "Imagem" },
  texto: { label: "Textos e Anotações", shortLabel: "Texto" },
  pista: { label: "Pistas e Evidências", shortLabel: "Pista" },
  outro: { label: "Outros Materiais", shortLabel: "Outro" },
};

export const sanitizeHandoutForPlayer = (item: HandoutItem): HandoutItem => {
  const revealed = Boolean(item.secretRevealed);
  return {
    ...item,
    secretText: revealed ? item.secretText || "" : "",
    secretImageUrl: revealed ? item.secretImageUrl || "" : "",
  };
};

export const normalizeHandoutItem = (raw: any): HandoutItem => {
  const validTypes: HandoutType[] = [
    "documento",
    "imagem",
    "texto",
    "pista",
    "outro",
  ];
  const validVis: HandoutVisibility[] = ["private", "all", "individual"];

  const type: HandoutType = validTypes.includes(raw?.type)
    ? raw.type
    : "documento";
  const visibility: HandoutVisibility = validVis.includes(raw?.visibility)
    ? raw.visibility
    : "private";

  return {
    id: String(raw?.id || crypto.randomUUID()),
    title: String(raw?.title || "Sem título"),
    description: raw?.description ? String(raw.description) : "",
    type,
    folderId: raw?.folderId ? String(raw.folderId) : null,
    content: String(raw?.content || ""),
    imageUrl: raw?.imageUrl ? String(raw.imageUrl) : "",
    hasBackSide: Boolean(raw?.hasBackSide),
    backText: raw?.backText ? String(raw.backText) : "",
    backImageUrl: raw?.backImageUrl ? String(raw.backImageUrl) : "",
    secretText: raw?.secretText ? String(raw.secretText) : "",
    secretImageUrl: raw?.secretImageUrl ? String(raw.secretImageUrl) : "",
    secretRevealed: Boolean(raw?.secretRevealed),
    visibility,
    sharedWith: Array.isArray(raw?.sharedWith)
      ? raw.sharedWith.map((s: any) => String(s))
      : [],
    createdAt: Number(raw?.createdAt) || Date.now(),
    updatedAt: Number(raw?.updatedAt) || Date.now(),
    sharedAt: raw?.sharedAt ? Number(raw.sharedAt) : undefined,
    secretRevealedAt: raw?.secretRevealedAt
      ? Number(raw.secretRevealedAt)
      : undefined,
  };
};

export const normalizeHandoutFolders = (raw: any): HandoutFolder[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((f) => f && f.id && f.name)
    .map((f) => ({
      id: String(f.id),
      name: String(f.name).trim(),
      createdAt: Number(f.createdAt) || Date.now(),
    }));
};
