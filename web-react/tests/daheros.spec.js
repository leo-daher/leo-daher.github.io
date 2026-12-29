import { expect, test } from "@playwright/test";

const headline =
  "I got things done before AI. With AI, I get things done. Faster.";

test("DaherOS reveals the three beats in order and replays from the start", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/os");
  await expect(page.getByRole("heading")).toHaveText(headline);
  const sample = (time) =>
    page.locator("main").evaluate((main, ms) => {
      for (const animation of main.getAnimations({ subtree: true })) {
        animation.pause();
        animation.currentTime = ms;
      }
      return [".window", ".with", ".things", ".faster"].map((selector) =>
        Number(getComputedStyle(main.querySelector(selector)).opacity),
      );
    }, time);
  expect(await sample(1200)).toEqual([1, 0, 0, 0]);
  expect(await sample(2600)).toEqual([1, 1, 1, 0]);
  expect(await sample(3500)).toEqual([1, 1, 1, 1]);
  const replay = page.getByRole("button", { name: "Replay" });
  await replay.click();
  await expect(page.locator(".faster")).toHaveCSS("opacity", "0");
  await expect(page.locator(".faster")).toHaveCSS("opacity", "1");
});

test("DaherOS fits small screens and keeps the full message with reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/os/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole("heading")).toHaveText(headline);
  await expect(page.locator("#replay")).toBeHidden();
  expect(
    await page
      .locator("main")
      .evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBe(0);
  await expect(page.locator("nav a")).toHaveCount(5);
  for (const [width, height] of [
    [320, 568],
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
        box(".faster").bottom < box("nav").top
      );
    });
    expect(fits, `${width} × ${height}`).toBe(true);
  }
});
