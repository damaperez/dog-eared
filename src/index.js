// Worker entry point. Static marketing pages are served from the ASSETS binding
// (built into dist/). Only the paths listed in wrangler.toml `run_worker_first`
// reach this code before the asset lookup.
import { handleAdminApi, handleAdminAssets } from "./routes/admin.js";
import { handleContact } from "./routes/contact.js";
import { json } from "./lib/http.js";

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === "/api/contact") return handleContact(request, env);
    if (pathname === "/api/admin" || pathname.startsWith("/api/admin/")) return handleAdminApi(request, env);
    if (pathname.startsWith("/api/")) return json({ ok: false, error: "Not found." }, 404);
    if (pathname === "/admin" || pathname.startsWith("/admin/")) return handleAdminAssets(request, env);

    return env.ASSETS.fetch(request);
  },
};
