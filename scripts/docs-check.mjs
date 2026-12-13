// Guias do /docs que podem estar desatualizados, pelo código (o /admin/docs mostra o mesmo, com as edições do painel).
//   npm run docs:check      lista guias cujos arquivos ("sources") mudaram desde a linha de base, e imagens que faltam
//   npm run docs:baseline   depois de revisar os guias padrão, grava a versão atual do código como linha de base
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { DEFAULT_DOCS } from "../src/content/docs/index.js";
import { hashSourceFiles, docsImages } from "../src/lib/docsSources.js";
import { changedSources, imagesOf } from "../src/lib/docsMarkdown.js";

const BASELINE = "src/content/docs/baseline.json";
const current = hashSourceFiles();

if (process.argv.includes("--write")) {
  const used = [...new Set(DEFAULT_DOCS.flatMap((d) => d.sources || []))].sort();
  writeFileSync(BASELINE, JSON.stringify(Object.fromEntries(used.filter((f) => current[f]).map((f) => [f, current[f]])), null, 2) + "\n");
  console.log(`linha de base gravada: ${used.length} arquivos em ${BASELINE}`);
  process.exit(0);
}

const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf8")) : {};
const images = new Set(docsImages());
const lastCommit = (f) => {
  try {
    return execFileSync("git", ["log", "-1", "--format=%cs %h %s", "--", f], { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
};

let problems = 0;
for (const d of DEFAULT_DOCS) {
  const { changed, missing } = changedSources(d.sources, baseline, current);
  const noImage = imagesOf(d.body).filter((src) => src.startsWith("/docs-img/") && !images.has(src));
  if (!changed.length && !missing.length && !noImage.length) continue;
  problems++;
  console.log(`\n● ${d.title}  (/docs/${d.slug})`);
  for (const f of changed) console.log(`  mudou:  ${f}   ${lastCommit(f)}`);
  for (const f of missing) console.log(`  sumiu:  ${f}  (arquivo renomeado ou removido: atualize "sources")`);
  for (const src of noImage) console.log(`  imagem: ${src} não existe em public/`);
}

console.log(problems ? `\n${problems} guia(s) para revisar. Depois de revisar: npm run docs:baseline` : "docs-check ok: todos os guias em dia");
