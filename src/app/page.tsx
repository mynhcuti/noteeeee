import { redirect } from "next/navigation";
import { getOptionalWorkspaceContext } from "@/lib/workspace/server";

export default async function HomePage() {
  const state = await getOptionalWorkspaceContext();
  if (!state.configured || !state.authenticated) {
    redirect("/login");
  }
  if (state.needsOnboarding) {
    redirect("/onboarding");
  }
  redirect("/dashboard");
}
