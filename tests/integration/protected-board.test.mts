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

test("tablero y premios privados, revocación, apertura a medianoche y aislamiento entre calendarios", async (t) => {
  const [sample] = parseCalendarConfig(readFileSync("calendars.example.json", "utf8"));
  const invited = "invitada@gmail.com";
  const firstPrize = {
    ...sample.prizes[0],
    link: "https://example.com/premio-privado",
    instructions: "Presenta el código en la tienda.",
    expiresOn: "1999-12-31",
    image: { file: "premio-1.png", alt: "Tarjeta regalo ilustrada" },
  };
  const calendar = {
    ...sample, year: 2000, name: "Calendario privado de prueba", invitedEmails: [invited],
    prizes: [firstPrize, ...sample.prizes.slice(1)],
  };
  const [sampleSecond] = parseCalendarConfig(readFileSync("fixtures/calendars.second.example.json", "utf8"));
  const otherInvite = "refugio@gmail.com";
  const otherPrize = {
    ...sampleSecond.prizes[0],
    image: { file: firstPrize.image.file, alt: "Postal de otro calendario" },
  };
  const other = {
    ...sampleSecond, year: calendar.year, invitedEmails: [otherInvite],
    appearance: { ...sampleSecond.appearance, cover: { file: firstPrize.image.file, alt: "Refugio en la nieve" } },
    prizes: [otherPrize, ...sampleSecond.prizes.slice(1)],
  };
  const sessionKey = randomBytes(32);
  const clientId = "client-de-prueba";
  const redisOrigin = "https://redis.example.test";
  const blobOrigin = "https://test-store.private.blob.vercel-storage.com";
  const blobToken = "blob-ficticio";
  Object.assign(process.env, {
    NODE_ENV: "production",
    ADVENT_AUTH_CLIENT_ID: clientId,
    ADVENT_AUTH_CLIENT_SECRET: "secreto-ficticio",
    ADVENT_AUTH_SESSION_KEY: sessionKey.toString("base64url"),
    ADVENT_CALENDAR_ID: calendar.id,
    ADVENT_CALENDARS_JSON: JSON.stringify([calendar]),
    UPSTASH_REDIS_REST_URL: redisOrigin,
    UPSTASH_REDIS_REST_TOKEN: "token-ficticio",
    ADVENT_PRIVATE_BLOB_URL: blobOrigin,
    BLOB_READ_WRITE_TOKEN: blobToken,
  });

  const active = new Map<string, number>();
  const imageBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z1ioAAAAASUVORK5CYII=",
    "base64",
  );
  let blobReads = 0;
  let lastBlobPath = "";
  let blobStatus = 200;
  const realFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async (...[input, init]: Parameters<typeof fetch>) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.origin === blobOrigin) {
      blobReads++;
      lastBlobPath = url.pathname;
      assert([
        `/prizes/${calendar.id}/${firstPrize.image.file}`,
        `/prizes/${other.id}/${otherPrize.image.file}`,
        `/covers/${other.id}/${other.appearance.cover.file}`,
      ].includes(url.pathname));
      assert.equal(url.searchParams.get("cache"), "0");
      assert.equal(new Headers(init?.headers).get("authorization"), `Bearer ${blobToken}`);
      return new Response(blobStatus === 200 ? imageBytes : null, { status: blobStatus });
    }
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

  const request = async (route: string, cookie?: string, init?: RequestInit) => {
    const response = await fetch(`http://${host}${route}`, {
      ...init, headers: { ...(cookie ? { cookie } : {}), ...init?.headers }, redirect: "manual",
    });
    // Espera también el final del cuerpo en las peticiones que comprueban solo el estado.
    await response.clone().arrayBuffer();
    return response;
  };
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
  const imagePath = "/tarjetas/1/imagen";
  for (const rejected of [undefined, uninvited]) {
    const deniedImage = await request(imagePath, rejected);
    assert.equal(deniedImage.status, 404);
    assert.equal(await deniedImage.text(), "");
  }
  assert.equal(blobReads, 0);
  const cookie = await sessionCookie(invited);
  assert.equal(redirect(await request("/acceso", cookie)).pathname, "/");
  assert.equal(redirect(await request("/acceso?volver=%2Ftarjetas%2F1", cookie)).pathname, "/tarjetas/1");
  const unavailableAccess = await request("/acceso?aviso=no-disponible", cookie);
  assert.equal(unavailableAccess.status, 200);
  assert.doesNotMatch(await unavailableAccess.text(), /Iniciar sesión con Google|Cerrar sesión/);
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
  const detailHtml = await detail.text();
  for (const value of [
    firstPrize.title, firstPrize.instructions, firstPrize.link, firstPrize.image.alt, imagePath,
  ]) assert(detailHtml.includes(value), value);
  assert.doesNotMatch(detailHtml, /Caduca el|1999-12-31|31 de diciembre de 1999/);
  assert.doesNotMatch(detailHtml, /premio-1\.png|private\.blob\.vercel-storage\.com|blob-ficticio/);

  const availableImage = await request(imagePath, cookie);
  assert.equal(availableImage.status, 200);
  assert.equal(availableImage.headers.get("content-type"), "image/png");
  assert.match(availableImage.headers.get("cache-control") ?? "", /private, no-store/);
  assert.equal(availableImage.headers.get("x-content-type-options"), "nosniff");
  assert.deepEqual(Buffer.from(await availableImage.arrayBuffer()), imageBytes);
  assert.equal((await request("/tarjetas/3/imagen", cookie)).status, 404);
  blobStatus = 404;
  assert.equal((await request(imagePath, cookie)).status, 404);
  blobStatus = 503;
  assert.equal((await request(imagePath, cookie)).status, 503);
  blobStatus = 200;
  const previousBlobReads = blobReads;

  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([{ ...renamed, year: 2099 }]);
  const locked = await (await request("/", cookie)).text();
  assert.match(locked, /aria-label="Tarjeta 1, bloqueada"/);
  for (const secret of [firstPrize.instructions, firstPrize.link, firstPrize.image.alt, imagePath]) {
    assert(!locked.includes(secret), secret);
  }
  assert.equal(redirect(await request("/tarjetas/1", cookie)).searchParams.get("tarjeta"), "1");
  assert.equal((await request(imagePath, cookie)).status, 404);
  assert.equal(blobReads, previousBlobReads);

  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([{ ...renamed, invitedEmails: [] }]);
  assert.equal(redirect(await request("/", cookie)).pathname, "/acceso/denegado");
  assert.equal((await request(imagePath, cookie)).status, 404);
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([renamed]);
  const expired = await sessionCookie(invited, Math.floor(Date.now() / 1000) - 600);
  assert.equal(redirect(await request("/", expired)).pathname, "/acceso");
  assert.equal((await request(imagePath, expired)).status, 404);

  const logoutAction = html.match(/name="(\$ACTION_ID_\w+)"/)?.[1];
  assert(logoutAction);
  const form = new FormData();
  form.set(logoutAction, "");
  const logout = await request("/", cookie, { method: "POST", headers: { origin }, body: form });
  assert.equal(redirect(logout).pathname, "/acceso");
  const accessAfterLogout = await request("/acceso", cookie);
  assert.equal(accessAfterLogout.status, 200);
  const accessHtml = await accessAfterLogout.text();
  assert.match(accessHtml, /Iniciar sesión con Google/);
  assert.doesNotMatch(accessHtml, /Cerrar sesión/);
  assert.match(logout.headers.getSetCookie().join("\n"), /__Host-adviento-sesion=;.*Max-Age=0/);
  assert.equal(redirect(await request("/", cookie)).pathname, "/acceso");
  assert.equal((await request(imagePath, cookie)).status, 404);
  assert.equal(blobReads, previousBlobReads);

  t.mock.timers.enable({ apis: ["Date"], now: new Date("2026-11-30T22:59:59Z") });
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([{ ...renamed, year: 2026 }]);
  const midnightCookie = await sessionCookie(invited);
  const beforeMidnight = await (await request("/", midnightCookie)).text();
  assert.doesNotMatch(beforeMidnight, /Abrir la tarjeta de hoy/);
  const cardHref = beforeMidnight.match(/id="tarjeta-1"[^>]+href="([^"]+)"/)?.[1];
  assert.equal(cardHref, "/?tarjeta=1#aviso-tarjeta");
  const notice = await (await request(cardHref, midnightCookie)).text();
  assert.match(notice, /1 de diciembre de 2026 a las 00:00/);
  assert.match(notice, /hora peninsular española/);
  assert.equal((await request(imagePath, midnightCookie)).status, 404);

  t.mock.timers.tick(1000);
  const todayBoard = await (await request("/", midnightCookie)).text();
  assert.doesNotMatch(todayBoard, /Abrir la tarjeta de hoy/);
  assert.match(todayBoard, /id="tarjeta-1"[^>]+aria-current="date"/);
  const afterMidnight = await request(cardHref, midnightCookie);
  assert.equal(redirect(afterMidnight).pathname, "/tarjetas/1");
  assert.equal((await request("/tarjetas/1", midnightCookie)).status, 200);
  assert.equal((await request(imagePath, midnightCookie)).status, 200);
  assert.equal((await request("/tarjetas/2", midnightCookie)).status, 307);
  t.mock.timers.reset();

  const primaryPath = `/calendarios/${calendar.id}`;
  const otherPath = `/calendarios/${other.id}`;
  const primaryCookie = await sessionCookie(invited);
  const otherCookie = await sessionCookie(otherInvite);
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([renamed, other]);
  process.env.ADVENT_ENABLE_TEST_CALENDARS = "true";
  process.env.VERCEL_ENV = "preview";

  const pendingRequest = redirect(await request(`${otherPath}/tarjetas/1`));
  assert.equal(pendingRequest.pathname, "/acceso");
  assert.equal(pendingRequest.searchParams.get("volver"), `${otherPath}/tarjetas/1`);

  const primaryBoard = await (await request(primaryPath, primaryCookie)).text();
  const otherBoard = await (await request(otherPath, otherCookie)).text();
  assert(primaryBoard.includes(renamed.name));
  assert(!primaryBoard.includes(other.name));
  assert(otherBoard.includes(other.name));
  assert(!otherBoard.includes(renamed.name));
  assert(otherBoard.includes(`href="${otherPath}/tarjetas/1"`));
  assert.deepEqual(orderFrom(otherBoard), orderFrom(primaryBoard));
  assert.match(otherBoard, /data-theme="noche-de-invierno"/);
  assert(otherBoard.includes(`src="${otherPath}/portada"`));
  assert(otherBoard.includes(other.appearance.cover.alt));
  const cover = await request(`${otherPath}/portada`, otherCookie);
  assert.equal(cover.status, 200);
  assert.match(cover.headers.get("cache-control") ?? "", /private, no-store/);
  assert.deepEqual(Buffer.from(await cover.arrayBuffer()), imageBytes);
  assert.equal(lastBlobPath, `/covers/${other.id}/${other.appearance.cover.file}`);
  const readsAfterCover = blobReads;
  for (const rejected of [undefined, primaryCookie]) {
    assert.equal((await request(`${otherPath}/portada`, rejected)).status, 404);
  }
  assert.equal(blobReads, readsAfterCover);

  const otherDetail = await (await request(`${otherPath}/tarjetas/1`, otherCookie)).text();
  assert(otherDetail.includes(otherPrize.title));
  assert(!otherDetail.includes(firstPrize.title));
  assert(otherDetail.includes(`href="${otherPath}#tarjeta-1"`));
  assert(otherDetail.includes(`src="${otherPath}/tarjetas/1/imagen"`));
  assert.equal((await request(`${otherPath}/tarjetas/1/imagen`, otherCookie)).status, 200);
  assert.equal(lastBlobPath, `/prizes/${other.id}/${otherPrize.image.file}`);

  const readsBeforeDenial = blobReads;
  for (const [path, foreignCookie] of [[primaryPath, otherCookie], [otherPath, primaryCookie]]) {
    for (const suffix of ["", "/tarjetas/1"]) {
      const denied = await request(path + suffix, foreignCookie);
      assert.equal(redirect(denied).pathname, "/acceso/denegado");
      const deniedBody = await denied.text();
      assert(!deniedBody.includes(otherPrize.title) && !deniedBody.includes(firstPrize.title));
      assert(!deniedBody.includes(other.name) && !deniedBody.includes(renamed.name));
    }
    assert.equal((await request(path + "/tarjetas/1/imagen", foreignCookie)).status, 404);
  }
  assert.equal(blobReads, readsBeforeDenial);
  assert.equal(redirect(await request("/calendarios/id-inexistente", otherCookie)).pathname, "/acceso/denegado");
  assert.equal(redirect(await request("/", otherCookie)).pathname, "/acceso/denegado");

  const updatedOther = { ...other, name: "Refugio nuevo" };
  const correctedPrize = { ...otherPrize, title: "Postal corregida" };
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([
    renamed, { ...updatedOther, prizes: [correctedPrize, ...other.prizes.slice(1)] },
  ]);
  assert((await (await request(otherPath + "/tarjetas/1", otherCookie)).text()).includes(correctedPrize.title));
  assert((await (await request(primaryPath + "/tarjetas/1", primaryCookie)).text()).includes(firstPrize.title));
  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([renamed, updatedOther]);
  assert((await (await request(otherPath + "/tarjetas/1", otherCookie)).text()).includes(otherPrize.title));
  assert((await (await request(otherPath, otherCookie)).text()).includes(updatedOther.name));

  process.env.ADVENT_CALENDARS_JSON = JSON.stringify([renamed, { ...other, invitedEmails: [] }]);
  assert.equal(redirect(await request(otherPath, otherCookie)).pathname, "/acceso/denegado");
  assert.equal((await request(otherPath + "/tarjetas/1/imagen", otherCookie)).status, 404);
  assert.equal((await request(primaryPath, primaryCookie)).status, 200);

  process.env.VERCEL_ENV = "production";
  assert.equal(redirect(await request(primaryPath, primaryCookie)).pathname, "/acceso/denegado");
  assert.equal((await request(primaryPath + "/tarjetas/1/imagen", primaryCookie)).status, 404);
  assert.equal((await request("/", primaryCookie)).status, 200);
});
