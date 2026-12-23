import { expect, test } from "@playwright/test";

// A share its visitors comment on and approve.

/** One grey pixel, which the page stretches to a square. */
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaGj4DwAChAGA8wB4LwAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("comments and approval", { tag: "@authenticated" }, () => {
  test("a visitor points at a spot, the owner answers and settles it", async ({
    browser,
    page,
  }) => {
    const created = await page.request.post(
      `/api/v1/shares?filename=poster-${Date.now()}.png`,
      { data: PIXEL }
    );
    expect(created.ok(), await created.text()).toBe(true);
    const { code } = (await created.json()) as { code: string };
    const opened = await page.request.patch(`/api/v1/shares/${code}`, {
      data: { reviews: true },
    });
    expect(opened.ok(), await opened.text()).toBe(true);

    const other = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    });
    const visitor = await other.newPage();
    await visitor.goto(`/s/${code}`);
    const review = visitor.getByRole("region", { name: "Review" });

    // Nobody decides anything without a name
    const change = review.getByRole("button", { name: "Request a change" });
    await change.click();
    const name = review.getByLabel("Your name");
    await expect(name).toBeFocused();
    await name.fill("Camille");
    await change.click();
    await expect(review.getByText("You asked for a change")).toBeVisible();

    await review.getByRole("button", { name: "Point at a spot" }).click();
    const viewer = visitor.getByRole("dialog");
    const picture = viewer.getByRole("img", { name: /poster/u });
    await expect(picture).toBeVisible();
    // The picture is still on its way to its place
    await visitor.waitForTimeout(600);
    const box = await picture.boundingBox();
    if (!box) {
      throw new Error("the picture has no place on the screen");
    }
    await visitor.mouse.click(box.x + box.width / 4, box.y + box.height / 2);
    await visitor.keyboard.type("Lighter here");
    await viewer.getByRole("button", { exact: true, name: "Send" }).click();
    await expect(
      viewer.getByRole("button", { name: "Comment 1 by Camille" })
    ).toBeVisible();

    const said = await page.request.get(`/api/v1/shares/${code}/review`);
    const { comments } = (await said.json()) as {
      comments: { x: number; y: number }[];
    };
    expect(comments[0]?.x).toBeCloseTo(0.25, 1);
    expect(comments[0]?.y).toBeCloseTo(0.5, 1);

    await page.goto(`/s/${code}`);
    const owner = page.getByRole("region", { name: "Review" });
    await expect(owner.getByText("Camille asked for a change")).toBeVisible();
    await expect(owner.getByRole("button", { name: "Approve" })).toHaveCount(0);
    await owner.getByRole("button", { exact: true, name: "Answer" }).click();
    await owner.getByLabel("Write an answer").fill("On it");
    await page.keyboard.press("Control+Enter");
    await expect(owner.getByText("On it")).toBeVisible();
    await owner.getByRole("button", { exact: true, name: "Resolve" }).click();
    await owner.getByRole("button", { name: "Resolved (1)" }).click();
    await expect(owner.getByText("Lighter here")).toBeVisible();

    await visitor.reload();
    await review.getByRole("button", { name: "Approve" }).click();
    await expect(review.getByText("You approved")).toBeVisible();
    await other.close();

    await page.goto("/shares");
    const row = page.getByRole("row").filter({ hasText: code });
    await expect(row.getByText("Approved")).toBeVisible();
    await page.request.delete(`/api/v1/shares/${code}`);
  });
});
