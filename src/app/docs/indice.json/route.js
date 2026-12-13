// Índice da busca do /docs (uma entrada por seção de cada guia), baixado quando a busca abre
import { getDocs } from "@/lib/docs";
import { searchEntries } from "@/lib/docsSearch";

export const revalidate = 3600;

export async function GET() {
  return Response.json(searchEntries(await getDocs()));
}
