import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

import { ADMIN_USERNAME, adminPassword } from "./admin";

// Tests tagged @authenticated run in the `authenticated` project with the
// session auth.setup.ts saved; the rest run in `anonymous` with no session.

/** Answers as an instance with one sign-in provider, which the test server has none of. */
async function withProvider(page: Page, registration: "closed" | "open") {
  await page.route("**/api/v1/auth/providers", (route) =>
    route.fulfill({
      json: [{ display_name: "Pocket ID", enabled: true, provider: "oidc" }],
    })
  );
  await page.route("**/api/v1/capabilities", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      json: { ...(await response.json()), registration },
      response,
    });
  });
}

test.describe("signed out", () => {
  test("the admin console sends a visitor to sign in", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?redirect=/u);
    await expect(page.getByText("Welcome back")).toBeVisible();
  });

  test("a wrong password is refused", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username or email").fill(ADMIN_USERNAME);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { exact: true, name: "Sign in" }).click();

    await expect(page.getByText("Wrong username or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/u);
  });

  test("a provider comes first and keeps the page that asked", async ({
    page,
  }) => {
    await withProvider(page, "open");
    await page.goto("/login?redirect=%2Fshares&invite=ABCD");
    await expect(page.getByLabel("Username or email")).toBeVisible();

    const started = page.waitForRequest("**/api/v1/auth/oidc/start?*");
    await page.route("**/api/v1/auth/oidc/start?*", (route) => route.abort());
    await page.getByRole("button", { name: "Continue with Pocket ID" }).click();
    const request = await started;
    const { searchParams } = new URL(request.url());
    expect(searchParams.get("return_to")).toBe("/shares");
    expect(searchParams.get("invite")).toBe("ABCD");
  });

  test("with sign-ups closed the password form waits until it is asked for", async ({
    page,
  }) => {
    await withProvider(page, "closed");
    await page.goto("/login");
    await expect(
      page.getByRole("button", { name: "Continue with Pocket ID" })
    ).toBeVisible();
    await expect(page.getByLabel("Username or email")).toBeHidden();
    await expect(page.getByRole("link", { name: "Sign up" })).toBeHidden();

    await page.getByRole("button", { name: "Use a password" }).click();
    await expect(page.getByLabel("Username or email")).toBeFocused();
  });

  test("a failed provider sign-in says why and offers the password", async ({
    page,
  }) => {
    await withProvider(page, "closed");
    await page.goto("/login?oidc_error=address_taken");
    await expect(page.getByRole("alert")).toContainText(
      "already uses that email address"
    );
    await expect(page.getByLabel("Username or email")).toBeVisible();
  });

  test("an account with two-step verification is asked for its code", async ({
    page,
  }) => {
    await page.route("**/api/v1/auth/login", (route) =>
      route.fulfill({
        json: { expires_in_seconds: 300, ticket: "ticket" },
        status: 202,
      })
    );
    await page.goto("/login");
    await page.getByLabel("Username or email").fill(ADMIN_USERNAME);
    await page.getByLabel("Password", { exact: true }).fill("any-password");
    await page.getByRole("button", { exact: true, name: "Sign in" }).click();

    await expect(
      page.getByRole("heading", { name: "Two-step verification" })
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Code" })).toBeFocused();
    await page.getByRole("button", { exact: true, name: "Back" }).click();
    await expect(page.getByLabel("Username or email")).toHaveValue(
      ADMIN_USERNAME
    );
  });

  test("signing in through the form returns to the page that asked, and logout ends the session", async ({
    page,
  }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?redirect=/u);

    await page.getByLabel("Username or email").fill(ADMIN_USERNAME);
    await page.getByLabel("Password", { exact: true }).fill(adminPassword());
    await page.getByRole("button", { exact: true, name: "Sign in" }).click();

    await expect(page).toHaveURL(/\/admin\/dashboard/u);

    // A session of its own, so logging out leaves the shared one alone.
    await page.goto("/");
    await page.getByRole("button", { name: /^[A-Z]{1,2}$/u }).click();
    await page.getByRole("menuitem", { name: "Logout" }).click();
    await expect(page.locator('nav a[href="/login"]')).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?redirect=/u);
  });
});

test.describe("signed in", { tag: "@authenticated" }, () => {
  test("the admin console opens on the dashboard", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/dashboard/u);
    await expect(page.getByText("Dashboard").first()).toBeVisible();
  });

  test("the user menu offers the admin console", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /^[A-Z]{1,2}$/u }).click();
    await page.getByRole("menuitem", { name: "Admin console" }).click();
    await expect(page).toHaveURL(/\/admin\//u);
  });

  test("the saved session belongs to the administrator", async ({
    request,
  }) => {
    const response = await request.get("/api/v1/auth/session");
    expect(response.ok()).toBe(true);
    expect(await response.json()).toMatchObject({
      username: ADMIN_USERNAME,
    });
  });
});
