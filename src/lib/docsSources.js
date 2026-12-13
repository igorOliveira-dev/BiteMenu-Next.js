// Impressão digital (hash) dos arquivos do código, para o /admin/docs saber quais guias descrevem telas
// que mudaram desde a última revisão. Lê o disco: só no build/servidor e nos scripts (docs:check, docs:baseline).
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const DIRS = ["src", "supabase"];
const EXT = /\.(jsx?|tsx?|mjs|css|sql)$/;

export const hashText = (text) => createHash("sha1").update(String(text)).digest("hex").slice(0, 12);

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (EXT.test(name)) out[relative(ROOT, full).split(sep).join("/")] = hashText(readFileSync(full));
  }
  return out;
}

// { "src/app/dashboard/tabs/Orders.jsx": "a1b2c3d4e5f6", ... }
export function hashSourceFiles() {
  const out = {};
  for (const d of DIRS) if (existsSync(join(ROOT, d))) walk(join(ROOT, d), out);
  return out;
}

// Imagens de /public/docs-img (o painel avisa as que o texto cita e não existem)
export function docsImages() {
  const dir = join(ROOT, "public", "docs-img");
  return existsSync(dir) ? readdirSync(dir).map((f) => `/docs-img/${f}`) : [];
}
