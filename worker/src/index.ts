import { PairingRoom } from "./pairing-room";
import { SyncRoom } from "./sync-room";

export { PairingRoom, SyncRoom };

export interface Env {
  PAIRING_ROOM: DurableObjectNamespace<PairingRoom>;
  SYNC_ROOM: DurableObjectNamespace<SyncRoom>;
  ALLOWED_ORIGINS?: string;
}

const CODE_HASH = /^[a-f0-9]{64}$/;
const ROOM_ID = /^[a-f0-9]{32}$/;
const MAX_PAIRING_BYTES = 12_000_000;
const MAX_OPS_BYTES = 2_000_000;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  if (!origin) return headers;
  if (allowedOrigins(env).includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  return headers;
}

function isOriginAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get("Origin");
  return !origin || allowedOrigins(env).includes(origin);
}

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function withCors(response: Response, headers: Headers): Response {
  const next = new Response(response.body, response);
  headers.forEach((value, key) => next.headers.set(key, value));
  return next;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      if (!isOriginAllowed(request, env)) return new Response(null, { status: 403 });
      const headers = new Headers(cors);
      headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      headers.set("Access-Control-Max-Age", "86400");
      return new Response(null, { status: 204, headers });
    }

    if (!isOriginAllowed(request, env)) {
      return json({ error: "Origin not allowed." }, 403);
    }

    if (url.pathname === "/health" && request.method === "GET") {
      return withCors(json({ ok: true }), cors);
    }

    const parts = url.pathname.split("/").filter(Boolean);

    if (parts[0] === "pairings") {
      if (parts.length === 1 && request.method === "POST") {
        if (Number(request.headers.get("content-length") ?? 0) > MAX_PAIRING_BYTES) {
          return withCors(json({ error: "Pairing payload too large." }, 413), cors);
        }
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return withCors(json({ error: "Invalid JSON." }, 400), cors);
        }
        const codeHash =
          typeof body === "object" && body !== null && "codeHash" in body
            ? body.codeHash
            : null;
        if (typeof codeHash !== "string" || !CODE_HASH.test(codeHash)) {
          return withCors(json({ error: "Invalid code hash." }, 400), cors);
        }
        const stub = env.PAIRING_ROOM.getByName(codeHash);
        const response = await stub.fetch(
          new Request("https://pairing-room/pairing", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          }),
        );
        return withCors(response, cors);
      }

      const codeHash = parts[1];
      if (
        parts.length === 2 &&
        codeHash &&
        CODE_HASH.test(codeHash) &&
        (request.method === "GET" || request.method === "DELETE")
      ) {
        const stub = env.PAIRING_ROOM.getByName(codeHash);
        const response = await stub.fetch(
          new Request("https://pairing-room/pairing", { method: request.method }),
        );
        return withCors(response, cors);
      }
    }

    const roomId = parts[1];
    if (parts[0] === "sync" && roomId && ROOM_ID.test(roomId)) {
      const action = parts[2];
      if (
        parts.length === 3 &&
        (action === "init" || action === "head" || action === "ops")
      ) {
        if (action === "ops" && request.method === "POST") {
          if (Number(request.headers.get("content-length") ?? 0) > MAX_OPS_BYTES) {
            return withCors(json({ error: "Operation batch too large." }, 413), cors);
          }
        }
        const stub = env.SYNC_ROOM.getByName(roomId);
        const response = await stub.fetch(
          new Request(`https://sync-room/${action}${url.search}`, request),
        );
        return withCors(response, cors);
      }
    }

    return withCors(json({ error: "Not found." }, 404), cors);
  },
} satisfies ExportedHandler<Env>;
