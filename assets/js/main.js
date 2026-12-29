/* Email: assembled here so the address is not in the HTML for simple scrapers to collect. */
const address = ["iliastzanis1", "gmail.com"].join("@");

document.querySelectorAll("[data-email]").forEach((link) => {
  link.href = `mailto:${address}`;
  if ("emailText" in link.dataset) link.textContent = address;
});

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Phones and tablets: the same motion on a small screen feels slow, so it is shorter there.
const isTouch = window.matchMedia("(pointer: coarse)").matches;

/* Menu: floats once the hero, and the menu in it, is out of view. The slide in and out are
   transitions in styles.css, so a change of direction continues from where the pill is.
   Do not replay one animation backwards instead: Chrome then often skips the slide out. */
const masthead = document.querySelector(".masthead");

new IntersectionObserver(async (entries) => {
  if (!entries.at(-1).isIntersecting) {
    masthead.classList.add("is-floating");
    masthead.getBoundingClientRect(); // applies the start position, so there is something to slide from
    masthead.classList.remove("slides-out");
    masthead.classList.add("slides-in");
    return;
  }

  if (!masthead.classList.contains("slides-in")) return;
  masthead.classList.replace("slides-in", "slides-out");
  await Promise.allSettled(masthead.getAnimations().map((slide) => slide.finished));

  // Not when the visitor turned back halfway: then it is sliding in again.
  if (masthead.classList.contains("slides-out")) masthead.classList.remove("is-floating", "slides-out");
}).observe(document.querySelector(".hero"));

/* Status bar on iPhone: the section at the top edge of the screen sets its colour. */
const edge = document.querySelector(".edge");
const edgeColours = new Map([
  [document.querySelector(".hero"), "var(--slate)"],
  [document.querySelector(".band"), "var(--shirt)"],
  [document.querySelector("main"), "var(--page)"],
  [document.querySelector(".contact"), "var(--slate)"],
]);

const edgeObserver = new IntersectionObserver((entries) => {
  const atTop = entries.find((entry) => entry.isIntersecting);
  if (atTop) edge.style.setProperty("--edge", edgeColours.get(atTop.target));
}, { rootMargin: "0px 0px -100% 0px" });

edgeColours.forEach((colour, section) => edgeObserver.observe(section));

/* Safari on iPhone shows :active styles only when the page listens for touches. */
document.addEventListener("touchstart", () => {}, { passive: true });

/* Theme: follows the system until the visitor picks one. The saved value is read in <head>. */
const root = document.documentElement;
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

// Kept here as well as on <html>, which only changes once a transition is under way:
// a second click before that would otherwise pick the same theme again.
let theme = root.dataset.theme;
let transition = null;

// On iPhone and iPad a view transition leaves out the part of the page behind Safari's
// bottom bar, which goes black until it ends. There the colours fade in place instead.
const isIos = CSS.supports("-webkit-touch-callout", "none");
const fades = isIos || !document.startViewTransition;
const FADE = 300; // the same as for .is-fading in styles.css
const duration = fades ? FADE : isTouch ? 450 : 1100;
const easing = "cubic-bezier(0.65, 0, 0.35, 1)";
let fadeEnd;

document.getElementById("theme-button").addEventListener("click", async (event) => {
  const current = theme ?? (systemDark.matches ? "dark" : "light");
  const next = current === "dark" ? "light" : "dark";
  theme = next;
  const apply = () => { root.dataset.theme = next; };

  try {
    localStorage.setItem("selected-theme", next);
  } catch {
    /* storage blocked: the choice lasts for this visit only */
  }

  if (reducedMotion.matches) {
    apply();
    return;
  }

  event.currentTarget.querySelector("svg").animate(
    { transform: ["rotate(0)", "rotate(360deg)"] },
    { duration, easing }
  );

  if (fades) {
    clearTimeout(fadeEnd);
    root.classList.add("is-fading");
    apply();
    fadeEnd = setTimeout(() => root.classList.remove("is-fading"), duration + 100);
    return;
  }

  // The new theme opens as a circle from the centre of the button.
  const box = event.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  try {
    const started = document.startViewTransition(apply);
    transition = started;
    started.finished.finally(() => { if (transition === started) transition = null; });
    await started.ready;
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration, easing, pseudoElement: "::view-transition-new(root)" }
    );
  } catch {
    /* transition skipped (for example a second click): the theme is applied anyway */
  }
});

/* While the circle opens, the browser gives every press to <html> instead of the link or
   button under it. So a press ends the transition, and the click is passed on. */
const controlAt = ({ clientX, clientY }) => document.elementFromPoint(clientX, clientY)?.closest("a, button");
let pressed = null;

document.addEventListener("pointerdown", (event) => {
  pressed = null;
  if (!transition) return;
  transition.skipTransition();
  pressed = controlAt(event);
}, true);

document.addEventListener("click", (event) => {
  const control = pressed;
  pressed = null;
  if (control && event.target === root && controlAt(event) === control) {
    control.dispatchEvent(new MouseEvent("click", event)); // the copy keeps Ctrl, Shift and so on
  }
}, true);
