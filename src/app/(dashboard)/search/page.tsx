import { requireWorkspaceContext } from "@/lib/workspace/server";
import { SearchView } from "@/features/search/search-view";

export default async function SearchPage() {
  await requireWorkspaceContext();
  return <SearchView />;
}
