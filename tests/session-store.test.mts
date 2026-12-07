import assert from "node:assert/strict";
import test from "node:test";
import {
  isActiveSession,
  registerSession,
  revokeSession,
  SessionStoreError,
} from "../lib/auth/session-store.mts";

const settings = { url: new URL("https://redis.example.test"), token: "token-de-prueba" };

test("registra con caducidad, comprueba sin ampliarla y revoca en el servidor", async (t) => {
  const calls: unknown[] = [];
  const replies = ["OK", "OK", 1, null, 0];
  t.mock.method(globalThis, "fetch", async (url: URL, init: RequestInit) => {
    assert.equal(url, settings.url);
    assert.equal(init.method, "POST");
    assert.equal(init.cache, "no-store");
    calls.push(JSON.parse(String(init.body)));
    return Response.json({ result: replies.shift() });
  });

  const id = "prueba";
  const key = "adviento:sesion:prueba";
  const expiresAt = 1_800_000_600;
  await registerSession(settings, id, expiresAt);
  assert.equal(await isActiveSession(settings, id), true);
  await revokeSession(settings, id);
  assert.equal(await isActiveSession(settings, id), false);
  await revokeSession(settings, id);
  assert.deepEqual(calls, [
    ["SET", key, "1", "EXAT", expiresAt, "NX"],
    ["SET", key, "1", "XX", "KEEPTTL"],
    ["DEL", key],
    ["SET", key, "1", "XX", "KEEPTTL"],
    ["DEL", key],
  ]);
});

test("distingue una caída de Redis de una sesión ausente", async (t) => {
  const replies = [
    Response.json({ result: "OK" }, { status: 503 }),
    Response.json({ error: "detalle privado" }),
    Response.json({ result: "inesperado" }),
  ];
  t.mock.method(globalThis, "fetch", async () => replies.shift());
  await assert.rejects(() => registerSession(settings, "prueba", 1_800_000_600), {
    details: { reason: "http-error", status: 503 },
  });
  await assert.rejects(() => isActiveSession(settings, "prueba"), (error) => {
    assert.ok(error instanceof SessionStoreError);
    assert.deepEqual(error.details, { reason: "command-rejected" });
    assert.doesNotMatch(JSON.stringify(error), /detalle privado/);
    return true;
  });
  await assert.rejects(() => revokeSession(settings, "prueba"), {
    details: { reason: "invalid-response" },
  });
});
