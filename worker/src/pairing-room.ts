import { DurableObject } from "cloudflare:workers";

const RECORD_KEY = "pairing";
const TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type StoredPairing = {
  ciphertext: string;
  salt: string;
  iv: string;
  recordCount: number;
  exportedAt: string;
  createdAt: number;
  expiresAt: number;
  attempts: number;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export class PairingRoom extends DurableObject {
  async fetch(request: Request): Promise<Response> {
    if (request.method === "POST") return this.create(request);
    if (request.method === "GET") return this.fetchPairing();
    if (request.method === "DELETE") return this.cancel();
    return json({ error: "Method not allowed." }, 405);
  }

  private async create(request: Request): Promise<Response> {
    const body = (await request.json()) as Record<string, unknown>;
    const { ciphertext, salt, iv, recordCount, exportedAt } = body;
    if (
      typeof ciphertext !== "string" ||
      typeof salt !== "string" ||
      typeof iv !== "string" ||
      typeof recordCount !== "number" ||
      typeof exportedAt !== "string"
    ) {
      return json({ error: "Invalid pairing payload." }, 400);
    }

    const existing = await this.ctx.storage.get<StoredPairing>(RECORD_KEY);
    if (existing && existing.expiresAt > Date.now()) {
      return json({ error: "That code is already in use." }, 409);
    }

    const createdAt = Date.now();
    const expiresAt = createdAt + TTL_MS;
    await this.ctx.storage.put(RECORD_KEY, {
      ciphertext,
      salt,
      iv,
      recordCount,
      exportedAt,
      createdAt,
      expiresAt,
      attempts: 0,
    } satisfies StoredPairing);
    await this.ctx.storage.setAlarm(expiresAt);
    return json({ expiresAt: new Date(expiresAt).toISOString() }, 201);
  }

  private async fetchPairing(): Promise<Response> {
    const pairing = await this.ctx.storage.get<StoredPairing>(RECORD_KEY);
    if (!pairing) return json({ error: "That code is invalid or expired." }, 404);
    if (Date.now() >= pairing.expiresAt) {
      await this.ctx.storage.deleteAll();
      return json({ error: "That code has expired." }, 410);
    }
    if (pairing.attempts >= MAX_ATTEMPTS) {
      await this.ctx.storage.deleteAll();
      return json({ error: "That code has been used too many times." }, 429);
    }

    const attempts = pairing.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      await this.ctx.storage.deleteAll();
    } else {
      await this.ctx.storage.put(RECORD_KEY, { ...pairing, attempts });
    }

    return json({
      ciphertext: pairing.ciphertext,
      salt: pairing.salt,
      iv: pairing.iv,
      recordCount: pairing.recordCount,
      exportedAt: pairing.exportedAt,
      expiresAt: new Date(pairing.expiresAt).toISOString(),
      attemptsRemaining: Math.max(0, MAX_ATTEMPTS - attempts),
    });
  }

  private async cancel(): Promise<Response> {
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.deleteAlarm();
    return new Response(null, { status: 204 });
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
