"""Exercise the search worker with deliberately out-of-order records and old links."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import gzip
import json
import os
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory() as tmp:
    site = Path(tmp) / "namesforget"
    shutil.copytree(Path(__file__).resolve().parents[1] / "web", site)
    data = site / "data"
    data.mkdir()
    records = [
        ["Far", "BC", "F", "City", "", [], [49.07, -122], "far"],
        ["Unmapped", "BC", "U", "City", "", [], None, "unmapped"],
        ["Close", "BC", "C", "City", "", [], [49.001, -122], "close"],
    ]
    (data / "bc.gz").write_bytes(gzip.compress(json.dumps(records).encode()))
    (data / "manifest.json").write_text(json.dumps({
        "version": 1, "count": 3, "sources": [], "built": "2025-09-01", "types": ["City"],
        "groups": [{"id": "bc", "label": "BC", "count": 3, "shards": ["bc.gz"]}],
    }))
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=tmp)) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                base = f"http://127.0.0.1:{server.server_port}/namesforget/"
                page = browser.new_page(viewport={"width": 320, "height": 800})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.route("**/assets/tool-metrics.js", lambda route: route.fulfill(body=""))
                page.goto(base + "#near=49,-122&km=10&group=bc")
                cards = page.locator("#records h3 button")
                expect(cards).to_have_text(["Close", "Far"])
                page.select_option("#km", "1")
                expect(cards).to_have_text(["Close"])
                cards.first.click()
                expect(page.locator("#continue a").last).to_have_attribute(
                    "href", "/bcplacenames/#near=49.001000,-122.000000&km=10")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.goto(base + "#near=broken&km=1&group=bc")
                expect(page.locator("#detail")).to_be_hidden()
                expect(page.locator("#status")).to_contain_text("incomplete")
                expect(cards).to_have_count(0)
                page.goto(base + "#group=bc")
                expect(cards).to_have_count(3)
                cards.last.click()
                expect(page.locator("#continue")).to_be_hidden()
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()
