/**
 * Runs the built app against a throwaway SQLite file. Nothing here can reach the development
 * or hosted database: every database variable is overridden before anything is imported.
 */
import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createClient } from "@libsql/client";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "attendance-test-"));
const ENV = {
  TARGET_DB: "local",
  DATABASE_URL: `file:${path.join(dir, "test.db")}`,
  TURSO_DATABASE_URL: "",
  TURSO_AUTH_TOKEN: "",
};
Object.assign(process.env, ENV);

let server: ChildProcess | undefined;
export let baseUrl = "";

async function freePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = net.createServer().listen(0, () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

export async function start() {
  if (!fs.existsSync(".next/BUILD_ID")) throw new Error("Run `npm run build` first");

  const client = createClient({ url: ENV.DATABASE_URL });
  const migrations = path.resolve("prisma/migrations");
  for (const name of fs.readdirSync(migrations).sort()) {
    const file = path.join(migrations, name, "migration.sql");
    if (fs.existsSync(file)) await client.executeMultiple(fs.readFileSync(file, "utf8"));
  }
  client.close();

  const port = await freePort();
  baseUrl = `http://127.0.0.1:${port}`;
  let output = "";
  server = spawn("node_modules/.bin/next", ["start", "-p", String(port)], {
    env: { ...process.env, ...ENV, NODE_ENV: "production" },
    stdio: "pipe",
  });
  server.stdout?.on("data", (d) => (output += d));
  server.stderr?.on("data", (d) => (output += d));

  for (let i = 0; i < 150; i++) {
    if (await fetch(`${baseUrl}/login`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Server did not start:\n${output}`);
}

export async function stop() {
  server?.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 300));
  fs.rmSync(dir, { recursive: true, force: true });
}

let nextIp = 1;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
export interface Result {
  status: number;
  data: Json;
  error: string;
  code?: string;
  raw: Response;
}

/** A browser: keeps cookies, and has its own IP address for rate limiting. */
export class Browser {
  cookies = new Map<string, string>();
  private ip = `10.0.0.${nextIp++}`;

  async send(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const raw = await fetch(baseUrl + url, {
      method,
      redirect: "manual",
      headers: {
        "x-forwarded-for": this.ip,
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
      },
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    });
    for (const cookie of raw.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(cookie)!;
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    return raw;
  }

  async call(method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<Result> {
    const raw = await this.send(method, url, body, headers);
    const json = (await raw.json()) as Json;
    return { status: raw.status, data: json.data, error: json.error, code: json.code, raw };
  }

  get = (url: string) => this.call("GET", url);
  post = (url: string, body?: unknown) => this.call("POST", url, body);
  patch = (url: string, body?: unknown) => this.call("PATCH", url, body);
  delete = (url: string, body?: unknown) => this.call("DELETE", url, body);

  async login(employeeCode: string, password: string, portal?: string) {
    return this.post("/api/auth/login", { employeeCode, password, portal });
  }
}
