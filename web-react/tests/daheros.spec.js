import { expect, test } from "@playwright/test";

const headline =
  "I get things done without AI. I get things done, faster, with AI.";
const signature =
  "Senior Software Engineer. No vibe coding. Coding. With the right tools.";

test("DaherOS reveals the comparison and signature in order and replays both", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/os");
  await expect(page.getByRole("heading")).toHaveText(headline);
  await expect(page.locator(".signature")).toHaveText(signature);
  await expect(page.locator(".signature > span")).toHaveText([
    "No vibe coding. Coding.",
    "With the right tools.",
  ]);
  const emphasis = page.locator(".signature b");
  await expect(emphasis).toHaveText("Coding.");
  await expect(emphasis).toHaveCSS("font-weight", "700");
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    `${headline} ${signature}`,
  );
  const sample = (time) =>
    page.locator("main").evaluate((main, ms) => {
      for (const animation of main.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = ms;
      }
      return [
        ".window",
        ".things",
        ".faster",
        ".with",
        ".signature",
        ".signature span:first-of-type",
        ".signature span:last-child",
      ].map((selector) =>
        Number(getComputedStyle(main.querySelector(selector)).opacity),
      );
    }, time);
  expect(await sample(1200)).toEqual([1, 0, 0, 0, 0, 0, 0]);
  expect(await sample(1950)).toEqual([1, 1, 0, 0, 0, 0, 0]);
  expect(await sample(2500)).toEqual([1, 1, 1, 0, 0, 0, 0]);
  expect(await sample(3050)).toEqual([1, 1, 1, 1, 0, 0, 0]);
  expect(await sample(3750)).toEqual([1, 1, 1, 1, 1, 0, 0]);
  expect(await sample(4550)).toEqual([1, 1, 1, 1, 1, 1, 0]);
  await expect(emphasis).toHaveCSS("opacity", "0");
  expect(await sample(5050)).toEqual([1, 1, 1, 1, 1, 1, 0]);
  await expect(emphasis).toHaveCSS("opacity", "1");
  expect(await sample(5700)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  const replay = page.getByRole("button", { name: "Replay" });
  await replay.click();
  await expect(page.locator(".faster")).toHaveCSS("opacity", "0");
  await expect(page.locator(".signature")).toHaveCSS("opacity", "0");
  await expect(emphasis).toHaveCSS("opacity", "0");
  await expect(page.locator(".signature span:last-child")).toHaveCSS(
    "opacity",
    "1",
    { timeout: 8000 },
  );
});

test("DaherOS fits small screens and keeps the full message with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/os/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading")).toHaveText(headline);
  await expect(page.locator(".signature")).toHaveText(signature);
  await expect(page.locator(".signature b")).toHaveCSS("opacity", "1");
  await expect(page.locator("#replay")).toBeHidden();
  expect(
    await page
      .locator("main")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await expect(page.locator("nav a")).toHaveCount(5);
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [375, 667],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    const fits = await page.evaluate(() => {
      const box = (selector) =>
        document.querySelector(selector).getBoundingClientRect();
      return (
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight &&
        box(".done").right < box(".window").right &&
        box(".faster").right <= innerWidth &&
        box(".with").bottom < box(".signature").top &&
        (box(".signature").bottom < box("nav").top ||
          box(".signature").right < box("nav").left)
      );
    });
    expect(fits, `${width} × ${height}`).toBe(true);
  }
});
