import AdminDocs from "./AdminDocs";
import { DEFAULT_DOCS } from "@/content/docs";
import baseline from "@/content/docs/baseline.json";
import { hashSourceFiles, docsImages, hashText } from "@/lib/docsSources";

// Gerada no build: os hashes são do código que está no ar. A checagem de admin fica no layout do /admin.
export const dynamic = "force-static";

export default function AdminDocsPage() {
  return (
    <AdminDocs
      defaults={DEFAULT_DOCS.map((d) => ({ ...d, bodyHash: hashText(d.body) }))}
      baseline={baseline}
      current={hashSourceFiles()}
      images={docsImages()}
      builtAt={new Date().toISOString()}
    />
  );
}
