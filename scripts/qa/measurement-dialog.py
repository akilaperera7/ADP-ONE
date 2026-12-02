"""Run against the loopback preview started with node local-preview/serve.mjs --accounts."""

import argparse
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


WIDTHS = (320, 390, 402, 430)
HEIGHT = 844
KEYBOARD_HEIGHT = 410
KEYBOARD_TOP = 56
FIELDS = {
    "Body weight": ("weight", "73.4"),
    "Body fat": ("bodyFat", "21.6"),
    "Waist": ("waist", "82.5"),
    "Chest": ("chest", "99.2"),
    "Arms": ("arms", "34.6"),
    "Thighs": ("thighs", "55.2"),
    "Hips": ("hips", "96.5"),
}


def set_keyboard_viewport(page, width, opened):
    # Keep the layout viewport unchanged, as iOS does with the software keyboard.
    page.evaluate(
        """({width, top, height, opened}) => {
            const viewport = window.visualViewport;
            const metrics = {width: width - 8, height, offsetTop: top, offsetLeft: 4};
            for (const [name, value] of Object.entries(metrics)) {
                if (opened) Object.defineProperty(viewport, name, {value, configurable: true});
                else delete viewport[name];
            }
            viewport.dispatchEvent(new Event('resize'));
            viewport.dispatchEvent(new Event('scroll'));
        }""",
        dict(width=width, top=KEYBOARD_TOP, height=KEYBOARD_HEIGHT, opened=opened),
    )


def inside(inner, outer):
    assert inner and outer, (inner, outer)
    assert inner["x"] >= outer["x"] - 1 and inner["y"] >= outer["y"] - 1, (inner, outer)
    for position, length in (("x", "width"), ("y", "height")):
        assert inner[position] + inner[length] <= outer[position] + outer[length] + 1, (inner, outer)


def check_layout(page, dialog, width, keyboard):
    top, height = (KEYBOARD_TOP, KEYBOARD_HEIGHT) if keyboard else (0, HEIGHT)
    left, right = (4, width - 4) if keyboard else (0, width)
    # The test supplies asymmetric safe-area values through the modal's inset properties.
    box = dialog.bounding_box()
    inside(box, dict(x=left + 20, y=top + 28, width=right - left - 43, height=height - 62))
    inside(dialog.get_by_role("button", name="Close", exact=True).bounding_box(), box)
    assert page.evaluate("document.documentElement.scrollWidth") == width
    assert page.evaluate("window.scrollX") == 0
    assert dialog.evaluate("d => d.scrollWidth === d.clientWidth")


def check_theme(dialog, theme):
    surface, text, field = (
        ("rgb(28, 33, 48)", "rgb(244, 245, 253)", "rgb(38, 44, 61)") if theme == "dark"
        else ("rgb(255, 255, 255)", "rgb(19, 34, 56)", "rgb(233, 239, 246)")
    )
    expect(dialog).to_have_css("background-color", surface)
    expect(dialog.locator(".form-actions")).to_have_css("background-color", surface)
    expect(dialog.get_by_label("Date", exact=True)).to_have_css("background-color", field)
    expect(dialog.get_by_label("Notes (optional)")).to_have_css("color", text)
    expect(dialog.get_by_role("heading")).to_have_css("color", text)
    primary = "rgb(32, 93, 100)" if theme == "dark" else "rgb(197, 237, 233)"
    expect(dialog.get_by_role("button", name="Save measurement")).to_have_css("background-color", primary)
    expect(dialog).to_have_css("color-scheme", theme)


def records(page):
    response = page.request.get("/api/fitness")
    assert response.ok
    payload = response.json()
    assert payload["user"]["id"] == "fixture-a"
    return {row["id"]: row for row in payload["data"]["measurements"]}


def set_theme(page, theme):
    account = page.request.get("/api/fitness").json()
    assert account["user"]["id"] == "fixture-a"
    response = page.request.post(
        "/api/fitness",
        headers={"Origin": account_origin(page), "X-ADP-Expected-Account": "fixture-a"},
        data={"action": "save", "collection": "targets", "value": {**account["data"]["targets"], "theme": theme}},
    )
    assert response.ok, response.text()
    page.reload()
    page.add_style_tag(content=SAFE_AREA)
    expect(page.locator("html")).to_have_class(re.compile(rf"\b{theme}\b"))


def account_origin(page):
    return page.url.split("/#", 1)[0].rstrip("/")


def open_measurements(page):
    page.get_by_role("button", name="+ Log weight", exact=True).tap()
    dialog = page.get_by_role("dialog", name="Log body measurements")
    expect(dialog.get_by_role("button", name="Save measurement")).to_be_visible()
    expect(page.get_by_role("button", name="+ Log weight", exact=True)).to_have_count(0)
    return dialog


def capture(page, output, name, clip=None):
    if output:
        page.evaluate("document.fonts.ready")
        page.screenshot(path=output / f"{name}.png", animations="disabled", clip=clip)


