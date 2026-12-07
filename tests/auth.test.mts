import assert from "node:assert/strict";
import test from "node:test";
import { accessPath, returnPath } from "../lib/auth/destinations.mts";
import { googleIdentity } from "../lib/auth/google.mts";

test("conserva los destinos internos del tablero y los detalles", () => {
  assert.equal(returnPath("/tarjetas/24"), "/tarjetas/24");
  assert.equal(returnPath("/?tarjeta=7"), "/?tarjeta=7#aviso-tarjeta");
  assert.equal(returnPath("/?tarjeta=7#aviso-tarjeta"), "/?tarjeta=7#aviso-tarjeta");
  assert.equal(returnPath("/calendarios/invierno-demo"), "/calendarios/invierno-demo");
  assert.equal(returnPath("/calendarios/invierno-demo/tarjetas/12"), "/calendarios/invierno-demo/tarjetas/12");
  assert.equal(returnPath("/calendarios/invierno-demo?tarjeta=7"), "/calendarios/invierno-demo?tarjeta=7#aviso-tarjeta");
  const retry = new URL(accessPath("/tarjetas/1", "cancelado"), "https://localhost");
  assert.equal(retry.pathname, "/acceso");
  assert.equal(retry.searchParams.get("volver"), "/tarjetas/1");
  assert.equal(retry.searchParams.get("aviso"), "cancelado");
});

test("rechaza retornos externos, ambiguos y tarjetas fuera de rango", () => {
  for (const value of [
    "https://example.com", "//example.com", "/\\example.com", "/%2fexample.com",
    "/acceso", "/tarjetas/0", "/tarjetas/01", "/tarjetas/25", "/tarjetas/1/../../acceso",
    "/?tarjeta=1&volver=//example.com", ["/tarjetas/1", "/tarjetas/2"],
    "/calendarios/invierno-demo//example.com", "/calendarios/../tarjetas/1",
    "/calendarios/invierno-demo/tarjetas/25", "/calendarios/invierno-demo/imagen",
  ]) {
    assert.equal(returnPath(value), "/");
  }
});

test("acepta correos verificados de Gmail y Google Workspace", () => {
  const account = { sub: "google-account", email_verified: true };
  assert.deepEqual(googleIdentity({ ...account, email: " Invitada@gmail.com " }), {
    subject: "google-account", email: "invitada@gmail.com",
  });
  assert.equal(googleIdentity({ ...account, email: "persona@example.org", hd: "example.org" })?.email,
    "persona@example.org");
});

test("rechaza buzones externos y correos sin confirmación de Google", () => {
  const account = { sub: "google-account", email_verified: true };
  assert.equal(googleIdentity({ ...account, email: "persona@example.org" }), undefined);
  assert.equal(googleIdentity({ ...account, email: "persona@gmail.com", email_verified: false }), undefined);
  assert.equal(googleIdentity({ ...account, email: "persona@gmail.com", email_verified: "true" }), undefined);
});
