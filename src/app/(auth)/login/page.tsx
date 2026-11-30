import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getOptionalWorkspaceContext } from "@/lib/workspace/server";
import { LoginForm } from "@/features/auth/login-form";

export default async function LoginPage() {
  const configured = isSupabaseConfigured();
  if (configured) {
    const state = await getOptionalWorkspaceContext();
    if (state.authenticated) {
      redirect(state.needsOnboarding ? "/onboarding" : "/dashboard");
    }
  }
  return <LoginForm configured={configured} />;
}
