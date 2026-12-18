import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../src/index.js";

const ORIGIN = "https://dogearedplush.com";

function makeEnv(overrides = {}) {
  const sent = [];
  return {
    sent,
    ASSETS: { fetch: async (request) => new Response(`asset:${new URL(request.url).pathname}`) },
    EMAIL: { send: async (message) => sent.push(message) },
    ACCESS_TEAM_DOMAIN: "",
    ACCESS_AUD: "",
    ...overrides,
  };
}

function contactRequest(body, headers = {}) {
  return new Request(`${ORIGIN}/api/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: ORIGIN, ...headers },
    body: JSON.stringify(body),
  });
}

const validSubmission = { name: "Jamie", email: "jamie@example.com", toy: "Brown bear", message: "Torn ear", website: "" };

test("public paths are served from static assets", async () => {
  const response = await worker.fetch(new Request(`${ORIGIN}/`), makeEnv());
  assert.equal(await response.text(), "asset:/");
});

test("contact form sends to the fixed recipient with reply-to and toy subject", async () => {
  const env = makeEnv();
  const response = await worker.fetch(contactRequest(validSubmission), env);
  assert.equal(response.status, 200);
  assert.equal(env.sent.length, 1);
  assert.equal(env.sent[0].to, "contact@dogearedplush.com");
  assert.equal(env.sent[0].replyTo, "jamie@example.com");
  assert.equal(env.sent[0].subject, "Brown bear");
});

test("contact form rejects other methods, origins, and invalid input", async () => {
  const env = makeEnv();
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/contact`), env)).status, 405);
  assert.equal((await worker.fetch(contactRequest(validSubmission, { Origin: "https://evil.example" }), env)).status, 403);
  assert.equal((await worker.fetch(contactRequest({ ...validSubmission, email: "nope" }), env)).status, 400);
  assert.equal(env.sent.length, 0);
});

test("contact form honeypot is accepted silently", async () => {
  const env = makeEnv();
  const response = await worker.fetch(contactRequest({ ...validSubmission, website: "spam" }), env);
  assert.equal(response.status, 200);
  assert.equal(env.sent.length, 0);
});

test("unknown API routes return JSON 404", async () => {
  const response = await worker.fetch(new Request(`${ORIGIN}/api/nope`), makeEnv());
  assert.equal(response.status, 404);
});

test("admin fails closed when Access is not configured", async () => {
  const env = makeEnv();
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/admin/`), env)).status, 503);
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/admin/session`), env)).status, 503);
});

test("admin requires an Access token when configured", async () => {
  const env = makeEnv({ ACCESS_TEAM_DOMAIN: "example.cloudflareaccess.com", ACCESS_AUD: "aud" });
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/admin/`), env)).status, 401);
  const bad = new Request(`${ORIGIN}/admin/`, { headers: { "Cf-Access-Jwt-Assertion": "not.a.jwt" } });
  assert.equal((await worker.fetch(bad, env)).status, 403);
});

test("local dev bypass only applies on localhost", async () => {
  const env = makeEnv({ ADMIN_DEV_EMAIL: "dev@example.com" });
  const local = await worker.fetch(new Request("http://localhost:8787/api/admin/session"), env);
  assert.equal(local.status, 200);
  assert.deepEqual(await local.json(), { ok: true, email: "dev@example.com", dev: true });
  const prod = await worker.fetch(new Request(`${ORIGIN}/api/admin/session`), env);
  assert.equal(prod.status, 503);
  const page = await worker.fetch(new Request("http://localhost:8787/admin/"), env);
  assert.equal(page.headers.get("X-Robots-Tag"), "noindex, nofollow");
});
