import { expect, type Page } from "@playwright/test";
import { verifySession } from "./session";
import { button, openPage, submit } from "./flow-utils";

export async function biography(p: Page, w: string, t: string) {
  await openPage(p, w, "profile");
  const db = await verifySession(p);
  const d = p.getByRole("dialog");
  const bios = () =>
    db
      .from("personal_information")
      .select("id")
      .eq("workspace_id", w)
      .eq("entry_type", "primary_bio")
      .throwOnError();
  expect((await bios()).data).toHaveLength(0);
  const logIds = async () =>
    (
      await db
        .from("activity_logs")
        .select("id")
        .eq("workspace_id", w)
        .eq("summary", "Updated Her Profile primary information")
        .throwOnError()
    ).data.map((row) => row.id);
  const before = await logIds();
  const values = [t, t + "-updated"];
  try {
    for (const value of values) {
      await button(p, "Cập nhật Hồ sơ chính").click();
      await d
        .locator("input:not([type=date]):not([type=file])")
        .first()
        .fill(value);
      await submit(d);
      await openPage(p, w, "profile", true);
      await expect(
        p.getByRole("heading", { name: value, exact: true }),
      ).toBeVisible();
      expect((await bios()).data).toHaveLength(1);
    }
  } finally {
    await verifySession(p);
    await db
      .from("personal_information")
      .delete()
      .eq("workspace_id", w)
      .eq("entry_type", "primary_bio")
      .in("full_name", values)
      .throwOnError();
    for (const id of (await logIds()).filter((id) => !before.includes(id))) {
      await db
        .from("activity_logs")
        .delete()
        .eq("workspace_id", w)
        .eq("id", id)
        .throwOnError();
    }
    expect((await bios()).data).toHaveLength(0);
  }
  await openPage(p, w, "profile", true);
  await expect(p.getByText(values[1], { exact: true })).toHaveCount(0);
}

export async function profileSettings(p: Page, w: string, t: string) {
  await openPage(p, w, "settings");
  const db = await verifySession(p);
  const profile = await db
    .from("relationship_profiles")
    .select("id,intro")
    .eq("workspace_id", w)
    .eq("slot", "person_b")
    .eq("display_name", "Miu E2E")
    .single()
    .throwOnError();
  const tab = p.getByRole("tab", { name: /Hai hồ sơ/ });

  const form = p
    .locator(".paper-sheet")
    .filter({ has: p.locator('input[value="Miu E2E"]') });
  const original = profile.data.intro;
  try {
    await tab.click();
    for (const value of [t, original ?? ""]) {
      await form.locator("textarea").fill(value);
      await form.getByRole("button", { name: "Lưu hồ sơ này" }).click();
      await expect(p.getByText("Đã lưu hồ sơ!", { exact: true })).toBeVisible({
        timeout: 15000,
      });
      await openPage(p, w, "settings", true);
      await tab.click();
      await expect(form.locator("textarea")).toHaveValue(value);
    }
  } finally {
    await verifySession(p);
    await db
      .from("relationship_profiles")
      .update({ intro: original })
      .eq("workspace_id", w)
      .eq("id", profile.data.id)
      .eq("intro", t)
      .throwOnError();
  }
}

export async function widgets(p: Page, w: string) {
  await openPage(p, w, "dashboard");
  const db = await verifySession(p);
  const read = async () =>
    (
      await db
        .from("app_settings")
        .select("hidden_widgets,dashboard_widgets")
        .eq("workspace_id", w)
        .single()
        .throwOnError()
    ).data;
  const original = await read();
  const d = p.getByRole("dialog");
  const toggle = d.getByRole("switch", { name: "Hôm nay & Vườn chung" });
  try {
    await button(p, "Tùy chỉnh bảng").click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await toggle.click();
    await d.getByRole("button", { name: "Xuống", exact: true }).first().click();
    await button(p, "Lưu bố cục").click();
    await expect(d).toBeHidden({ timeout: 15000 });
    await openPage(p, w, "dashboard", true);
    await expect(p.locator(".daily")).toHaveCount(0);
    const updated = await read();
    expect(updated.hidden_widgets).toContain("daily");
    expect(updated.dashboard_widgets[1]).toBe("daily");
  } finally {
    await verifySession(p);
    await db
      .from("app_settings")
      .update(original)
      .eq("workspace_id", w)
      .throwOnError();
    expect(await read()).toEqual(original);
  }
  await openPage(p, w, "dashboard", true);
  await expect(p.locator(".daily")).toBeVisible();
}

export async function mobile(p: Page, w: string) {
  await openPage(p, w, "dashboard");
  await p.setViewportSize({ width: 390, height: 844 });
  await verifySession(p);
  for (const path of ["notes", "journal", "albums", "memory-capsules"]) {
    await button(p, "Thêm nhanh").click();
    await p
      .getByRole("dialog")
      .locator('a[href="/' + path + '#new"]')
      .click();
    await expect(p.getByRole("dialog").locator("form")).toBeVisible({
      timeout: 15000,
    });
    await p.keyboard.press("Escape");
    await expect(p.getByRole("dialog")).toBeHidden();
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
}
