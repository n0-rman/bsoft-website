"""Builds the pages in mn/ and en/ from src/. Edit src/, then run: python3 build.py"""
import re
from pathlib import Path

ROOT = Path(__file__).parent
LAYOUT = (ROOT / "src/layout.html").read_text()
PAGES = ["home", "about", "services", "projects", "equipment", "contact"]
TEXT = {
    "mn": {
        "company": "Б Софт ХХК", "homeLabel": "нүүр хуудас", "skip": "Үндсэн агуулга руу очих", "menu": "Цэс",
        "navLabel": "Үндсэн цэс", "dockLabel": "Хуудсууд", "up": "Дээш буцах", "otherLang": "en", "otherName": "English",
        "links": ["Бидний тухай", "Үйлчилгээ", "Төслүүд", "Техник", "Холбоо барих"],
    },
    "en": {
        "company": "B Soft LLC", "homeLabel": "home", "skip": "Skip to content", "menu": "Menu",
        "navLabel": "Main", "dockLabel": "Pages", "up": "Back to top", "otherLang": "mn", "otherName": "Монгол",
        "links": ["About us", "Services", "Projects", "Equipment", "Contact"],
    },
}


def build(lang, page):
    source = (ROOT / f"src/{lang}/{page}.html").read_text()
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
        "home": home, "root": root,
    }
    html = LAYOUT
    for name, value in values.items():
        html = html.replace("{{" + name + "}}", value)
    assert "{{" not in html, f"unfilled placeholder in {lang}/{page}"
    target = ROOT / lang / values["path"] / "index.html"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html)


for lang in TEXT:
    for page in PAGES:
        build(lang, page)
