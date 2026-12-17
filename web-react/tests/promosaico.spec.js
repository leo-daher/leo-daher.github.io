import { expect, test } from "@playwright/test";
import { APP_STORIES } from "../src/data/app-stories.js";

const topics = ["scale", "cache", "queue", "recovery", "loading"];

async function expectActiveTopic(section, topic) {
  const list = section.getByRole("tablist");
  const selected = list.getByRole("tab", { selected: true });
  await expect(selected).toHaveId(`promosaico-tab-${topic}`);
  await expect(selected).toHaveAttribute("tabindex", "0");
  await expect(list.locator('[role="tab"][tabindex="-1"]')).toHaveCount(
    topics.length - 1,
  );
  const panel = section.getByRole("tabpanel");
  await expect(panel).toHaveId(`promosaico-panel-${topic}`);
  await expect(panel).toHaveAttribute(
    "aria-labelledby",
    `promosaico-tab-${topic}`,
  );
  await expect(panel).toBeVisible();
  await expect(section.locator('[role="tabpanel"][hidden]')).toHaveCount(
    topics.length - 1,
  );
}

test.use({ reducedMotion: "reduce" });

for (const path of ["/", "/pt/"]) {
  test(`Promosaico presents DAILY and TOTAL with their own coverage on ${path}`, async ({
    page,
    isMobile,
  }) => {
    const locale = path === "/pt/" ? "pt" : "en";
    const { window24h, cumulative } = APP_STORIES[locale].promosaico.find(
      ({ id }) => id === "scale",
    );
    const language = locale === "pt" ? "pt-BR" : "en-US";
    const number = new Intl.NumberFormat(language);
    const day = new Intl.DateTimeFormat(language, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    const lowerBound = locale === "pt" ? "pelo menos" : "at least";
    await page.goto(path);
    const header = page.locator("#promosaico header");
    const daily = header.getByRole("group", { name: /^DAILY\b/ });
    const total = header.getByRole("group", { name: /^TOTAL\b/ });
    await expect(daily).toBeVisible();
    await expect(total).toBeVisible();
    const groups = header.getByRole("group");
    await expect(groups.first()).toHaveAccessibleName(/^DAILY\b/);
    await expect(groups.last()).toHaveAccessibleName(/^TOTAL\b/);
    const [dailyBounds, totalBounds] = await Promise.all([
      daily.boundingBox(),
      total.boundingBox(),
    ]);
    if (isMobile)
      expect(dailyBounds.y + dailyBounds.height).toBeLessThanOrEqual(
        totalBounds.y + 1,
      );
    else
      expect(dailyBounds.x + dailyBounds.width).toBeLessThanOrEqual(
        totalBounds.x + 1,
      );
    await expect(
      daily.locator(`time[datetime="${window24h.end}"]`),
    ).toBeVisible();
    await expect(
      total.locator(`time[datetime="${cumulative.asOf}"]`),
    ).toHaveText(day.format(new Date(cumulative.asOf)));
    expect(cumulative.writes.since).not.toBe(cumulative.prices.since);
    for (const [metric, label] of [
      ["writes", /escritas|writes/i],
      ["prices", /observações de preço|price observations/i],
    ]) {
      const dayRow = daily
        .locator("dl > div")
        .filter({ has: page.locator("dt").filter({ hasText: label }) });
      const totalRow = total
        .locator("dl > div")
        .filter({ has: page.locator("dt").filter({ hasText: label }) });
      const since = totalRow.locator(
        `time[datetime="${cumulative[metric].since}"]`,
      );
      await expect(since).toBeVisible();
      await expect(since).toHaveText(
        day.format(new Date(cumulative[metric].since)),
      );
      for (const [row, count, bounded] of [
        [
          dayRow,
          window24h[metric],
          metric === "prices" || window24h.writesQualifier === "at_least",
        ],
        [
          totalRow,
          cumulative[metric].count,
          cumulative[metric].qualifier === "at_least",
        ],
      ]) {
        const value = row.locator("dd");
        await expect(value).toContainText(number.format(count));
        if (bounded) {
          await expect(
            value.locator('[aria-hidden="true"]').filter({ hasText: "≥" }),
          ).toBeVisible();
          await expect(value).toContainText(lowerBound);
        } else {
          await expect(value).not.toContainText(/≥|pelo menos|at least/i);
        }
      }
    }
  });

  test(`Promosaico topics support pointer and keyboard navigation on ${path}`, async ({
    page,
    isMobile,
  }) => {
    await page.goto(path);
    const section = page.locator("#promosaico");
    const locale = path === "/pt/" ? "pt" : "en";
    const story = APP_STORIES[locale].promosaico;
    expect(story.map(({ id }) => id)).toEqual(topics);
    await expect(
      section.getByText(
        path === "/pt/"
          ? "Projeto pessoal principal"
          : "Primary personal project",
        { exact: true },
      ),
    ).toBeVisible();
    for (const [name, href] of [
      [/App Store/i, "https://apps.apple.com/br/app/promosaico/id6831456134"],
      [
        /Google Play/i,
        "https://play.google.com/store/apps/details?id=br.com.promosaico",
      ],
    ]) {
      const link = section.getByRole("link", { name });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
      await expect(page.locator(`a[href="${href}"]`)).toHaveCount(1);
    }
    const list = section.getByRole("tablist");
    const tabs = list.getByRole("tab");
    await expect(tabs).toHaveText(story.map(({ title }) => title));
    for (const { id: topic, title } of story) {
      const tab = list.getByRole("tab", { name: title, exact: true });
      await expect(tab).toHaveAttribute(
        "aria-controls",
        `promosaico-panel-${topic}`,
      );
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

    for (const { id, title, paragraphs, dailySeries, timings } of story) {
      await list.getByRole("tab", { name: title, exact: true }).click();
      await expectActiveTopic(section, id);
      const panel = section.getByRole("tabpanel");
      await expect(
        panel.locator("ul").first().getByRole("listitem"),
      ).toHaveText(paragraphs);
      await expect(panel.getByText(title, { exact: true })).toHaveCount(0);
      if (!dailySeries && !timings)
        await expect(panel).toHaveText(paragraphs.join(" "), {
          useInnerText: true,
        });
    }
    const recovery = list.locator("#promosaico-tab-recovery");
    await recovery.focus();
    await recovery.press("End");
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
    const locale = path === "/pt/" ? "pt" : "en";
    const { dailySeries } = APP_STORIES[locale].promosaico.find(
      ({ id }) => id === "scale",
    );
    const panel = page.locator("#promosaico-panel-scale");
    const options = panel.locator("button[aria-pressed]");
    await expect(options).toHaveCount(2);
    const localNumber = new Intl.NumberFormat(path === "/" ? "en-US" : "pt-BR");
    const points = panel.locator("li[data-date]");
    await expect(points).toHaveCount(dailySeries.length);

    const writes = panel.getByRole("button", { name: /writes|escritas/i });
    const prices = panel.getByRole("button", { name: /price|preço/i });
    await expect(writes).toHaveAttribute("aria-pressed", "true");
    await expect(prices).toHaveAttribute("aria-pressed", "false");
    for (const [button, metric] of [
      [writes, "writes"],
      [prices, "prices"],
      [writes, "writes"],
    ]) {
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(panel.getByRole("button", { pressed: true })).toHaveCount(1);
      await expect(panel.getByRole("button", { pressed: false })).toHaveCount(
        1,
      );
      for (const row of dailySeries) {
        const point = panel.locator(`li[data-date="${row.date}"]`);
        await expect(
          point.locator(`time[datetime="${row.date}"]`),
        ).toBeVisible();
        if (row.reference) {
          await expect(point).toHaveAttribute(
            "data-reference",
            row.reference.date,
          );
          await expect(point.locator("time")).toContainText("*");
          await expect(panel.locator(".promo-figure-note")).toBeVisible();
        }
        const sample = row.reference ?? row;
        const value = point.locator(".promo-chart-value");
        if (sample[metric] === null) {
          await expect(value).toHaveText(
            locale === "pt" ? "Sem dados" : "No data",
          );
          await expect(point).not.toHaveAttribute("data-value");
          await expect(point.locator(".promo-track")).toHaveCount(0);
        } else {
          await expect(point).toHaveAttribute(
            "data-value",
            String(sample[metric]),
          );
          await expect(value).toContainText(localNumber.format(sample[metric]));
          if (sample[metric + "Qualifier"] === "at_least")
            await expect(value).toContainText("≥");
        }
      }
    }
  });
}
