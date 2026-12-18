#!/usr/bin/env node
// Assembles the deployable dist/ directory served by Workers Static Assets.
//
//   site/            -> dist/                   public marketing site
//   admin/           -> dist/admin/             admin portal UI (protected by the Worker)
//   docs/business/   -> dist/admin/documents/   business PDFs/HTML for the admin portal
//
// No dependencies: runs on the Node.js version provided by Cloudflare Workers Builds.
import { cp, mkdir, readdir, rm, stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = join(root, "dist");
const DOCUMENT_TYPES = new Set([".pdf", ".html"]);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(
    entries.map((entry) => (entry.isDirectory() ? walk(join(dir, entry.name)) : [join(dir, entry.name)])),
  );
  return files.flat();
}

function titleFromFilename(name) {
  return name
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

async function buildDocumentIndex(sourceDir, outDir) {
  const files = (await walk(sourceDir)).filter((file) => DOCUMENT_TYPES.has(file.slice(file.lastIndexOf("."))));
  const documents = [];
  for (const file of files.sort()) {
    const rel = relative(sourceDir, file).split(sep).join("/");
    const [category] = rel.split("/");
    const name = rel.split("/").pop();
    const { size } = await stat(file);
    documents.push({
      title: titleFromFilename(name),
      category: titleFromFilename(category),
      type: name.split(".").pop().toUpperCase(),
      size,
      href: `/admin/documents/${rel.split("/").map(encodeURIComponent).join("/")}`,
    });
  }
  await mkdir(outDir, { recursive: true });
  await cp(sourceDir, outDir, {
    recursive: true,
    filter: (src) => !src.endsWith(".md"),
  });
  await writeFile(join(outDir, "index.json"), `${JSON.stringify({ documents }, null, 2)}\n`);
  return documents.length;
}

await rm(dist, { recursive: true, force: true });
await cp(join(root, "site"), dist, { recursive: true });
await cp(join(root, "admin"), join(dist, "admin"), { recursive: true });
const documentCount = await buildDocumentIndex(join(root, "docs", "business"), join(dist, "admin", "documents"));

const fileCount = (await walk(dist)).length;
console.log(`Built dist/ (${fileCount} files, ${documentCount} admin documents).`);
