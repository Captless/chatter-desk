import { AppError } from "../../../lib/errors";
import { backupRowCount, parseBackup, type BackupFile } from "./backup-service";

export const TRANSFER_CODE_LENGTH = 8;
export const TRANSFER_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const AAD = new TextEncoder().encode("chatter-desk-transfer:v1");

export type EncryptedTransfer = {
  ciphertext: string;
  salt: string;
  iv: string;
  backupVersion: number;
  recordCount: number;
  exportedAt: string;
};

export type TransferPayload = EncryptedTransfer & {
  createdAt: string;
  expiresAt: string;
  attemptsRemaining: number;
};

export function generateTransferCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(TRANSFER_CODE_LENGTH));
  return [...bytes]
    .map((byte) => TRANSFER_CODE_ALPHABET[byte % TRANSFER_CODE_ALPHABET.length])
    .join("");
}

export function normalizeTransferCode(value: string): string | null {
  const cleaned = value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");

  if (cleaned.length !== TRANSFER_CODE_LENGTH) return null;
  if (![...cleaned].every((character) => TRANSFER_CODE_ALPHABET.includes(character))) {
    return null;
  }
  return cleaned;
}

export function formatTransferCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export async function hashTransferCode(code: string): Promise<string> {
  const normalized = requireCode(code);
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(normalized),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export async function encryptBackup(
  backup: BackupFile,
  code: string,
): Promise<EncryptedTransfer> {
  const normalized = requireCode(code);
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(normalized, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(backup));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: AAD },
    key,
    plaintext,
  );

  return {
    ciphertext: toBase64(new Uint8Array(ciphertext)),
    salt: toBase64(salt),
    iv: toBase64(iv),
    backupVersion: backup.version,
    recordCount: backupRowCount(backup),
    exportedAt: backup.exportedAt,
  };
}

export async function decryptBackup(
  payload: EncryptedTransfer,
  code: string,
): Promise<BackupFile> {
  const normalized = requireCode(code);
  const key = await deriveKey(normalized, fromBase64(payload.salt));

  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(payload.iv),
        additionalData: AAD,
      },
      key,
      fromBase64(payload.ciphertext),
    );
  } catch {
    throw new AppError("That code did not unlock this transfer.");
  }

  return parseBackup(new TextDecoder().decode(plaintext));
}

function requireCode(code: string): string {
  const normalized = normalizeTransferCode(code);
  if (!normalized) {
    throw new AppError("Enter the 8-character transfer code.");
  }
  return normalized;
}

async function deriveKey(code: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(code),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
