"""Builds the pages in mn/ and en/ from src/. Edit src/, then run: python3 build.py"""
import os
import re
from pathlib import Path

ROOT = Path(__file__).parent
SITE = "https://n0-rman.github.io/bsoft-website"  # Change this when the site moves to its own domain.
PAGES = ["home", "about", "services", "projects", "equipment", "contact"]
TEXT = {
    "mn": {
        "company": "Б Софт ХХК", "homeLabel": "нүүр хуудас", "skip": "Үндсэн агуулга руу очих", "menu": "Цэс", "darkMode": "Харанхуй горим",
        "navLabel": "Үндсэн цэс", "dockLabel": "Хуудсууд", "up": "Дээш буцах", "close": "Хаах", "otherLang": "en", "otherName": "English",
        "links": ["Бидний тухай", "Үйлчилгээ", "Төслүүд", "Техник", "Холбоо барих"],
    },
    "en": {
        "company": "B Soft LLC", "homeLabel": "home", "skip": "Skip to content", "menu": "Menu", "darkMode": "Dark mode",
        "navLabel": "Main", "dockLabel": "Pages", "up": "Back to top", "close": "Close", "otherLang": "mn", "otherName": "Монгол",
        "links": ["About us", "Services", "Projects", "Equipment", "Contact"],
    },
}


def source_path(lang, page):
    return ROOT / f"src/{lang}/{page}.html"


def render(lang, page, source):
    # The first line of every page is <!-- title | description -->; the title itself may contain " | ".
    meta, content = source.split("\n", 1)
    title, description = re.fullmatch(r"<!-- (.+) \| (.+) -->", meta).groups()
    is_home = page == "home"
    home, root = ("./", "../") if is_home else ("../", "../../")
    current = ' aria-current="page"'
    links = [
        f'<a href="{home}{name}/"{current if name == page else ""}>{label}</a>'
        for name, label in zip(PAGES[1:], TEXT[lang]["links"])
    ]
    scripts = ["provinces.js", "site.js"] if page == "projects" else ["site.js"]
    values = {
        **TEXT[lang], "lang": lang, "title": title, "description": description, "content": content,
        "path": "" if is_home else f"{page}/", "links": "\n      ".join(links),
        "scripts": "\n  ".join(f'<script src="{root}{name}" defer></script>' for name in scripts),
        "home": home, "root": root, "site": SITE,
    }
    html = (ROOT / "src/layout.html").read_text()
    for name, value in values.items():
        html = html.replace("{{" + name + "}}", value)
    # The company's name stays on one line.
    html = html.replace("Эрдэнэт үйлдвэр", "Эрдэнэт&nbsp;үйлдвэр")
    assert "{{" not in html, f"unfilled placeholder in {lang}/{page}"
    return html


def build(lang, page):
    target = ROOT / lang / ("" if page == "home" else page) / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(render(lang, page, source_path(lang, page).read_text()))


def check():
    """Stops the build on dead links, missing files, or languages and project lists that no longer match."""
    files = {str(path.relative_to(ROOT)) for path in ROOT.rglob("*") if path.is_file()}
    pages = {f"{lang}/{'' if page == 'home' else page + '/'}index.html": (lang, page) for lang in TEXT for page in PAGES}
    html = {name: (ROOT / name).read_text() for name in pages}
    errors = []
    for name, text in html.items():
        links = re.findall(r'(?:src|href)="([^"]+)"', text)
        links += [item.split()[0] for value in re.findall(r'srcset="([^"]+)"', text) for item in value.split(",")]
        for link in links:
            if re.match(r"https?:|mailto:|tel:", link):
                continue
            path, _, anchor = link.partition("#")
            target = os.path.normpath(os.path.join(os.path.dirname(name), path)) if path else name
            if path.endswith("/"):
                target += "/index.html"
            if target not in files:
                errors.append(f"{name}: missing file {link}")
            elif anchor and f'id="{anchor}"' not in (ROOT / target).read_text():
                errors.append(f"{name}: dead link {link}")
    for page in PAGES:
        shapes = [re.findall(r'<\w+|(?:id|src|href|data-[\w-]+)="[^"]*"', source_path(lang, page).read_text()) for lang in TEXT]
        if shapes[0] != shapes[1]:
            errors.append(f"{page}: Mongolian and English have different structure")
    for lang in TEXT:
        text = source_path(lang, "projects").read_text()
        on_map = {(year, title) for title, year in re.findall(r"<li>([^<]+) <span>(\d{4})</span>", text)}
        in_list = set(re.findall(r'<span class="year">(\d{4})</span><h3>([^<]+)</h3>', text))
        for year, title in sorted(on_map ^ in_list):
            errors.append(f"{lang}/projects: only in one of the map and the list: {year} {title}")
    if errors:
        raise SystemExit("\n".join(errors))


if __name__ == "__main__":
    for lang in TEXT:
        for page in PAGES:
            build(lang, page)
    check()
