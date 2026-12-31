#!/usr/bin/env python3
"""Small offline preflight for a single static HTML page. No network or execution."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
import argparse
import sys


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.seen = set()
        self.ids = set()
        self.links = []
        self.issues = []
        self.in_title = False

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        line = self.getpos()[0]
        self.in_title = tag == "title"
        if tag == "html" and attrs.get("lang"):
            self.seen.add("lang")
        if tag == "meta" and (attrs.get("name") or "").lower() == "viewport" and attrs.get("content"):
            self.seen.add("viewport")
        if tag == "img" and "alt" not in attrs:
            self.issues.append((line, "图片缺少 alt，装饰图可使用空值"))
        if tag == "h1":
            self.seen.add("h1")
        ident = attrs.get("id")
        if ident:
            if ident in self.ids:
                self.issues.append((line, "同一标识重复出现"))
            self.ids.add(ident)
        key = {"img": "src", "script": "src", "a": "href", "link": "href", "source": "src"}.get(tag)
        if key and attrs.get(key):
            self.links.append((line, attrs[key].strip()))

    def handle_endtag(self, tag):
        if tag == "title":
            self.in_title = False

    def handle_data(self, chars):
        if self.in_title and chars.strip():
            self.seen.add("title")

    def check(self, file):
        self.feed(file.read_text(encoding="utf-8-sig"))
        self.close()
        for flag, title in (("lang", "页面语言"), ("title", "浏览器标题"), ("viewport", "移动视口"), ("h1", "一级标题")):
            if flag not in self.seen:
                self.issues.append((0, "请检查" + title))
        for line, link in self.links:
            if link.startswith(("file:", "/Users/", "/home/")):
                self.issues.append((line, "含私人设备路径，分享前请改为相对链接"))
                continue
            try:
                u = urlsplit(link)
                if u.scheme or u.netloc or u.path.startswith("/"):
                    continue
                if not u.path:
                    if u.fragment and unquote(u.fragment) not in self.ids:
                        self.issues.append((line, "页内跳转找不到目标"))
                    continue
                target = (file.parent / unquote(u.path)).resolve()
                if file.parent not in target.parents and target != file.parent:
                    self.issues.append((line, "引用超出本页面目录，请核实打包范围"))
                elif not target.exists():
                    self.issues.append((line, "找不到相对链接指向的文件"))
            except (OSError, ValueError, RuntimeError):
                self.issues.append((line, "引用无法解析"))
        return sorted(self.issues)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("page", type=Path)
    f = p.parse_args().page
    if not f.is_file() or f.suffix.lower() not in (".htm", ".html"):
        p.error("需要一个现有的 HTML 文件")
    try:
        problems = Page().check(f.resolve())
    except (UnicodeError, OSError):
        print("请检查文件是否可读且为 UTF-8 编码")
        return 2
    for line, msg in problems:
        print((f"第 {line} 行" if line else "整页") + "　" + msg)
    print(f"共 {len(problems)} 项提示。未检查外部链接、脚本运行或画面效果。")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
