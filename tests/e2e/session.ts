import { createServerClient } from "@supabase/ssr";
import type { Page } from "@playwright/test";
export const runnerBuild = process.env.E2E_RUNNER_BUILD === "1";
export const site = runnerBuild
  ? "http://127.0.0.1:3967"
  : "https://www.mimicucu.qd.je";
const {
  E2E_TEST_EMAIL: email,
  E2E_USER_ID: userId,
  E2E_WORKSPACE_ID: workspace,
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
} = process.env;
export async function verifySession(page: Page) {
  // Use the actual browser session and its RLS policies, never an admin client.
  if (!workspace || !userId || !email || new URL(page.url()).origin !== site)
    throw new Error("Unsafe test configuration");
  const db = createServerClient(url!, key!, {
    cookies: {
      getAll: () => page.context().cookies(site),
      setAll: () => {
        throw new Error("Unexpected test session refresh");
      },
    },
  });
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (
    error ||
    !user ||
    user.id !== userId ||
    user.email !== email ||
    user.app_metadata.scrapbook_test_workspace !== workspace
  ) {
    throw new Error("Unverified test identity");
  }
  const [members, books, prefs] = await Promise.all([
    db.from("workspace_members").select("user_id,workspace_id,role").single(),
    db.from("workspaces").select("id,created_by,name").single(),
    db
      .from("notification_preferences")
      .select("workspace_id,email_enabled,web_push_enabled,in_app_enabled")
      .single(),
  ]);
  if (
    members.data?.user_id !== userId ||
    members.data?.workspace_id !== workspace ||
    members.data?.role !== "owner" ||
    books.data?.id !== workspace ||
    books.data?.created_by !== userId ||
    books.data?.name !== "E2E-" + workspace ||
    prefs.data?.workspace_id !== workspace ||
    prefs.data?.email_enabled !== false ||
    prefs.data?.web_push_enabled !== false ||
    prefs.data?.in_app_enabled !== false
  ) {
    throw new Error("Test workspace is not isolated. Refusing writes.");
  }
  return db;
}

export type TestDB = Awaited<ReturnType<typeof verifySession>>;
