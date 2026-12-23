import { expect, test } from "@playwright/test";

// What somebody sends through a request link is found under that link, and
// nowhere among the shares the account made itself.

const file = (name: string) => ({
  buffer: Buffer.from("%PDF-1.4"),
  mimeType: "application/pdf",
  name,
});

test.describe("received files", { tag: "@authenticated" }, () => {
  test("a file sent through a link is listed under it, as new", async ({
    browser,
    page,
  }) => {
    const stamp = Date.now();
    const title = `Photos ${stamp}`;
    const filename = `beach-${stamp}.txt`;
    const created = await page.request.post("/api/v1/requests", {
      data: { title },
    });
    expect(created.ok(), await created.text()).toBe(true);
    const { code } = (await created.json()) as { code: string };

    const sender = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await sender.newPage();
    await visitor.goto(`/r/${code}`);
    await visitor.locator("#sender-name").fill("Camille");
    await visitor
      .locator('input[type="file"]')
      .first()
      .setInputFiles({
        buffer: Buffer.from("sand\n"),
        mimeType: "text/plain",
        name: filename,
      });
    await expect(visitor.getByText("Sent to")).toBeVisible();
    await sender.close();

    await page.goto("/received");
    const links = page.getByRole("navigation", { name: "Links" });
    const link = links.getByRole("link", { name: title });
    await expect(link).toContainText("1 new");
    await link.click();

    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.getByText("Camille")).toBeVisible();
    await expect(page.getByText(filename)).toBeVisible();

    await page.goto("/shares");
    await expect(
      page.getByRole("heading", { name: "My shares" })
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expect(page.getByText(filename)).toHaveCount(0);

    const removed = await page.request.delete(`/api/v1/requests/${code}`);
    expect(removed.ok(), await removed.text()).toBe(true);
  });

  test("each file is sent as what the request expects", async ({
    browser,
    page,
  }) => {
    const title = `Papers ${Date.now()}`;
    const created = await page.request.post("/api/v1/requests", {
      data: {
        accepts: ["pdf"],
        items: ["Passport", "Proof of address"],
        title,
      },
    });
    expect(created.ok(), await created.text()).toBe(true);
    const { code } = (await created.json()) as { code: string };

    const sender = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await sender.newPage();
    await visitor.goto(`/r/${code}`);
    const passport = visitor
      .getByRole("listitem")
      .filter({ hasText: "Passport" });
    const input = passport.locator('input[type="file"]');
    await input.setInputFiles(file("holiday.jpg"));
    await expect(visitor.getByText("PDF only").last()).toBeVisible();
    await input.setInputFiles(file("scan.pdf"));
    await expect(passport.getByText("scan.pdf")).toBeVisible();
    await visitor.getByRole("button", { exact: true, name: "Send" }).click();
    await expect(visitor.getByText("Sent to")).toBeVisible();
    await sender.close();

    await page.goto("/received");
    await page
      .getByRole("navigation", { name: "Links" })
      .getByRole("link", { name: title })
      .click();
    await expect(page.getByText("Received", { exact: true })).toHaveCount(1);
    await expect(page.getByText("Missing", { exact: true })).toHaveCount(1);

    const removed = await page.request.delete(`/api/v1/requests/${code}`);
    expect(removed.ok(), await removed.text()).toBe(true);
  });
});
