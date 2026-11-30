import { redirect } from "next/navigation";
import { getOptionalWorkspaceContext } from "@/lib/workspace/server";
import { OnboardingForm } from "@/features/auth/onboarding-form";

export default async function OnboardingPage() {
  const state = await getOptionalWorkspaceContext();
  if (!state.configured || !state.authenticated) {
    redirect("/login");
  }
  if (!state.needsOnboarding && state.context) {
    redirect("/dashboard");
  }
  return <OnboardingForm />;
}
