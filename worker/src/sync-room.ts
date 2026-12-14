import { DurableObject } from "cloudflare:workers";
import type { Env } from "./index";

const MAX_OPS_PER_REQUEST = 100;
const MAX_OP_CHARS = 1_000_000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export class SyncRoom extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS ops (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        op_id TEXT NOT NULL UNIQUE,
        payload TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
    );
    this.ctx.storage.sql.exec(
      `CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    );
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === "/init" && request.method === "POST") return this.init(request);
    if (url.pathname === "/head" && request.method === "GET") return this.head(request);
    if (url.pathname === "/ops" && request.method === "POST") return this.push(request);
    if (url.pathname === "/ops" && request.method === "GET") return this.pull(request, url);
    return json({ error: "Not found." }, 404);
  }

  private async init(request: Request): Promise<Response> {
    const token = bearer(request);
    if (!token) return json({ error: "Missing sync token." }, 401);
    const hash = await sha256(token);
    const existing = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM meta WHERE key = 'auth_hash'")
      .toArray()[0];

    if (existing) {
      if (existing.value !== hash) return json({ error: "Invalid sync token." }, 401);
    } else {
      this.ctx.storage.sql.exec(
        "INSERT INTO meta (key, value) VALUES ('auth_hash', ?)",
        hash,
      );
    }

    return json({ headSeq: this.currentHead() });
  }

  private async head(request: Request): Promise<Response> {
    if (!(await this.authorized(request))) return json({ error: "Invalid sync token." }, 401);
    return json({ headSeq: this.currentHead() });
  }

  private async push(request: Request): Promise<Response> {
    if (!(await this.authorized(request))) return json({ error: "Invalid sync token." }, 401);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return json({ error: "Invalid JSON." }, 400);
    }

    const ops =
      typeof body === "object" && body !== null && "ops" in body ? body.ops : null;
    if (!Array.isArray(ops) || ops.length > MAX_OPS_PER_REQUEST) {
      return json({ error: "Invalid operation batch." }, 400);
    }

    for (const op of ops) {
      if (
        typeof op !== "object" ||
        op === null ||
        !("id" in op) ||
        !("payload" in op) ||
        typeof op.id !== "string" ||
        op.id.length === 0 ||
        op.id.length > 100 ||
        typeof op.payload !== "string" ||
        op.payload.length > MAX_OP_CHARS
      ) {
        return json({ error: "Invalid operation." }, 400);
      }
      this.ctx.storage.sql.exec(
        "INSERT OR IGNORE INTO ops (op_id, payload, created_at) VALUES (?, ?, ?)",
        op.id,
        op.payload,
        Date.now(),
      );
    }

    return json({ headSeq: this.currentHead() });
  }

  private async pull(request: Request, url: URL): Promise<Response> {
    if (!(await this.authorized(request))) return json({ error: "Invalid sync token." }, 401);

    const after = Number(url.searchParams.get("after") ?? "0");
    const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit") ?? "100")));
    if (!Number.isInteger(after) || after < 0 || !Number.isInteger(limit)) {
      return json({ error: "Invalid cursor." }, 400);
    }

    const rows = this.ctx.storage.sql
      .exec<{ seq: number; op_id: string; payload: string }>(
        "SELECT seq, op_id, payload FROM ops WHERE seq > ? ORDER BY seq LIMIT ?",
        after,
        limit + 1,
      )
      .toArray();

    const hasMore = rows.length > limit;
    return json({
      ops: rows.slice(0, limit).map((row) => ({
        seq: row.seq,
        id: row.op_id,
        payload: row.payload,
      })),
      headSeq: this.currentHead(),
      hasMore,
    });
  }

  private currentHead(): number {
    const row = this.ctx.storage.sql
      .exec<{ head: number }>("SELECT COALESCE(MAX(seq), 0) AS head FROM ops")
      .toArray()[0];
    return row?.head ?? 0;
  }

  private async authorized(request: Request): Promise<boolean> {
    const token = bearer(request);
    if (!token) return false;
    const hash = await sha256(token);
    const row = this.ctx.storage.sql
      .exec<{ value: string }>("SELECT value FROM meta WHERE key = 'auth_hash'")
      .toArray()[0];
    return row?.value === hash;
  }
}

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  return header.startsWith("Bearer ") ? header.slice(7) : null;
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
