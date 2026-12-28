/* Email: assembled here so the address is not in the HTML for simple scrapers to collect. */
const address = ["iliastzanis1", "gmail.com"].join("@");

document.querySelectorAll("[data-email]").forEach((link) => {
  link.href = `mailto:${address}`;
  if ("emailText" in link.dataset) link.textContent = address;
});

/* Menu: floats once the hero, and the menu in it, is out of view. */
const masthead = document.querySelector(".masthead");

new IntersectionObserver(([hero]) => {
  masthead.classList.toggle("is-floating", !hero.isIntersecting);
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

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

document.getElementById("theme-button").addEventListener("click", async (event) => {
  const current = root.dataset.theme ?? (systemDark.matches ? "dark" : "light");
  const next = current === "dark" ? "light" : "dark";
  const apply = () => { root.dataset.theme = next; };

  try {
    localStorage.setItem("selected-theme", next);
  } catch {
    /* storage blocked: the choice lasts for this visit only */
  }

  if (!document.startViewTransition || reducedMotion.matches) {
    apply();
    return;
  }

  event.currentTarget.querySelector("svg").animate(
    { transform: ["rotate(0)", "rotate(360deg)"] },
    { duration: 600, easing: "ease-in-out" }
  );

  // The new theme opens as a circle from the centre of the button.
  const box = event.currentTarget.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  try {
    await document.startViewTransition(apply).ready;
    root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 600, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" }
    );
  } catch {
    /* transition skipped (for example a second click): the theme is applied anyway */
  }
});
