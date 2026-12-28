import { expect, test, type Page, type Locator } from "@playwright/test";
import { site, runnerBuild, verifySession } from "./session";
import { button, submit, openPage, rowButton, checkValue } from "./flow-utils";
import { extras } from "./extras";

type Module = {
  path: string;
  table: string;
  add: string;
  field?: string;
  tab?: RegExp;
  agenda?: boolean;
  noEdit?: boolean;
  noDelete?: boolean;
  fill?: (dialog: Locator, name: string) => Promise<void>;
};
const modules: Module[] = [
  {
    path: "notes",
    table: "notes",
    add: "Viết ghi chú mới",
    fill: async (d) => d.locator("textarea").fill("E2E note"),
  },
  {
    path: "journal",
    table: "journal_entries",
    add: "Viết trang mới",
    fill: async (d) => d.locator("textarea").fill("E2E journal"),
  },
  { path: "tasks", table: "tasks", add: "Thêm việc" },
  {
    path: "profile",
    table: "personal_information",
    add: "Thêm thẻ thông tin",
    fill: async (d) => d.getByPlaceholder(/Size 11/).fill("Test"),
  },
  {
    path: "preferences",
    table: "preferences",
    add: "Thêm sở thích",
    field: "name",
  },
  {
    path: "food-lifestyle",
    table: "food_preferences",
    add: "Thêm món / đồ uống",
    field: "name",
  },
  {
    path: "food-lifestyle",
    table: "lifestyle_records",
    add: "Thêm thói quen",
    tab: /Thói quen & Lối sống/,
    fill: async (d) => d.locator("textarea").fill("Test routine"),
  },
  {
    path: "important-people",
    table: "important_people",
    add: "Thêm người thân / bạn",
    field: "name",
    fill: async (d) => d.locator("input[required]").nth(1).fill("Test"),
  },
  { path: "timeline", table: "milestones", add: "Thêm cột mốc" },
  { path: "events", table: "events", add: "Thêm sự kiện", agenda: true },
  { path: "bucket-list", table: "bucket_list_items", add: "Thêm mục tiêu" },
  { path: "promises", table: "promises", add: "Ghi lời hứa mới" },
  { path: "places", table: "places", add: "Thêm địa điểm", field: "name" },
  {
    path: "care-tracker",
    table: "care_entries",
    add: "Thêm chia sẻ",
    noEdit: true,
  },
  {
    path: "gifts",
    table: "gift_wishlist",
    add: "Thêm vào Wishlist",
    field: "name",
    noEdit: true,
  },
  {
    path: "gifts",
    table: "gifts",
    add: "Ghi quà đã tặng",
    field: "name",
    tab: /Lịch sử đã tặng/,
    noEdit: true,
  },
  {
    path: "budget",
    table: "expenses",
    add: "Ghi khoản chi",
    noEdit: true,
    fill: async (d) => d.locator("input[type=number]").fill("12345"),
  },
  { path: "albums", table: "photo_albums", add: "Tạo Album", noEdit: true },
  {
    path: "albums",
    table: "memories",
    add: "Lưu Kỷ niệm",
    tab: /Câu chuyện Kỷ niệm/,
    noEdit: true,
    noDelete: true,
  },
  {
    path: "memory-capsules",
    table: "memory_capsules",
    add: "Niêm phong hộp mới",
    noEdit: true,
    fill: async (d, n) => {
      await d.locator("input[type=datetime-local]").fill("2024-01-01T12:00");
      await d.locator("textarea[required]").fill("Letter " + n);
    },
  },
];

