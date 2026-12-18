import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyAccessJwt } from "../src/lib/access.js";

const TEAM = "example.cloudflareaccess.com";
const AUD = "test-aud";
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

const { publicKey, privateKey } = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const jwk = { ...(await crypto.subtle.exportKey("jwk", publicKey)), kid: "k1" };
globalThis.fetch = async (url) => {
  assert.equal(String(url), `https://${TEAM}/cdn-cgi/access/certs`);
  return Response.json({ keys: [jwk] });
};

async function sign(claims, kid = "k1") {
  const header = b64url(JSON.stringify({ alg: "RS256", kid }));
  const payload = b64url(JSON.stringify(claims));
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, new TextEncoder().encode(`${header}.${payload}`));
  return `${header}.${payload}.${b64url(new Uint8Array(signature))}`;
}

const now = Math.floor(Date.now() / 1000);
const good = { aud: [AUD], iss: `https://${TEAM}`, email: "demi@example.com", exp: now + 300, iat: now };
const opts = { teamDomain: TEAM, audience: AUD };

test("accepts a valid Access token", async () => {
  const payload = await verifyAccessJwt(await sign(good), opts);
  assert.equal(payload.email, "demi@example.com");
});

test("rejects wrong audience, issuer, expiry, and tampering", async () => {
  await assert.rejects(verifyAccessJwt(await sign({ ...good, aud: ["other"] }), opts), /audience/);
  await assert.rejects(verifyAccessJwt(await sign({ ...good, iss: "https://evil.example" }), opts), /issuer/);
  await assert.rejects(verifyAccessJwt(await sign({ ...good, exp: now - 3600 }), opts), /Expired/);
  const [h, , s] = (await sign(good)).split(".");
  const forged = b64url(JSON.stringify({ ...good, email: "attacker@example.com" }));
  await assert.rejects(verifyAccessJwt(`${h}.${forged}.${s}`, opts), /signature/);
  await assert.rejects(verifyAccessJwt(await sign(good, "unknown"), opts), /signing key/);
});
