import { AppError } from "../../../lib/errors";
import type { BackupFile } from "./backup-service";
import {
  decryptBackup,
  encryptBackup,
  generateTransferCode,
  hashTransferCode,
  type TransferPayload,
} from "./transfer-crypto";

type CreateResponse = {
  expiresAt: string;
};

export type ReceivedTransfer = {
  backup: BackupFile;
  expiresAt: string;
  recordCount: number;
};

export function isTransferConfigured(): boolean {
  return transferBaseUrl().length > 0;
}

export async function createTransfer(
  backup: BackupFile,
  code = generateTransferCode(),
): Promise<{ code: string; expiresAt: string }> {
  const encrypted = await encryptBackup(backup, code);
  const codeHash = await hashTransferCode(code);

  const response = await request<CreateResponse>("/transfer", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ codeHash, ...encrypted }),
  });

  return { code, expiresAt: response.expiresAt };
}

export async function fetchTransfer(code: string): Promise<ReceivedTransfer> {
  const codeHash = await hashTransferCode(code);
  const payload = await request<TransferPayload>(`/transfer/${codeHash}`);
  const backup = await decryptBackup(payload, code);

  return {
    backup,
    expiresAt: payload.expiresAt,
    recordCount: payload.recordCount,
  };
}

export async function deleteTransfer(code: string): Promise<void> {
  const codeHash = await hashTransferCode(code);
  await request<void>(`/transfer/${codeHash}`, { method: "DELETE" });
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const base = transferBaseUrl();
  if (!base) {
    throw new AppError("Device transfer is not set up on this deployment.");
  }

  let response: Response;
  try {
    response = await fetch(`${base}${path}`, init);
  } catch {
    throw new AppError("Could not reach the transfer service. Check your connection.");
  }

  if (!response.ok) {
    throw new AppError(await errorMessage(response));
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function errorMessage(response: Response): Promise<string> {
  if (response.status === 404) return "That code is invalid or expired.";
  if (response.status === 410) return "That code has expired.";
  if (response.status === 429) {
    return "That code has been used too many times. Create a new one.";
  }
  if (response.status === 409) return "That code is already in use. Try again.";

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
    // Fall through to the generic message.
  }
  return "The transfer service could not complete that request.";
}

function transferBaseUrl(): string {
  const value = import.meta.env.VITE_TRANSFER_URL;
  return typeof value === "string" ? value.replace(/\/+$/, "") : "";
}