async function exercise(
  page: Page,
  workspace: string,
  tag: string,
  spec: Module,
) {
  const { path, table, add, field = "title", tab, agenda } = spec;
  const name = tag + "-" + table;
  const edited = name + "-edited";
  await openPage(page, workspace, path);
  const db = await verifySession(page);
  const dialog = page.getByRole("dialog");
  const title = dialog
    .locator(
      "input[required]:not([type=date]):not([type=datetime-local]):not([type=number])",
    )
    .first();
  const label = (text: string) =>
    page.locator("main").getByText(text, { exact: true });
  const row = async (text: string) => {
    const { data } = await db
      .from(table)
      .select("id")
      .eq("workspace_id", workspace)
      .eq(field, text)
      .maybeSingle()
      .throwOnError();
    return data?.id as string | undefined;
  };
  const show = async (text: string, visible = true) => {
    await openPage(page, workspace, path, true);
    if (tab) await page.getByRole("tab", { name: tab }).click();
    if (agenda) await button(page, "Danh sách").click();
    if (visible) await expect(label(text).last()).toBeVisible();
    else await expect(label(text)).toHaveCount(0);
  };
  let id: string | undefined;
  let current = name;
  try {
    await page
      .locator("main header")
      .getByRole("button", { name: add, exact: true })
      .click();
    await title.fill(name);
    await spec.fill?.(dialog, name);
    await submit(dialog);
    id = await row(name);
    if (!id) throw new Error(table + " was not saved");
    await show(name);
    await verifySession(page);
    if (table !== "memory_capsules") {
      if (spec.noEdit) {
        // No edit control on this page. Verify persistence under the user's RLS policies.
        await db
          .from(table)
          .update({ [field]: edited })
          .eq("workspace_id", workspace)
          .eq("id", id)
          .eq(field, name)
          .select("id")
          .single()
          .throwOnError();
      } else {
        await rowButton(page, name, "edit-3").click();
        await expect(title).toHaveValue(name);
        await title.fill(edited);
        await submit(dialog);
      }
      current = edited;
      await show(edited);
      await expect(label(name)).toHaveCount(0);
      expect(await row(edited)).toBe(id);
    }
    if (table === "notes") {
      for (const [icon, column] of [
        ["pin", "is_pinned"],
        ["star", "is_favorite"],
      ]) {
        await rowButton(page, current, icon).click();
        await checkValue(db, table, workspace, id, column, true);
        await show(current);
      }
      await rowButton(page, current, "history").click();
      await expect(
        dialog.getByText(name, { exact: true }).first(),
      ).toBeVisible();
      await dialog.getByRole("button", { name: "Khôi phục" }).last().click();
      await expect(dialog).toBeHidden({ timeout: 15000 });
      await show(name);
      current = name;
    }
    if (table === "bucket_list_items" || table === "tasks") {
      await rowButton(page, current, "check-circle-2").click();
      await checkValue(
        db,
        table,
        workspace,
        id,
        table === "tasks" ? "status" : "is_completed",
        table === "tasks" ? "completed" : true,
      );
      await show(current);
      await expect(label(current).last()).toHaveClass(/line-through/);
    }
    if (table === "memory_capsules") {
      await button(page, "Mở niêm phong ngay ♥").click();
      await checkValue(db, table, workspace, id, "is_opened", true);
      await show(current);
      await button(page, "Đọc bức thư bên trong").click();
      await expect(
        dialog.getByText("Letter " + name, { exact: true }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
    }
    if (table === "events") {
      await openPage(page, workspace, "calendar");
      await button(page, "Danh sách").click();
      await expect(label(current).last()).toBeVisible();
      await openPage(page, workspace, path);
      await button(page, "Danh sách").click();
    }
    await verifySession(page);
    if (spec.noDelete) {
      await db
        .from(table)
        .delete()
        .eq("workspace_id", workspace)
        .eq("id", id)
        .eq(field, current)
        .throwOnError();
    } else {
      if (table === "photo_albums") await button(page, current).click();
      await rowButton(page, current, "trash-2").click();
    }
    await expect.poll(() => row(current), { timeout: 12000 }).toBeUndefined();
    await show(current, false);
  } finally {
    await verifySession(page);
    await db
      .from(table)
      .delete()
      .eq("workspace_id", workspace)
      .in(field, [name, edited])
      .throwOnError();
    await db
      .from("activity_logs")
      .delete()
      .eq("workspace_id", workspace)
      .like("summary", "%" + name + "%")
      .throwOnError();
    expect(await row(name)).toBeUndefined();
    expect(await row(edited)).toBeUndefined();
    if (id && (table === "notes" || table === "memory_capsules")) {
      const notes = table === "notes";
      const children = await db
        .from(notes ? "note_revisions" : "memory_capsule_items")
        .select("id")
        .eq("workspace_id", workspace)
        .eq(notes ? "note_id" : "capsule_id", id)
        .throwOnError();
      expect(children.data).toHaveLength(0);
    }
  }
}

export async function runModules(
  parent: Page,
  workspace: string,
  tag: string,
  errors: string[],
) {
  const cases = [
    ...modules.map((spec) => ({
      name: spec.table,
      run: (page: Page) => exercise(page, workspace, tag, spec),
    })),
    ...extras.map(({ name, run }) => ({
      name,
      run: (page: Page) => run(page, workspace, tag),
    })),
  ];
  const failures: string[] = [];
  for (const item of cases) {
    // Bound traffic on the public Worker. The same commit runs all cases on the runner.
    if (!runnerBuild && item.name !== "notes") continue;
    await verifySession(parent);
    const page = await parent.context().newPage();
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(item.name + ":" + e.name));
    page.on("response", (r) => {
      if (r.url().startsWith(site + "/") && r.status() >= 500)
        errors.push(item.name + ":" + r.status());
    });
    try {
      console.log("Checking", item.name);
      await test.step(item.name, () => item.run(page));
    } catch (error) {
      if (
        !(error instanceof Error) ||
        /unsafe|identity|isolated|session/i.test(error.message)
      )
        throw error;
      failures.push(item.name);
      console.error(
        item.name,
        error.message
          .split("\n")[0]
          .replaceAll(workspace, "[test workspace]")
          .slice(0, 150),
        error.stack?.split("\n").find((l) => l.includes("e2e")),
      );
    } finally {
      await page.close();
    }
  }
  expect(failures, "Failed production flows").toEqual([]);
}
