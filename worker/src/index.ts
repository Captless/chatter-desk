import { TransferRoom } from "./transfer-room";

export { TransferRoom };

export interface Env {
  TRANSFER_ROOM: DurableObjectNamespace<TransferRoom>;
  ALLOWED_ORIGINS?: string;
}

const CODE_HASH = /^[a-f0-9]{64}$/;
const MAX_CIPHERTEXT_CHARS = 8_000_000;

type CreateBody = {
  codeHash: string;
  ciphertext: string;
  salt: string;
  iv: string;
  backupVersion: number;
  recordCount: number;
  exportedAt: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBase64(value: string): boolean {
  if (value.length === 0 || value.length % 4 !== 0) return false;
  try {
    atob(value);
    return true;
  } catch {
    return false;
  }
}

function parseCreateBody(value: unknown): CreateBody {
  if (!isRecord(value)) throw new Error("Expected a JSON object.");

  const {
    codeHash,
    ciphertext,
    salt,
    iv,
    backupVersion,
    recordCount,
    exportedAt,
  } = value;

  if (typeof codeHash !== "string" || !CODE_HASH.test(codeHash)) {
    throw new Error("Invalid code hash.");
  }
  if (
    typeof ciphertext !== "string" ||
    ciphertext.length > MAX_CIPHERTEXT_CHARS ||
    !isBase64(ciphertext)
  ) {
    throw new Error("Invalid ciphertext.");
  }
  if (typeof salt !== "string" || !isBase64(salt) || atob(salt).length !== 16) {
    throw new Error("Invalid salt.");
  }
  if (typeof iv !== "string" || !isBase64(iv) || atob(iv).length !== 12) {
    throw new Error("Invalid IV.");
  }
  if (
    typeof backupVersion !== "number" ||
    !Number.isInteger(backupVersion) ||
    backupVersion < 1
  ) {
    throw new Error("Invalid backup version.");
  }
  if (
    typeof recordCount !== "number" ||
    !Number.isInteger(recordCount) ||
    recordCount < 0
  ) {
    throw new Error("Invalid record count.");
  }
  if (
    typeof exportedAt !== "string" ||
    Number.isNaN(Date.parse(exportedAt))
  ) {
    throw new Error("Invalid export date.");
  }

  return {
    codeHash,
    ciphertext,
    salt,
    iv,
    backupVersion,
    recordCount,
    exportedAt,
  };
}

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers();
  const origin = request.headers.get("Origin");
  if (!origin) return headers;

  const allowed = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (allowed.includes("*") || allowed.includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Vary", "Origin");
  }
  return headers;
}

function isOriginAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get("Origin");
  if (!origin) return true;
  const allowed = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return allowed.includes("*") || allowed.includes(origin);
}

function withCors(response: Response, headers: Headers): Response {
  const next = new Response(response.body, response);
  headers.forEach((value, key) => next.headers.set(key, value));
  return next;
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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const cors = corsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      if (!isOriginAllowed(request, env)) {
        return new Response(null, { status: 403 });
      }
      const headers = new Headers(cors);
      headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
      headers.set("Access-Control-Allow-Headers", "Content-Type");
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
    if (parts[0] !== "transfer") {
      return withCors(json({ error: "Not found." }, 404), cors);
    }

    if (parts.length === 1 && request.method === "POST") {
      let body: CreateBody;
      try {
        body = parseCreateBody(await request.json());
      } catch (error) {
        return withCors(
          json(
            { error: error instanceof Error ? error.message : "Invalid request." },
            400,
          ),
          cors,
        );
      }

      const stub = env.TRANSFER_ROOM.getByName(body.codeHash);
      const response = await stub.fetch(
        new Request("https://transfer-room/create", {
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
      const stub = env.TRANSFER_ROOM.getByName(codeHash);
      const response = await stub.fetch(
        new Request("https://transfer-room/transfer", {
          method: request.method,
        }),
      );
      return withCors(response, cors);
    }

    return withCors(json({ error: "Not found." }, 404), cors);
  },
} satisfies ExportedHandler<Env>;
