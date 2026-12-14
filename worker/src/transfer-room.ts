import { DurableObject } from "cloudflare:workers";

const TRANSFER_KEY = "transfer";
const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type StoredTransfer = {
  ciphertext: string;
  salt: string;
  iv: string;
  backupVersion: number;
  recordCount: number;
  exportedAt: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function parseStoredBody(value: unknown): Omit<StoredTransfer, "createdAt" | "expiresAt" | "attempts"> {
  if (!isRecord(value)) throw new Error("Invalid transfer payload.");

  const { ciphertext, salt, iv, backupVersion, recordCount, exportedAt } = value;
  if (
    typeof ciphertext !== "string" ||
    typeof salt !== "string" ||
    typeof iv !== "string" ||
    typeof backupVersion !== "number" ||
    typeof recordCount !== "number" ||
    typeof exportedAt !== "string"
  ) {
    throw new Error("Invalid transfer payload.");
  }

  return { ciphertext, salt, iv, backupVersion, recordCount, exportedAt };
}

export class TransferRoom extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    if (request.method === "POST") return this.create(request);
    if (request.method === "GET") return this.fetchTransfer();
    if (request.method === "DELETE") return this.cancel();
    return json({ error: "Method not allowed." }, 405);
  }

  private async create(request: Request): Promise<Response> {
    let payload: ReturnType<typeof parseStoredBody>;
    try {
      payload = parseStoredBody(await request.json());
    } catch {
      return json({ error: "Invalid transfer payload." }, 400);
    }

    const existing = await this.ctx.storage.get<StoredTransfer>(TRANSFER_KEY);
    if (existing && existing.expiresAt > Date.now()) {
      return json({ error: "That code is already in use." }, 409);
    }

    const createdAt = Date.now();
    const expiresAt = createdAt + TTL_MS;
    const transfer: StoredTransfer = {
      ...payload,
      createdAt,
      expiresAt,
      attempts: 0,
    };

    await this.ctx.storage.put(TRANSFER_KEY, transfer);
    await this.ctx.storage.setAlarm(expiresAt);

    return json({ expiresAt: new Date(expiresAt).toISOString() }, 201);
  }

  private async fetchTransfer(): Promise<Response> {
    const transfer = await this.ctx.storage.get<StoredTransfer>(TRANSFER_KEY);
    if (!transfer) {
      return json({ error: "That code is invalid or expired." }, 404);
    }

    if (Date.now() >= transfer.expiresAt) {
      await this.ctx.storage.deleteAll();
      return json({ error: "That code has expired." }, 410);
    }

    if (transfer.attempts >= MAX_ATTEMPTS) {
      await this.ctx.storage.deleteAll();
      return json({ error: "That code has been used too many times." }, 429);
    }

    const attempts = transfer.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      await this.ctx.storage.deleteAll();
    } else {
      await this.ctx.storage.put(TRANSFER_KEY, { ...transfer, attempts });
    }

    return json({
      ciphertext: transfer.ciphertext,
      salt: transfer.salt,
      iv: transfer.iv,
      backupVersion: transfer.backupVersion,
      recordCount: transfer.recordCount,
      exportedAt: transfer.exportedAt,
      createdAt: new Date(transfer.createdAt).toISOString(),
      expiresAt: new Date(transfer.expiresAt).toISOString(),
      attemptsRemaining: Math.max(0, MAX_ATTEMPTS - attempts),
    });
  }

  private async cancel(): Promise<Response> {
    await this.ctx.storage.deleteAll();
    return new Response(null, { status: 204 });
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
