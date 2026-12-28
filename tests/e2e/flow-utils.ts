import { expect, type Page, type Locator } from "@playwright/test";
import { site, type TestDB } from "./session";

export function button(p: Page, name: string) {
  return p.getByRole("button", { name, exact: true });
}
export async function submit(d: Locator) {
  await d.locator("button[type=submit]").click();
  await expect(d).toBeHidden({ timeout: 15000 });
}
export async function openPage(
  p: Page,
  workspace: string,
  path: string,
  reload = false,
) {
  const response = reload ? await p.reload() : await p.goto("/" + path);
  if (!response?.ok())
    throw Error("HTTP " + response?.status() + " for " + path);
  if (new URL(p.url()).pathname === "/login") throw Error("Test session lost");
  await expect(p).toHaveURL(site + "/" + path);
  await expect(
    p.getByRole("link", { name: "E2E-" + workspace, exact: true }),
  ).toBeVisible();
  await expect(p.locator("main h1")).toBeVisible();
}
export function rowButton(p: Page, label: string, icon: string) {
  // Restrict icon-only buttons to the closest card containing this run's exact label.
  return p
    .locator("main")
    .getByText(label, { exact: true })
    .last()
    .locator(
      `xpath=ancestor::*[.//button//*[contains(concat(" ",normalize-space(@class)," "), " lucide-${icon} ")]][1]`,
    )
    .locator("button:has(.lucide-" + icon + ")");
}
export async function checkValue(
  db: TestDB,
  table: string,
  workspace: string,
  id: string,
  key: string,
  value: unknown,
) {
  await expect
    .poll(
      async () => {
        const { data } = await db
          .from(table)
          .select(key)
          .eq("workspace_id", workspace)
          .eq("id", id)
          .single()
          .throwOnError();
        return (data as unknown as Record<string, unknown>)[key];
      },
      { timeout: 12000 },
    )
    .toEqual(value);
}
