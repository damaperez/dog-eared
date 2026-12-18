import { accessTokenFrom, verifyAccessJwt } from "../lib/access.js";
import { json, withHeaders } from "../lib/http.js";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function allowedEmails(env) {
  return (env.ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Resolves the signed-in admin, or returns a Response explaining why not.
 * Fails closed: nothing under /admin is served unless Access is configured.
 */
async function authenticate(request, env) {
  const url = new URL(request.url);

  // Local development only: `wrangler dev` with ADMIN_DEV_EMAIL in .dev.vars.
  if (env.ADMIN_DEV_EMAIL && LOCAL_HOSTS.has(url.hostname)) {
    return { email: env.ADMIN_DEV_EMAIL, dev: true };
  }

  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return { error: "The admin portal is not configured yet.", status: 503 };
  }

  const token = accessTokenFrom(request);
  if (!token) return { error: "Sign in required.", status: 401 };

  let payload;
  try {
    payload = await verifyAccessJwt(token, { teamDomain: env.ACCESS_TEAM_DOMAIN, audience: env.ACCESS_AUD });
  } catch (error) {
    console.warn("Admin access denied", error?.message);
    return { error: "Your session is invalid or has expired.", status: 403 };
  }

  const email = String(payload.email || "").toLowerCase();
  const allowList = allowedEmails(env);
  if (allowList.length && !allowList.includes(email)) {
    return { error: "This account does not have admin access.", status: 403 };
  }
  return { email };
}

function denied(request, { error, status }) {
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/")) return json({ ok: false, error }, status, PRIVATE_HEADERS);
  return new Response(`${error}\n`, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", ...PRIVATE_HEADERS },
  });
}

/** Admin UI pages and files: /admin and /admin/* (static, from the ASSETS binding). */
export async function handleAdminAssets(request, env) {
  const auth = await authenticate(request, env);
  if (auth.error) return denied(request, auth);
  const response = await env.ASSETS.fetch(request);
  return withHeaders(response, PRIVATE_HEADERS);
}

/** Admin JSON API: /api/admin/* */
export async function handleAdminApi(request, env) {
  const auth = await authenticate(request, env);
  if (auth.error) return denied(request, auth);

  const { pathname } = new URL(request.url);
  if (pathname === "/api/admin/session" && request.method === "GET") {
    return json({ ok: true, email: auth.email, dev: Boolean(auth.dev) }, 200, PRIVATE_HEADERS);
  }

  // Add new admin endpoints here (e.g. /api/admin/inquiries, /api/admin/repairs).
  return json({ ok: false, error: "Not found." }, 404, PRIVATE_HEADERS);
}
