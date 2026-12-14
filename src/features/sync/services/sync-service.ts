import { AppError } from "../../../lib/errors";

export type PairingRecord = {
  ciphertext: string;
  salt: string;
  iv: string;
  recordCount: number;
  exportedAt: string;
  expiresAt: string;
};

export type RemoteOp = {
  seq: number;
  id: string;
  payload: string;
};

export type PullResult = {
  ops: RemoteOp[];
  headSeq: number;
  hasMore: boolean;
};

export function isSyncConfigured(): boolean {
  return syncBaseUrl().length > 0;
}

export async function createPairingRecord(
  codeHash: string,
  encrypted: { ciphertext: string; salt: string; iv: string },
  recordCount: number,
  exportedAt: string,
): Promise<{ expiresAt: string }> {
  return request("/pairings", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ codeHash, ...encrypted, recordCount, exportedAt }),
  });
}

export async function fetchPairingRecord(
  codeHash: string,
): Promise<PairingRecord> {
  return request(`/pairings/${codeHash}`);
}

export async function deletePairingRecord(codeHash: string): Promise<void> {
  await request<void>(`/pairings/${codeHash}`, { method: "DELETE" });
}

export async function initRoom(
  roomId: string,
  authToken: string,
): Promise<{ headSeq: number }> {
  return request(`/sync/${roomId}/init`, {
    method: "POST",
    headers: authorization(authToken),
  });
}

export async function getRoomHead(
  roomId: string,
  authToken: string,
): Promise<{ headSeq: number }> {
  return request(`/sync/${roomId}/head`, {
    headers: authorization(authToken),
  });
}

export async function pushOps(
  roomId: string,
  authToken: string,
  ops: Array<{ id: string; payload: string }>,
): Promise<{ headSeq: number }> {
  return request(`/sync/${roomId}/ops`, {
    method: "POST",
    headers: {
      ...authorization(authToken),
      "content-type": "application/json",
    },
    body: JSON.stringify({ ops }),
  });
}

export async function pullOps(
  roomId: string,
  authToken: string,
  after: number,
  limit = 100,
): Promise<PullResult> {
  return request(`/sync/${roomId}/ops?after=${after}&limit=${limit}`, {
    headers: authorization(authToken),
  });
}

function authorization(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = syncBaseUrl();
  if (!base) {
    throw new AppError("Device sync is not set up on this deployment.");
  }

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, init);
  } catch {
    throw new AppError("Could not reach the sync service. Check your connection.");
  }

  if (!response.ok) {
    throw new AppError(await errorMessage(response));
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function errorMessage(response: Response): Promise<string> {
  if (response.status === 401) return "This device is not authorized for that sync room.";
  if (response.status === 403) return "The sync service rejected this origin.";
  if (response.status === 404) return "That sync code is invalid or expired.";
  if (response.status === 409) return "That sync code is already in use.";
  if (response.status === 410) return "That sync code has expired.";
  if (response.status === 429) return "Too many attempts. Create a new code.";

  try {
    const body = (await response.json()) as unknown;
    if (
      typeof body === "object" &&
      body !== null &&
      "error" in body &&
      typeof body.error === "string"
    ) {
      return body.error;
    }
  } catch {
    // Fall through.
  }
  return "The sync service could not complete that request.";
}

function syncBaseUrl(): string {
  const value = import.meta.env.VITE_SYNC_URL;
  return typeof value === "string" ? value.replace(/\/+$/, "") : "";
}
