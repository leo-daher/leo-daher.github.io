import { expect, test } from "@playwright/test";

const topics = ["scale", "cache", "queue", "loading"];
const dailySamples = [
  ["2026-11-27", 817695, 5234],
  ["2026-11-28", 1347041, 105376],
  ["2026-11-29", 1812057, 187144],
  ["2026-11-30", 2065604, 155928],
  ["2026-12-01", 1976858, 179357],
  ["2026-12-02", 2231698, 206430],
];

async function expectActiveTopic(section, topic) {
  const list = section.getByRole("tablist");
  const selected = list.getByRole("tab", { selected: true });
  await expect(selected).toHaveId(`promosaico-tab-${topic}`);
  await expect(selected).toHaveAttribute("tabindex", "0");
  await expect(list.locator('[role="tab"][tabindex="-1"]')).toHaveCount(3);
  const panel = section.getByRole("tabpanel");
  await expect(panel).toHaveId(`promosaico-panel-${topic}`);
  await expect(panel).toHaveAttribute(
    "aria-labelledby",
    `promosaico-tab-${topic}`,
  );
  await expect(panel).toBeVisible();
  await expect(section.locator('[role="tabpanel"][hidden]')).toHaveCount(3);
}

test.use({ reducedMotion: "reduce" });

for (const path of ["/", "/pt/"]) {
  test(`Promosaico topics support pointer and keyboard navigation on ${path}`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(path);
    const section = page.locator("#promosaico");
    const list = section.getByRole("tablist");
    await expect(list.getByRole("tab")).toHaveCount(topics.length);
    for (const topic of topics) {
      const tab = list.locator(`#promosaico-tab-${topic}`);
      await expect(tab).toHaveAttribute(
        "aria-controls",
        `promosaico-panel-${topic}`,
      );
      await expect(tab).toHaveAccessibleName(/\S/);
    }
    await expectActiveTopic(section, "scale");

    if (isMobile) {
      await list.scrollIntoViewIfNeeded();
      const menuBounds = await list.boundingBox();
      const panelBounds = await section.getByRole("tabpanel").boundingBox();
      expect(menuBounds.y + menuBounds.height).toBeLessThanOrEqual(
        panelBounds.y + 1,
      );
    }

    for (const topic of ["cache", "queue"]) {
      await list.locator(`#promosaico-tab-${topic}`).click();
      await expectActiveTopic(section, topic);
    }
    const queue = list.locator("#promosaico-tab-queue");
    await queue.focus();
    await queue.press("End");
    await expect(list.locator("#promosaico-tab-loading")).toBeFocused();
    await expectActiveTopic(section, "loading");
    await page.keyboard.press("Home");
    await expect(list.locator("#promosaico-tab-scale")).toBeFocused();
    await expectActiveTopic(section, "scale");
  });

  test(`Promosaico charts switch between the six recorded daily series on ${path}`, async ({
    page,
  }) => {
    await page.goto(path);
    const panel = page.locator("#promosaico-panel-scale");
    const options = panel.locator("button[aria-pressed]");
    await expect(options).toHaveCount(2);
    const localNumber = new Intl.NumberFormat(path === "/" ? "en-US" : "pt-BR");
    const points = panel.locator("li[data-date]");
    await expect(points).toHaveCount(dailySamples.length);

    const writes = panel.getByRole("button", { name: /writes|escritas/i });
    const prices = panel.getByRole("button", { name: /price|preço/i });
    await expect(writes).toHaveAttribute("aria-pressed", "true");
    await expect(prices).toHaveAttribute("aria-pressed", "false");
    for (const [button, metricIndex] of [
      [writes, 1],
      [prices, 2],
      [writes, 1],
    ]) {
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(panel.getByRole("button", { pressed: true })).toHaveCount(1);
      await expect(panel.getByRole("button", { pressed: false })).toHaveCount(
        1,
      );
      for (const sample of dailySamples) {
        const point = panel.locator(`li[data-date="${sample[0]}"]`);
        await expect(
          point.locator(`time[datetime="${sample[0]}"]`),
        ).toBeVisible();
        await expect(point).toHaveAttribute(
          "data-value",
          String(sample[metricIndex]),
        );
        await expect(
          point.getByText(localNumber.format(sample[metricIndex]), {
            exact: true,
          }),
        ).toBeVisible();
      }
    }
  });
}
