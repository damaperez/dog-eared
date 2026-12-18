// Dogeared admin portal. All requests are same-origin and authenticated by
// Cloudflare Access; the Worker re-verifies the Access token on every request.

function formatSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function loadSession() {
  const target = document.getElementById("sessionEmail");
  try {
    const response = await fetch("/api/admin/session", { headers: { Accept: "application/json" } });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error(result.error || "Not signed in");
    target.textContent = result.dev ? `${result.email} (local dev)` : result.email;
  } catch (error) {
    target.textContent = "Unknown";
  }
}

async function loadDocuments() {
  const container = document.getElementById("documentList");
  try {
    const response = await fetch("/admin/documents/index.json", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const { documents = [] } = await response.json();
    if (!documents.length) {
      container.innerHTML = '<p class="muted">No documents yet. Add files to docs/business/ and redeploy.</p>';
      return;
    }

    const groups = new Map();
    for (const doc of documents) {
      if (!groups.has(doc.category)) groups.set(doc.category, []);
      groups.get(doc.category).push(doc);
    }

    container.replaceChildren(
      ...[...groups].map(([category, docs]) => {
        const group = document.createElement("div");
        group.className = "doc-group";
        const heading = document.createElement("h3");
        heading.textContent = category;
        const list = document.createElement("ul");
        for (const doc of docs) {
          const item = document.createElement("li");
          const link = document.createElement("a");
          link.href = doc.href;
          link.target = "_blank";
          link.rel = "noopener";
          const title = document.createElement("span");
          title.textContent = doc.title;
          const meta = document.createElement("span");
          meta.className = "doc-meta";
          meta.textContent = `${doc.type} · ${formatSize(doc.size)}`;
          link.append(title, meta);
          item.append(link);
          list.append(item);
        }
        group.append(heading, list);
        return group;
      }),
    );
  } catch (error) {
    container.innerHTML = '<p class="muted">Documents could not be loaded. Try refreshing the page.</p>';
  }
}

function trackActiveSection() {
  const links = [...document.querySelectorAll('.sidebar nav a[href^="#"]')];
  const sections = links.map((link) => document.querySelector(link.getAttribute("href"))).filter(Boolean);
  if (!("IntersectionObserver" in window) || !sections.length) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of links) {
          link.setAttribute("aria-current", link.getAttribute("href") === `#${entry.target.id}` ? "true" : "false");
        }
      }
    },
    { rootMargin: "-20% 0px -70% 0px" },
  );
  sections.forEach((section) => observer.observe(section));
}

loadSession();
loadDocuments();
trackActiveSection();
