// Verifies Cloudflare Access JWTs so the admin portal stays locked even if the
// Access application is misconfigured or removed (defense in depth).
// https://developers.cloudflare.com/cloudflare-one/identity/authorization-cookie/validating-json/

const CERT_TTL_MS = 60 * 60 * 1000;
const CLOCK_SKEW_SECONDS = 60;
const certCache = new Map();

function teamOrigin(teamDomain) {
  const host = teamDomain.trim().replace(/^https?:\/\//, "").replace(/\/+$/, "");
  return `https://${host}`;
}

function base64UrlToBytes(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
}

function decodeSegment(value) {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value)));
}

async function fetchKeys(issuer, force = false) {
  const cached = certCache.get(issuer);
  if (!force && cached && Date.now() - cached.fetchedAt < CERT_TTL_MS) return cached.keys;
  const response = await fetch(`${issuer}/cdn-cgi/access/certs`);
  if (!response.ok) throw new Error(`Access certs request failed (${response.status})`);
  const { keys = [] } = await response.json();
  certCache.set(issuer, { keys, fetchedAt: Date.now() });
  return keys;
}

/**
 * Returns the verified JWT payload, or throws.
 * @param {string} token
 * @param {{ teamDomain: string, audience: string }} options
 */
export async function verifyAccessJwt(token, { teamDomain, audience }) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Malformed token");
  const [headerSegment, payloadSegment, signatureSegment] = parts;
  const header = decodeSegment(headerSegment);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token");

  const issuer = teamOrigin(teamDomain);
  let jwk = (await fetchKeys(issuer)).find((key) => key.kid === header.kid);
  if (!jwk) jwk = (await fetchKeys(issuer, true)).find((key) => key.kid === header.kid);
  if (!jwk) throw new Error("Unknown signing key");

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    key,
    base64UrlToBytes(signatureSegment),
    new TextEncoder().encode(`${headerSegment}.${payloadSegment}`),
  );
  if (!valid) throw new Error("Invalid signature");

  const payload = decodeSegment(payloadSegment);
  const now = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiences.includes(audience)) throw new Error("Wrong audience");
  if (payload.iss !== issuer) throw new Error("Wrong issuer");
  if (typeof payload.exp !== "number" || payload.exp + CLOCK_SKEW_SECONDS < now) throw new Error("Expired");
  if (typeof payload.nbf === "number" && payload.nbf - CLOCK_SKEW_SECONDS > now) throw new Error("Not yet valid");
  return payload;
}

function readCookie(request, name) {
  const cookie = request.headers.get("Cookie") || "";
  for (const part of cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return "";
}

export function accessTokenFrom(request) {
  return request.headers.get("Cf-Access-Jwt-Assertion") || readCookie(request, "CF_Authorization");
}
