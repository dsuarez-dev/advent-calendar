import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import test from "node:test";
import { EncryptJWT } from "jose";
import next from "next";
import { GOOGLE_ISSUER } from "../../lib/auth/google.mts";
import { parseCalendarConfig } from "../../lib/calendar/config.mts";

test("tablero protegido, nombre, invitaciones, caducidad y revocación de sesión", async (t) => {
  const [sample] = parseCalendarConfig(readFileSync("calendars.example.json", "utf8"));
  const invited = "invitada@gmail.com";
  const calendar = {
    ...sample, year: 2000, name: "Calendario privado de prueba", invitedEmails: [invited],
  };
  const sessionKey = randomBytes(32);
  const clientId = "client-de-prueba";
  const redisOrigin = "https://redis.example.test";
  Object.assign(process.env, {
    NODE_ENV: "production",
    ADVENT_AUTH_CLIENT_ID: clientId,
    ADVENT_AUTH_CLIENT_SECRET: "secreto-ficticio",
    ADVENT_AUTH_SESSION_KEY: sessionKey.toString("base64url"),
    ADVENT_CALENDAR_ID: calendar.id,
    ADVENT_CALENDARS_JSON: JSON.stringify([calendar]),
    UPSTASH_REDIS_REST_URL: redisOrigin,
    UPSTASH_REDIS_REST_TOKEN: "token-ficticio",
  });

  const active = new Map<string, number>();
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (...[input, init]: Parameters<typeof fetch>) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin !== redisOrigin) {
      assert.equal(url.hostname, "127.0.0.1");
      return realFetch(input, init);
    }

    const [command, key, ...args] = JSON.parse(String(init?.body));
    if (command === "DEL") return Response.json({ result: active.delete(key) ? 1 : 0 });
    assert.equal(command, "SET");
    assert.deepEqual(args, ["1", "XX", "KEEPTTL"]);
    const expiration = active.get(key);
    return Response.json({ result: expiration && expiration > Date.now() / 1000 ? "OK" : null });
  });

  const app = next({ dev: false, hostname: "127.0.0.1", quiet: true });
  const server = createServer(app.getRequestHandler());
  t.after(async () => {
    server.closeAllConnections();
    if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
    await app.close();
  });
  await app.prepare();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert(address && typeof address !== "string");
  const host = `127.0.0.1:${address.port}`;
  const origin = `https://${host}`;
  process.env.ADVENT_AUTH_ORIGIN = origin;

  async function sessionCookie(email: string, issuedAt = Math.floor(Date.now() / 1000)) {
    const id = randomUUID();
    const expiresAt = issuedAt + 600;
    active.set(`adviento:sesion:${id}`, expiresAt);
    const token = await new EncryptJWT({ sub: id, email, jti: id })
      .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
      .setIssuer(GOOGLE_ISSUER)
      .setAudience(`${origin}/session/${clientId}`)
      .setIssuedAt(issuedAt)
      .setExpirationTime(expiresAt)
      .encrypt(sessionKey);
    return `__Host-adviento-sesion=${token}`;
  }

  const request = (route: string, cookie?: string, init?: RequestInit) =>
    fetch(`http://${host}${route}`, {
      ...init, headers: { ...(cookie ? { cookie } : {}), ...init?.headers }, redirect: "manual",
    });
  const redirect = (response: Response) => {
    const location = response.headers.get("location");
    assert(location);
    return new URL(location, origin);
  };
  const orderFrom = (html: string) => [...html.matchAll(/id="tarjeta-(\d+)"/g)].map((card) => Number(card[1]));

  const unsigned = await request("/tarjetas/1");
  assert.equal(redirect(unsigned).pathname, "/acceso");
  assert.equal(redirect(unsigned).searchParams.get("volver"), "/tarjetas/1");
  assert.doesNotMatch(await unsigned.text(), /Calendario privado de prueba/);

  const uninvited = await sessionCookie("sin-invitacion@gmail.com");
  assert.equal(redirect(await request("/", uninvited)).pathname, "/acceso/denegado");
  const cookie = await sessionCookie(invited);
  const board = await request("/", cookie);
  assert.equal(board.status, 200);
  assert.match(board.headers.get("cache-control") ?? "", /no-store/);
  const html = await board.text();
  assert.match(html, /Calendario privado de prueba/);
  assert.match(html, /aria-label="Tarjeta 1, disponible"/);
  const order = orderFrom(html);
  const chronological = Array.from({ length: 24 }, (_, i) => i + 1);
  assert.deepEqual([...order].sort((a, b) => a - b), chronological);
  assert.notDeepEqual(order, chronological);
  assert.deepEqual(orderFrom(await (await request("/", cookie)).text()), order);

  const renamed = { ...calendar, name: "Calendario renombrado" };
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([renamed]);
  const updatedBoard = await (await request("/", cookie)).text();
  assert.match(updatedBoard, /Calendario renombrado/);
  assert.deepEqual(orderFrom(updatedBoard), order);
  const detail = await request("/tarjetas/1", cookie);
  assert.equal(detail.status, 200);
  assert((await detail.text()).includes(calendar.prizes.find(({ day }) => day === 1)!.title));

  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([{ ...renamed, year: 2099 }]);
  const locked = await (await request("/", cookie)).text();
  assert.match(locked, /aria-label="Tarjeta 1, bloqueada"/);
  assert.equal(redirect(await request("/tarjetas/1", cookie)).searchParams.get("tarjeta"), "1");

  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([{ ...renamed, invitedEmails: [] }]);
  assert.equal(redirect(await request("/", cookie)).pathname, "/acceso/denegado");
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([renamed]);
  const expired = await sessionCookie(invited, Math.floor(Date.now() / 1000) - 600);
  assert.equal(redirect(await request("/", expired)).pathname, "/acceso");

  const logoutAction = html.match(/name="(\$ACTION_ID_\w+)"/)?.[1];
  assert(logoutAction);
  const form = new FormData();
  form.set(logoutAction, "");
  const logout = await request("/", cookie, { method: "POST", headers: { origin }, body: form });
  assert.equal(redirect(logout).pathname, "/acceso");
  assert.match(logout.headers.getSetCookie().join("\n"), /__Host-adviento-sesion=;.*Max-Age=0/);
  assert.equal(redirect(await request("/", cookie)).pathname, "/acceso");
});
