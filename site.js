const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Close the phone menu after a link is chosen.
const nav = document.querySelector("#nav");
nav.addEventListener("click", (event) => {
  if (event.target.closest("a") && nav.matches(":popover-open")) nav.hidePopover();
});

// Light or dark colours: the visitor's choice is remembered. Until they choose, the page follows their device.
const themeButton = document.querySelector(".theme");
const isDark = () => document.documentElement.dataset.theme === "dark";
const updateThemeButton = () => themeButton.setAttribute("aria-pressed", isDark());
const refreshTheme = () => { applyTheme(); updateThemeButton(); };
themeButton.addEventListener("click", () => {
  const theme = isDark() ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  updateThemeButton();
  // Some private windows block saving; the button still works for the page.
  try { localStorage.setItem("theme", theme); } catch {}
});
systemDark.addEventListener("change", refreshTheme);
// Pages reached with the back button may have been left in the other mode.
addEventListener("pageshow", (event) => { if (event.persisted) refreshTheme(); });
updateThemeButton();

// Count up to the length written in the page. Screen readers get the plain value instead.
const figure = document.querySelector(".figure-value");
const target = Number(figure?.textContent.replaceAll(",", ""));
if (target && !calm) {
  // Starting at the same digit count, in a typeface with equal-width figures, keeps the number still.
  const from = 10 ** (String(target).length - 1);
  const duration = 2200;
  figure.setAttribute("aria-hidden", "true");
  figure.insertAdjacentHTML("beforebegin", `<span class="visually-hidden">${figure.textContent}</span>`);
  let start;
  const step = (now) => {
    start ??= now;
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - (1 - progress) ** 4;
    figure.textContent = Math.round(from + (target - from) * eased).toLocaleString("en-US");
    if (progress < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  // Browsers pause frames in background tabs, so make sure the true figure always lands.
  setTimeout(() => { start = -Infinity; step(0); }, duration + 500);
}

// Photo cards: the arrows move one card at a time.
const cards = document.querySelector(".cards");
if (cards) {
  const arrows = document.querySelectorAll(".arrows button");
  const updateArrows = () => {
    const end = cards.scrollWidth - cards.clientWidth;
    arrows[0].disabled = cards.scrollLeft < 2;
    arrows[1].disabled = cards.scrollLeft > end - 2;
  };
  for (const arrow of arrows) {
    arrow.addEventListener("click", () => {
      const [first, second] = cards.children;
      cards.scrollBy({ left: arrow.dataset.step * (second.offsetLeft - first.offsetLeft), behavior: calm ? "auto" : "smooth" });
    });
  }
  cards.addEventListener("scroll", updateArrows, { passive: true });
  new ResizeObserver(updateArrows).observe(cards);
}

// Photos open larger when chosen. A click anywhere, or Esc, closes them.
const preview = document.querySelector(".preview");
const openPreview = ({ currentTarget: photo }) => {
  preview.querySelector("img").src = photo.currentSrc || photo.src;
  preview.querySelector("p").textContent = photo.alt;
  preview.showModal();
};
for (const photo of document.querySelectorAll(".gallery img, .fleet img")) {
  photo.classList.add("can-preview");
  photo.tabIndex = 0;
  photo.setAttribute("role", "button");
  photo.addEventListener("click", openPreview);
  photo.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    openPreview(event);
  });
}
preview.addEventListener("click", () => preview.close());

// Page bar: hidden while the top or bottom of the page is in view.
const dock = document.querySelector(".dock");
const covered = new Set();
const dockObserver = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) covered[isIntersecting ? "add" : "delete"](target);
  dock.classList.toggle("is-away", covered.size > 0);
}, { rootMargin: "-40% 0px 0px" });
dockObserver.observe(document.querySelector("main > :first-child"));
dockObserver.observe(document.querySelector(".footer"));

// Province map. Projects live in the page; provinces.js holds the names and outlines.
const map = document.querySelector(".map");
if (map) {
  const svg = map.querySelector("svg");
  const noProjects = document.querySelector("#no-projects");
  const places = new Map(
    [...document.querySelectorAll(".place[data-province]")].map((place) => [place.dataset.province, place]),
  );

  const draw = (tag, attributes, parent) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    parent.append(node);
    return node;
  };

  const shapes = draw("g", {}, svg);
  const labels = draw("g", {}, svg);

  Object.entries(PROVINCES).forEach(([id, province], index) => {
    const { x, y, d, left, callout } = province;
    const name = province[document.documentElement.lang];
    const status = places.get(id)?.dataset.status ?? "none";
    const shape = draw("path", {
      d,
      "data-id": id,
      class: `province is-${status}`,
      style: `--i: ${index}`,
      role: "button",
      tabindex: 0,
      "aria-label": name,
    }, shapes);
    draw("title", {}, shape).textContent = name;

    const label = draw("g", { "data-id": id, class: `label is-${status}`, "aria-hidden": true, transform: `translate(${x} ${y})` }, labels);
    if (callout) {
      const [start, width, lineX] = callout;
      const group = draw("g", { class: "callout", transform: `translate(${-x} ${-y})` }, label);
      draw("path", { d: `M${lineX} -45L${x} ${y}` }, group);
      draw("rect", { x: start, y: -190, width, height: 145, rx: 36 }, group);
      draw("text", { x: start + width / 2, y: -117, dy: "0.35em", "text-anchor": "middle" }, group).textContent = name;
    }
    draw("circle", { class: "hit", r: 26 }, label);
    if (status === "now") draw("circle", { class: "pulse", r: 9 }, label);
    draw("circle", { class: "dot", r: 9 }, label);
    draw("text", { x: left ? -18 : 18, dy: "0.35em", "text-anchor": left ? "end" : "start" }, label).textContent = name;
  });

  const show = (id) => {
    for (const node of svg.querySelectorAll("[data-id]")) node.classList.toggle("is-selected", node.dataset.id === id);
    for (const shape of shapes.children) shape.setAttribute("aria-pressed", shape.dataset.id === id);
    for (const [province, place] of places) place.hidden = province !== id;
    noProjects.hidden = places.has(id);
    noProjects.querySelector("h3").textContent = PROVINCES[id][document.documentElement.lang];
  };

  const choose = (event) => {
    const id = event.target.closest("[data-id]")?.dataset.id;
    if (!id) return;
    show(id);
    // On phones the details sit below the map, so bring them into view.
    (places.get(id) ?? noProjects).scrollIntoView({ block: "nearest" });
  };
  svg.addEventListener("click", choose);
  svg.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    choose(event);
  });

  // Phones get room above the map for the buttons of the smallest provinces.
  const phone = matchMedia("(max-width: 40rem)");
  const wideView = svg.getAttribute("viewBox");
  const fitView = () => svg.setAttribute("viewBox", phone.matches ? "-6 -194 1012 698" : wideView);
  phone.addEventListener("change", fitView);
  fitView();

  map.hidden = false;
  show("orkhon");

  if (!calm) {
    map.classList.add("is-waiting");
    new IntersectionObserver((entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      map.classList.remove("is-waiting");
      observer.disconnect();
    }, { threshold: 0.25 }).observe(svg);
  }
}
