const { test, expect } = require("@playwright/test");

const FLOATING_TOP = 12; // .masthead.is-floating { top: 0.75rem }

const scrollTo = (page, y) => page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);

const heroHeight = (page) => page.evaluate(() => document.querySelector(".hero").offsetHeight);

const menu = (page) =>
  page.evaluate(() => ({
    floating: document.querySelector(".masthead").classList.contains("is-floating"),
    top: Math.round(document.querySelector(".masthead__inner").getBoundingClientRect().top),
  }));

const expectPill = (page) => expect.poll(() => menu(page)).toEqual({ floating: true, top: FLOATING_TOP });
const expectHeroMenu = (page) => expect.poll(() => menu(page)).toEqual({ floating: false, top: 0 });

let errors;

test.beforeEach(async ({ page }) => {
  errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto("/");
});

test.afterEach(() => expect(errors).toEqual([]));

test.describe("menu", () => {
  test("floats once the hero is out of view and returns to the hero at the top", async ({ page }) => {
    await expectHeroMenu(page);
    await scrollTo(page, (await heroHeight(page)) + 100);
    await expectPill(page);
    await scrollTo(page, 0);
    await expectHeroMenu(page);
  });

  // Reported 28 Dec 2026: the pill hung over the hero after scrolling back to the top.
  test("leaves quickly when scrolling back to the top", async ({ page }) => {
    await scrollTo(page, (await heroHeight(page)) + 100);
    await expectPill(page);

    const time = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const start = performance.now();
          new MutationObserver(() => resolve(performance.now() - start)).observe(
            document.querySelector(".masthead"),
            { attributeFilter: ["class"] }
          );
          scrollTo({ top: 0, behavior: "instant" });
        })
    );
    expect(time).toBeLessThan(450); // 200 ms by design, 600 ms when it was broken
  });

  test("ends in the right place when the direction changes halfway", async ({ page }) => {
    const below = (await heroHeight(page)) + 100;
    for (const pause of [20, 60, 120, 200, 300]) {
      for (const y of [below, 0, below, 0]) {
        await scrollTo(page, y);
        await page.waitForTimeout(pause);
      }
    }
    await expectHeroMenu(page);
    await scrollTo(page, below);
    await expectPill(page);
  });

  // Reported 29 Dec 2026: black on black, so the text behind the pill looked cut off.
  test("has a visible edge on the black section", async ({ page }) => {
    await scrollTo(page, (await heroHeight(page)) + 60);
    await expectPill(page);
    // Only the pill and the plain black behind it, so that no text is taken for the edge.
    await page.addStyleTag({ content: ".hero, .band__inner { visibility: hidden; }" });

    const box = await page.locator(".masthead__inner").boundingBox();
    const image = await page.screenshot({
      scale: "css",
      clip: { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height) - 2, width: 1, height: 6 },
    });
    const brightest = await page.evaluate(async (data) => {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
      const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      const { data: pixels } = context.getImageData(0, 0, bitmap.width, bitmap.height);
      return Math.max(...pixels.filter((_, index) => index % 4 === 0));
    }, image.toString("base64"));
    expect(brightest).toBeGreaterThan(120); // the section itself is 22
  });

  test("links go to their sections", async ({ page }) => {
    for (const id of ["work", "skills", "contact", "building"]) {
      await page.locator(`.masthead__nav a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id} h2`).first()).toBeInViewport();
      await expectPill(page);
    }
  });

  test("appears without sliding for visitors who prefer reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await scrollTo(page, (await heroHeight(page)) + 100);
    await expectPill(page);
    expect(await page.evaluate(() => document.querySelector(".masthead").getAnimations().length)).toBe(0);
    await scrollTo(page, 0);
    await expectHeroMenu(page);
  });
});

test.describe("theme", () => {
  const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);

  test("switches and is remembered on the next visit", async ({ page }) => {
    await page.locator("#theme-button").click();
    await expect.poll(() => theme(page)).toBe("dark");
    await page.reload();
    expect(await theme(page)).toBe("dark");
  });

  // Reported 28 Dec 2026: a press during the theme change was lost.
  test("does not swallow a press on the menu while it changes", async ({ page }) => {
    await page.locator("#theme-button").click();
    await page.waitForTimeout(150);
    const link = await page.locator('.masthead__nav a[href="#skills"]').boundingBox();
    await page.mouse.click(link.x + link.width / 2, link.y + link.height / 2);
    await expect(page).toHaveURL(/#skills$/);
  });
});

test("the page does not scroll sideways", async ({ page }) => {
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(extra, `at ${width}px`).toBe(0);
  }
});

test("the CV and the images exist", async ({ page, request }) => {
  const files = await page.evaluate(() => [
    ...new Set([...document.querySelectorAll("a[download], img")].map((element) => element.href ?? element.src)),
  ]);
  expect(files.length).toBeGreaterThan(1);
  for (const file of files) expect((await request.get(file)).status(), file).toBe(200);
});
