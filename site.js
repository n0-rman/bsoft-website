const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Close the phone menu after a link is chosen.
const nav = document.querySelector("#nav");
nav.addEventListener("click", (event) => {
  if (event.target.closest("a") && nav.matches(":popover-open")) nav.hidePopover();
});

// Count up to the tender value written in the page. Screen readers get the plain value instead.
const figure = document.querySelector(".figure-value");
if (!calm) {
  const target = Number(figure.textContent.replaceAll(",", ""));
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

// Service cards: the arrows move one card at a time.
const cards = document.querySelector(".cards");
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

// Section bar: hidden over the hero and footer, and highlights the section in the middle of the screen.
const dock = document.querySelector(".dock");
const covered = new Set();
const dockObserver = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) covered[isIntersecting ? "add" : "delete"](target);
  dock.classList.toggle("is-away", covered.size > 0);
}, { rootMargin: "-40% 0px 0px" });
dockObserver.observe(document.querySelector(".hero"));
dockObserver.observe(document.querySelector(".footer"));
const sections = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const link = dock.querySelector(`[href="#${target.id}"]`);
    if (isIntersecting) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
}, { rootMargin: "-50% 0px -50%" });
for (const section of document.querySelectorAll("main > section[id]")) sections.observe(section);

// Province map. Projects live in the page; provinces.js holds the names and outlines.
const map = document.querySelector(".map");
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
  const { x, y, d } = province;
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
  draw("circle", { class: "hit", r: 26 }, label);
  if (status === "now") draw("circle", { class: "pulse", r: 9 }, label);
  draw("circle", { class: "dot", r: 9 }, label);
  draw("text", { x: 18, dy: "0.35em" }, label).textContent = name;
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
