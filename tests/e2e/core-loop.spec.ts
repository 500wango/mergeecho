import { expect, test } from "@playwright/test";

test.describe("marketing site", () => {
  test("renders the core value proposition, waitlist, and free tools", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByTestId("hero")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Release notes that write themselves/i })).toBeVisible();
    await expect(page.getByText("Source evidence", { exact: true })).toBeVisible();
    await expect(page.getByTestId("how-it-works")).toContainText("You edit & publish");
    await expect(page.getByTestId("free-tools")).toContainText("AI Release Notes Generator");
    await expect(page.getByTestId("faq-section")).toContainText("How is this different from asking ChatGPT?");
  });

  test("navigates to waitlist pricing and login", async ({ page }) => {
    await page.goto("/");
    await page.locator("nav").getByRole("link", { name: "Join waitlist", exact: true }).click();
    await expect(page).toHaveURL(/#pricing$/);
    await expect(page.getByTestId("pricing-grid")).toBeVisible();

    await page.goto("/");
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});

test.describe("pricing / waitlist", () => {
  test("shows all planned tiers and waitlist CTAs", async ({ page }) => {
    await page.goto("/pricing");

    await expect(page.getByTestId("pricing-grid")).toBeVisible();
    await expect(page.getByTestId("pricing-card-free")).toContainText("$0");
    await expect(page.getByTestId("pricing-card-pro")).toContainText("200 generations / month");
    await expect(page.getByTestId("pricing-card-team")).toContainText("15 projects · 10 seats");
    await expect(page.getByTestId("pricing-card-pro")).toContainText("Growing products with real users.");
    await expect(page.getByTestId("pricing-cta-pro")).toContainText("Select Pro");
  });

  test("waitlist CTA scrolls to the form instead of checkout", async ({ page }) => {
    await page.goto("/pricing");
    await page.getByTestId("pricing-cta-pro").click();
    await expect(page.locator("#waitlist-form")).toBeVisible();
    await expect(page.getByRole("button", { name: /Join the waitlist|Reserve|Join waitlist/i }).first()).toBeVisible();
  });
});

test.describe("free tools", () => {
  test("generates release notes with the selected tone and audience", async ({ page }) => {
    await page.goto("/tools");

    const form = page.getByTestId("tools-form");
    await form.getByTestId("tools-input").fill("feat: Add release approval workflow\nfix: Handle empty changelog drafts");
    await form.locator('select[name="tone"]').selectOption("technical");
    await form.locator('select[name="audience"]').selectOption("developer");
    await form.getByTestId("tools-submit").click();

    await expect(page).toHaveURL(/\/tools\/result\?/);
    await expect(page.getByRole("heading", { name: "Generated Release Notes" })).toBeVisible();
    await expect(page.getByText("Tone: technical • Audience: developer")).toBeVisible();
    await expect(page.getByTestId("result-output")).toContainText("release approval workflow");
  });

  test("presents the focused generators and privacy promise", async ({ page }) => {
    await page.goto("/tools");

    const form = page.getByTestId("tools-form");
    await expect(form.getByText("TONE")).toBeVisible();
    await expect(form.getByText("AUDIENCE")).toBeVisible();
    await expect(page.getByText(/Everything below works without an account/i)).toBeVisible();
    await expect(page.getByText(/Generated locally\s+—\s+your text is not stored/i)).toBeVisible();
    await expect(page.locator("#pr")).toContainText("PR to Release Notes");
    await expect(page.locator("#conventional")).toContainText("Conventional Commits to Changelog");
  });

  test("handles invalid public GitHub PR URLs without making an external request", async ({ page }) => {
    await page.goto("/tools/github-changelog-generator");
    await page.locator('input[name="url"]').fill("https://example.com/not-a-pull-request");
    await page.getByRole("button", { name: "Generate changelog entry" }).click();

    await expect(page).toHaveURL(/error=invalid-pr-url/);
    await expect(page.getByText("Use a GitHub pull request URL")).toBeVisible();
  });
});

test.describe("access and public routes", () => {
  test("requires sign-in for dashboard routes", async ({ page }) => {
    for (const path of ["/dashboard", "/dashboard/billing", "/dashboard/projects/example"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login(?:\?|$)/);
    }
    await expect(page.getByTestId("github-oauth-button")).toBeVisible();
  });

  test("renders legal pages and the unknown public changelog fallback", async ({ page, request }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { name: "Privacy Policy" })).toBeVisible();

    await page.goto("/terms");
    await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();

    const changelog = await request.get("/changelog/e2e-unknown-project");
    expect(changelog.status()).toBeLessThan(500);
    await page.goto("/changelog/e2e-unknown-project");
    await expect(page.locator("body")).toContainText(/404|Page not found/i);

    const rss = await request.get("/changelog/e2e-unknown-project/rss.xml");
    expect(rss.status()).toBe(404);
  });
});
