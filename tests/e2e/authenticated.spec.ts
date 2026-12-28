import { randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { expect, test, type Page } from "@playwright/test";

const site = "https://www.mimicucu.qd.je";
const {
  E2E_TEST_EMAIL: email,
  E2E_TEST_PASSWORD: password,
  E2E_USER_ID: userId,
  E2E_WORKSPACE_ID: workspace,
  NEXT_PUBLIC_SUPABASE_URL: url,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: key,
} = process.env;

test.use({ trace: "off", screenshot: "off", video: "off" });

async function verifySession(page: Page) {
  // Use the actual browser session and its RLS policies, never an admin client.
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

test("isolated production account exercises signed-in flows", async ({
  page,
  baseURL,
}) => {
  test.skip(
    !process.env.REQUIRE_TEST_ACCOUNT && !email,
    "Dedicated account required",
  );
  test.setTimeout(180_000);
  if (
    baseURL !== site ||
    !userId ||
    !workspace ||
    !/^[0-9a-f-]{36}$/.test(workspace) ||
    email !== `e2e-${workspace}@example.com` ||
    !password ||
    !key?.startsWith("sb_publishable_") ||
    !url ||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url)
  ) {
    throw new Error("Missing or unsafe production test configuration");
  }

  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.name));
  page.on("response", (r) => {
    if (r.url().startsWith(site + "/") && r.status() >= 500) {
      errors.push(r.status() + " " + new URL(r.url()).pathname);
    }
  });
  await page.goto("/login");
  await expect(page).toHaveURL(site + "/login");
  await page.locator("#shared-email").fill(email);
  await page.locator("#shared-password").fill(password);
  await page.locator('button[type="submit"]').click();
  await expect(page).toHaveURL(site + "/dashboard", { timeout: 25000 });
  const db = await verifySession(page);
  const checkBook = () =>
    expect(
      page.getByRole("link", { name: "E2E-" + workspace, exact: true }),
    ).toBeVisible();
  await checkBook();
  const tag = "Smoke-" + randomUUID();
  const note = tag + "-note",
    task = tag + "-task",
    entry = tag + "-journal";
  const dialog = page.getByRole("dialog");
  const submit = async () => {
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toBeHidden({ timeout: 15000 });
  };

  try {
    await test.step("Reload dashboard and switch profiles", async () => {
      await page.reload();
      await checkBook();
      await page.getByRole("button", { name: "Miu E2E", exact: true }).click();
      const profile = await db
        .from("relationship_profiles")
        .select("id")
        .eq("workspace_id", workspace)
        .eq("slot", "person_b")
        .single()
        .throwOnError();
      await expect
        .poll(
          async () =>
            (await page.context().cookies(site)).find(
              (c) => c.name === "gg_active_profile",
            )?.value,
        )
        .toBe(profile.data.id);
      await page.reload();
      await checkBook();
    });

    await test.step("Create, reload and search for a quick note", async () => {
      await verifySession(page);
      await page.getByPlaceholder("Tiêu đề ngắn...").fill(note);
      await page.getByPlaceholder("Điều vừa chợt nhớ ra...").fill("Test only");
      await page.getByRole("button", { name: "Dán vào Sổ ghi chú" }).click();
      await expect(page.getByPlaceholder("Tiêu đề ngắn...")).toHaveValue("", {
        timeout: 15000,
      });
      await page.goto("/notes");
      await checkBook();
      await expect(page.getByText(note, { exact: true })).toBeVisible();
      const response = await page.request.get("/api/search", {
        params: { q: note },
      });
      expect(response.ok()).toBeTruthy();
      const { results } = await response.json();
      expect(results.some((r: { title: string }) => r.title === note)).toBe(
        true,
      );
    });

    await test.step("Write a journal entry and verify persistence", async () => {
      await page.goto("/journal");
      await checkBook();
      await verifySession(page);
      await page
        .getByRole("button", { name: "Viết trang mới", exact: true })
        .click();
      await dialog.getByPlaceholder(/Chiều mưa/).fill(entry);
      await dialog.locator("textarea").fill("Test only");
      await submit();
      await page.reload();
      await expect(page.getByText(entry, { exact: true })).toBeVisible();
    });

    await test.step("Create and complete a task", async () => {
      await page.goto("/tasks");
      await checkBook();
      await verifySession(page);
      await page
        .getByRole("button", { name: "Thêm việc", exact: true })
        .click();
      await dialog.locator("input[required]").fill(task);
      await submit();
      await page.getByRole("button", { name: task, exact: true }).click();
      await expect
        .poll(
          async () =>
            (
              await db
                .from("tasks")
                .select("status")
                .eq("workspace_id", workspace)
                .eq("title", task)
                .single()
            ).data?.status,
          { timeout: 15000 },
        )
        .toBe("completed");
    });

    for (const path of [
      "albums",
      "timeline",
      "calendar",
      "profile",
      "settings",
    ]) {
      await test.step("Open " + path, async () => {
        await page.goto("/" + path);
        await expect(page).toHaveURL(site + "/" + path);
        await checkBook();
        await expect(page.locator("main h1")).toBeVisible();
      });
    }
  } finally {
    await verifySession(page);
    const failures: string[] = [];
    for (const [table, title] of [
      ["notes", note],
      ["journal_entries", entry],
      ["tasks", task],
    ]) {
      const { data, error } = await db
        .from(table)
        .delete()
        .eq("workspace_id", workspace)
        .eq("title", title)
        .select("id");
      if (error) {
        failures.push(table);
        continue;
      }
      for (const { id } of data) {
        const logs = await db
          .from("activity_logs")
          .delete()
          .eq("workspace_id", workspace)
          .eq("entity_id", id);
        if (logs.error) failures.push("activity_logs");
      }
      const remaining = await db
        .from(table)
        .select("id")
        .eq("workspace_id", workspace)
        .eq("title", title);
      if (remaining.error || remaining.data.length) failures.push(table);
    }
    // Journal creation logs have no entity_id. Match only this run's exact title.
    const journalLog = await db
      .from("activity_logs")
      .delete()
      .eq("workspace_id", workspace)
      .eq("entity_type", "journal_entry")
      .eq("action", "created")
      .is("entity_id", null)
      .eq("summary", "Wrote journal entry: " + entry);
    if (journalLog.error) failures.push("journal log");
    const logs = await db
      .from("activity_logs")
      .select("id")
      .eq("workspace_id", workspace)
      .like("summary", "%" + tag + "%");
    const revisions = await db
      .from("note_revisions")
      .select("id")
      .eq("workspace_id", workspace)
      .eq("title", note);
    if (logs.error || logs.data.length) failures.push("activity_logs");
    if (revisions.error || revisions.data.length)
      failures.push("note_revisions");
    expect(failures, "Test data cleanup").toEqual([]);
  }

  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(site + "/login");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(site + "/login");
  expect(errors).toEqual([]);
});