def verify_measurements(page, width, browser_name, output):
    before = records(page)
    for theme in ("light", "dark"):
        set_theme(page, theme)
        dialog = open_measurements(page)
        check_layout(page, dialog, width, keyboard=False)
        check_theme(dialog, theme)
        capture(page, output, f"after-{width}-{theme}")
        save = dialog.get_by_role("button", name="Save measurement")
        inside(save.bounding_box(), dialog.bounding_box())
        notes = dialog.get_by_label("Notes (optional)")
        notes.focus()
        set_keyboard_viewport(page, width, opened=True)
        check_layout(page, dialog, width, keyboard=True)
        fields = dialog.locator(".fitness-modal-fields")
        inside(notes.bounding_box(), fields.bounding_box())
        assert fields.evaluate("e => e.scrollHeight > e.clientHeight && e.scrollWidth === e.clientWidth")
        pinned = save.bounding_box()
        inside(pinned, dialog.bounding_box())
        if theme == "light":
            dialog.get_by_role("button", name="Cancel", exact=True).tap()
            expect(dialog).to_have_count(0)
            set_keyboard_viewport(page, width, opened=False)
            assert records(page) == before

    set_keyboard_viewport(page, width, opened=False)
    check_layout(page, dialog, width, keyboard=False)
    set_keyboard_viewport(page, width, opened=True)
    assert save.bounding_box() == pinned

    date = f"2025-01-{WIDTHS.index(width) + (1 if browser_name == 'webkit' else 11):02}"
    dialog.get_by_label("Date", exact=True).fill(date)
    for label, (_, value) in FIELDS.items():
        field = dialog.get_by_label(label)
        row = field.locator("xpath=ancestor::label")
        row.scroll_into_view_if_needed()
        inside(field.bounding_box(), fields.bounding_box())
        inside(row.get_by_text(label, exact=True).bounding_box(), fields.bounding_box())
        field.fill(value)
    notes = dialog.get_by_label("Notes (optional)")
    notes.scroll_into_view_if_needed()
    inside(notes.bounding_box(), fields.bounding_box())
    notes.fill("Synthetic QA measurement")
    expect(notes).to_be_focused()
    assert fields.evaluate("e => e.scrollTop > 0")
    assert save.bounding_box() == pinned
    capture(page, output, f"after-{width}-keyboard-viewport",
            clip=dict(x=0, y=0, width=width, height=KEYBOARD_TOP + KEYBOARD_HEIGHT))
    save.tap()
    expect(dialog).to_have_count(0)
    set_keyboard_viewport(page, width, opened=False)

    after = records(page)
    matching = [row for row in after.values() if row["date"] == date]
    assert len(matching) == 1
    row, = matching
    expected = {"id": row["id"], "date": date, "notes": "Synthetic QA measurement",
                **{key: float(value) for key, value in FIELDS.values()}}
    assert row == expected
    assert after == {**before, row["id"]: expected}

    page.reload()
    page.get_by_text("Measurement history", exact=True).tap()
    edit = page.get_by_role("button", name=re.compile(r"73[.,]4 kg")).first
    edit.tap()
    dialog = page.get_by_role("dialog", name="Edit measurement")
    expect(dialog.get_by_label("Notes (optional)")).to_have_value(expected["notes"])
    for label, (_, value) in FIELDS.items():
        expect(dialog.get_by_label(label)).to_have_value(value)
    dialog.get_by_label("Body weight").fill("74.1")
    dialog.get_by_role("button", name="Save measurement").tap()
    expect(dialog).to_have_count(0)
    expected["weight"] = 74.1
    assert records(page) == {**before, row["id"]: expected}

    page.get_by_role("button", name=re.compile(r"74[.,]1 kg")).first.tap()
    dialog = page.get_by_role("dialog", name="Edit measurement")
    dialog.get_by_label("Body weight").fill("80")
    dialog.get_by_role("button", name="Cancel", exact=True).tap()
    expect(dialog).to_have_count(0)
    expect(page.get_by_role("button", name="+ Log weight", exact=True)).to_be_visible()
    assert records(page) == {**before, row["id"]: expected}


def verify_shared_dialogs(page, width):
    for route, trigger, title in (
        ("calendar", re.compile(r"^(＋ Event|\+ Add event)$"), "New calendar event"),
        ("financials", "Set monthly budget", "Budget"),
    ):
        page.goto(f"{account_origin(page)}/#{route}")
        page.add_style_tag(content=SAFE_AREA)
        page.get_by_role("button", name=trigger, exact=True).filter(visible=True).first.tap()
        dialog = page.get_by_role("dialog", name=re.compile(title, re.I))
        expect(dialog).to_be_visible()
        expect(page.get_by_role("navigation", name="Main navigation")).to_have_count(0)
        check_layout(page, dialog, width, keyboard=False)
        set_keyboard_viewport(page, width, opened=True)
        check_layout(page, dialog, width, keyboard=True)
        dialog.get_by_role("button", name="Close", exact=True).tap()
        expect(dialog).to_have_count(0)
        set_keyboard_viewport(page, width, opened=False)


SAFE_AREA = """.fitness-modal[data-slot="dialog-content"] {
    --modal-top: 28px;
    --modal-right: 23px;
    --modal-bottom: 34px;
    --modal-left: 20px;
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--browser", choices=("webkit", "chromium"), default="webkit")
    parser.add_argument("--executable")
    parser.add_argument("--port", type=int, default=8374)
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
    origin = f"http://127.0.0.1:{args.port}"
    with sync_playwright() as playwright:
        browser = getattr(playwright, args.browser).launch(executable_path=args.executable)
        for width in WIDTHS:
            context = browser.new_context(
                viewport={"width": width, "height": HEIGHT}, device_scale_factor=1, is_mobile=True,
                has_touch=True, reduced_motion="reduce", service_workers="block", base_url=origin,
            )
            # Fail closed if this is pointed at a service other than the fixture preview.
            context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/") else route.abort())
            page = context.new_page()
            page.goto(f"{origin}/staging-accounts")
            page.get_by_role("heading", name="Local staging accounts").wait_for()
            page.get_by_role("button", name="Open account A").click()
            page.goto(f"{origin}/#body-weight")
            page.get_by_role("button", name="+ Log weight", exact=True).wait_for()
            verify_measurements(page, width, args.browser, args.screenshots)
            verify_shared_dialogs(page, width)
            context.close()
            print(f"PASS {args.browser} {width}px measurements and shared dialogs", flush=True)
        browser.close()


if __name__ == "__main__":
    main()
