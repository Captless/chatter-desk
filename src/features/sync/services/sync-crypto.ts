import { AppError } from "../../../lib/errors";
import type { PairingPayload, SyncOpPayload } from "./sync-types";

export const SYNC_CODE_LENGTH = 8;
export const SYNC_CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const PAIR_AAD = new TextEncoder().encode("chatter-sync:v1:pair");
const OP_AAD = new TextEncoder().encode("chatter-sync:v1:op");

export function generateSyncCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(SYNC_CODE_LENGTH));
  return [...bytes]
    .map((byte) => SYNC_CODE_ALPHABET[byte % SYNC_CODE_ALPHABET.length])
    .join("");
}

export function normalizeSyncCode(value: string): string | null {
  const cleaned = value
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0");

  if (cleaned.length !== SYNC_CODE_LENGTH) return null;
  if (![...cleaned].every((character) => SYNC_CODE_ALPHABET.includes(character))) {
    return null;
  }
  return cleaned;
}

export function formatSyncCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export async function hashSyncCode(code: string): Promise<string> {
  const normalized = requireCode(code);
  return sha256Hex(new TextEncoder().encode(normalized));
}

export function createRoomId(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function createSecret(): string {
  return toBase64(crypto.getRandomValues(new Uint8Array(32)));
}

export async function encryptPairing(
  payload: PairingPayload,
  code: string,
): Promise<{ ciphertext: string; salt: string; iv: string }> {
  const normalized = requireCode(code);
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await derivePairingKey(normalized, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: PAIR_AAD },
    key,
    new TextEncoder().encode(JSON.stringify(payload)),
  );

  return {
    ciphertext: toBase64(new Uint8Array(ciphertext)),
    salt: toBase64(salt),
    iv: toBase64(iv),
  };
}

export async function decryptPairing(
  encrypted: { ciphertext: string; salt: string; iv: string },
  code: string,
): Promise<PairingPayload> {
  const normalized = requireCode(code);
  const key = await derivePairingKey(normalized, fromBase64(encrypted.salt));

  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      {
        name: "AES-GCM",
        iv: fromBase64(encrypted.iv),
        additionalData: PAIR_AAD,
      },
      key,
      fromBase64(encrypted.ciphertext),
    );
  } catch {
    throw new AppError("That code did not unlock this sync room.");
  }

  try {
    return JSON.parse(new TextDecoder().decode(plaintext)) as PairingPayload;
  } catch {
    throw new AppError("That sync payload is damaged.");
  }
}

export async function encryptOp(
  payload: SyncOpPayload,
  roomKey: string,
): Promise<string> {
  const key = await importRoomKey(roomKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: OP_AAD },
    key,
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  return toBase64(concat(iv, new Uint8Array(ciphertext)));
}

export async function decryptOp(
  value: string,
  roomKey: string,
): Promise<SyncOpPayload> {
  const bytes = fromBase64(value);
  const iv = bytes.slice(0, IV_BYTES);
  const ciphertext = bytes.slice(IV_BYTES);
  const key = await importRoomKey(roomKey);

  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: OP_AAD },
      key,
      ciphertext,
    );
  } catch {
    throw new AppError("Could not decrypt a sync change.");
  }

  return JSON.parse(new TextDecoder().decode(plaintext)) as SyncOpPayload;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

function requireCode(code: string): string {
  const normalized = normalizeSyncCode(code);
  if (!normalized) throw new AppError("Enter the 8-character sync code.");
  return normalized;
}

async function derivePairingKey(
  code: string,
  salt: Uint8Array<ArrayBuffer>,
): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(code),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function importRoomKey(roomKey: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    fromBase64(roomKey),
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
}

async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function concat(first: Uint8Array, second: Uint8Array): Uint8Array<ArrayBuffer> {
  const result = new Uint8Array(first.length + second.length);
  result.set(first);
  result.set(second, first.length);
  return result;
}
