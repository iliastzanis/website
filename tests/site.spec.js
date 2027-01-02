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

    // Read from the transition instead of timed, so a slow machine cannot change the result.
    const slideOut = await page.evaluate(
      () =>
        new Promise((resolve) => {
          document.querySelector(".masthead").addEventListener("transitionrun", ({ target, currentTarget }) => {
            if (target === currentTarget) resolve(target.getAnimations()[0].effect.getTiming().duration);
          });
          scrollTo({ top: 0, behavior: "instant" });
        })
    );
    expect(slideOut).toBeLessThanOrEqual(250); // 200 ms by design
    await expectHeroMenu(page);
  });

  // Reported 29 Dec 2026: Chrome did not draw the slide out, although the layout was right.
  // So this reads the frames on the screen. It only went wrong now and then, hence the repeats.
  test("slides out on the screen every time", async ({ page }, { project }) => {
    test.skip(project.name !== "desktop-chrome", "recording frames needs Chrome's own protocol");
    // Only the pill stays black, on plain colours.
    await page.addStyleTag({
      content: `.hero *, .band *, main * { visibility: hidden !important; }
        .hero { background: blue !important; }
        .band, main { background: lime !important; }`,
    });

    const cdp = await page.context().newCDPSession(page);
    let frames = [];
    cdp.on("Page.screencastFrame", ({ data, sessionId }) => {
      frames.push(data);
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); // stopped in the meantime
    });

    const wheel = async (distance) => {
      for (let turn = 0; turn < 10; turn += 1) {
        await page.mouse.wheel(0, distance / 10);
        await page.waitForTimeout(25);
      }
    };
    const distance = (await heroHeight(page)) + 200;
    await page.mouse.move(100, 400);

    for (let round = 1; round <= 8; round += 1) {
      await wheel(distance);
      await expectPill(page);
      frames = [];
      await cdp.send("Page.startScreencast", { format: "png" });
      await wheel(-distance - 200);
      await expectHeroMenu(page);
      await cdp.send("Page.stopScreencast");

      const bottoms = await page.evaluate(async (images) => {
        const found = [];
        for (const image of images) {
          const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${image}`)).blob());
          const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
          context.drawImage(bitmap, 0, 0);
          const { data } = context.getImageData(bitmap.width / 2, 0, 1, 80); // between two links
          let bottom = 0;
          for (let y = 0; y < 80; y += 1) if (Math.max(...data.slice(y * 4, y * 4 + 3)) < 60) bottom = y;
          found.push(bottom);
        }
        return found;
      }, frames);
      const halfway = bottoms.filter((bottom) => bottom > 0 && bottom < 58);
      expect(halfway.length, `round ${round}, bottom of the pill per frame: ${bottoms.join(" ")}`).toBeGreaterThan(1);
    }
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
    await page.evaluate(() => {
      window.slides = 0;
      document.querySelector(".masthead").addEventListener("transitionrun", ({ target, currentTarget }) => {
        if (target === currentTarget) window.slides += 1;
      });
    });
    await scrollTo(page, (await heroHeight(page)) + 100);
    await expectPill(page);
    await scrollTo(page, 0);
    await expectHeroMenu(page);
    expect(await page.evaluate(() => window.slides)).toBe(0);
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

// Reported 2 Jan 2027: on a large screen the name ran far outside the column of the
// page, and the head covered the end of "Ilias".
test.describe("hero on a desktop", () => {
  for (const [width, height] of [[1024, 768], [1440, 900], [1920, 950], [2560, 1270]]) {
    test(`name, menu and text share one column at ${width}x${height}`, async ({ page }, { project }) => {
      test.skip(!project.name.startsWith("desktop"), "phones stack the name");
      await page.emulateMedia({ reducedMotion: "reduce" }); // the name slides in otherwise
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);

      const box = await page.evaluate(() => {
        const sides = (selector) => {
          const { left, right } = document.querySelector(selector).getBoundingClientRect();
          return { left, right };
        };
        return {
          menu: sides(".masthead__inner"),
          text: sides(".band__inner"),
          ilias: sides(".name span:first-child"),
          tzanis: sides(".name span:last-child"),
          photo: sides(".portrait"),
        };
      });

      expect(box.text).toEqual(box.menu);
      // The box of a word is a little wider than its letters.
      const slack = width * 0.012;
      expect(Math.abs(box.ilias.left - box.menu.left)).toBeLessThan(slack);
      expect(Math.abs(box.tzanis.right - box.menu.right)).toBeLessThan(slack);
      // The ears span 25% to 73% of the photo.
      const photo = box.photo.right - box.photo.left;
      expect(box.ilias.right).toBeLessThan(box.photo.left + photo * 0.26);
      expect(box.tzanis.left).toBeGreaterThan(box.photo.left + photo * 0.72);
    });
  }
});

// Reported 2 Jan 2027: the black ended above the bottom of the window, and the empty
// top of the next section showed as a strip below it.
for (const [width, height] of [[1024, 768], [1440, 900], [1920, 1080], [2560, 1270], [2560, 1440]]) {
  test(`the black band reaches the bottom of the first screen at ${width}x${height}`, async ({ page }, { project }) => {
    test.skip(!project.name.startsWith("desktop"), "on phones the text is taller than the screen");
    await page.setViewportSize({ width, height });
    const end = await page.evaluate(() => document.querySelector(".band").getBoundingClientRect().bottom);
    expect(end).toBeGreaterThanOrEqual(height - 0.5);
  });
}
