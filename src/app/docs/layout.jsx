import DocsShell from "./DocsShell";
import { getDocs, navOf } from "@/lib/docs";

// Edições do /admin/docs derrubam este cache na hora (revalidatePath); 1h é só a rede de segurança
export const revalidate = 3600;

export default async function DocsLayout({ children }) {
  const docs = await getDocs();
  return <DocsShell nav={navOf(docs)}>{children}</DocsShell>;
}
