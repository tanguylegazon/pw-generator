const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {test} = require("node:test");
const {loadUi} = require("./randomness.helpers.cjs");

function fixture(options = {}) {
    let generations = 0;
    const copied = [];
    // Distinct deterministic passwords satisfying the application's class constraints.
    const generator = (length, charset) => {
        generations++;
        const prefix = [..."aA0!"].filter(char => charset.includes(char)).join("");
        return (prefix + (generations % 2 ? "x" : "y").repeat(length)).slice(0, length);
    };
    const ui = loadUi(generator, {
        clipboard: {writeText: async value => copied.push(value)},
        ...options,
    });
    return {ui, copied, generations: () => generations};
}

test("Transient fields opt out of autocomplete and session restoration", () => {
    const source = fs.readFileSync(path.resolve(__dirname, "..", "index.html"), "utf8");
    for (const id of ["pw-field", "pw-animation", "pw-length", "excluded-characters"]) {
        const input = source.match(new RegExp('<input\\b[^>]*\\bid="' + id + '"[^>]*>'));
        assert(input, id);
        assert.match(input[0], /\bautocomplete="off"/);
    }
});

test("Page departure cancels pending regeneration, repeat and animation; history restore generates afresh", async () => {
    const {ui, copied, generations} = fixture({reducedMotion: false});
    const page = ui.getElement("window");
    const length = ui.getElement("pw-length");
    const password = ui.getElement("pw-field");
    const overlay = ui.getElement("pw-animation");
    const old = password.value;

    length.value = "20";
    await length.emit("input");
    await ui.getElement("pw-length-increase").emit("pointerdown", {button: 0, pointerId: 1});
    await page.emit("pagehide", {persisted: true});
    assert.equal(password.value, "");
    assert.equal(overlay.value, "");
    assert.equal(overlay.hidden, true);
    assert.equal(password.classList.contains("scrambling"), false);
    assert.equal(ui.frames.size, 0);
    assert.equal(ui.timers.size, 0);
    assert.equal(ui.getElement("entropy-bar").style.inlineSize, "0%");
    ui.advance(2000);
    // A queued blur or click after pagehide must not repopulate the cleared field.
    await length.emit("blur");
    await ui.getElement("pw-refresh").emit("click");
    assert.equal(generations(), 1);
    assert.equal(password.value, "");
    await ui.getElement("pw-copy").emit("click");
    assert.equal(copied.length, 0);

    await page.emit("pageshow", {persisted: true});
    assert.equal(password.value.length, 20);
    assert.notEqual(password.value, old);
    assert.equal(generations(), 2);
    await ui.getElement("pw-copy").emit("click");
    assert.deepEqual(copied, [password.value]);
});

test("History restore normalizes incomplete or out-of-range length edits", async () => {
    for (const [input, expected] of [["", 1], ["0", 1], ["2048", 1024], ["17", 17]]) {
        const {ui, copied} = fixture();
        const page = ui.getElement("window");
        const length = ui.getElement("pw-length");
        length.value = input;
        await length.emit("input");
        await page.emit("pagehide", {persisted: true});
        await page.emit("pageshow", {persisted: true});
        const password = ui.getElement("pw-field");
        assert.equal(Number(length.value), expected);
        assert.equal(password.value.length, expected);
        await ui.getElement("pw-copy").emit("click");
        assert.deepEqual(copied, [password.value]);
    }
});

test("Non-cached page show preserves the password generated at page load", async () => {
    const {ui, generations} = fixture();
    const page = ui.getElement("window");
    const password = ui.getElement("pw-field");
    const generated = password.value;
    await page.emit("pageshow", {persisted: false});
    assert.equal(generations(), 1);
    assert.equal(password.value, generated);
});

test("Even a late browser field overwrite is copied exactly as displayed", async () => {
    const {ui, copied} = fixture();
    const password = ui.getElement("pw-field");
    password.value = "restored-fixture";
    ui.getElement("pw-animation").value = "animation-fixture";
    await ui.getElement("pw-copy").emit("click");
    assert.deepEqual(copied, [password.value]);
    assert.equal(password.selected, true);
    assert.equal(ui.getElement("copy-error").hidden, true);

    password.value = "";
    await ui.getElement("pw-copy").emit("click");
    assert.deepEqual(copied, ["restored-fixture"]);
});

test("History restore preserves an empty charset refusal", async () => {
    const ui = loadUi();
    const page = ui.getElement("window");
    const field = ui.getElement("excluded-characters");
    field.value = ui.configure(true, false).charset;
    await field.emit("input");
    await page.emit("pagehide", {persisted: true});
    await page.emit("pageshow", {persisted: true});
    assert.equal(ui.getElement("pw-field").value, "");
    assert.equal(ui.getElement("pw-animation").value, "");
    assert.equal(ui.getElement("pw-copy").disabled, true);
});

test("Clipboard results from before navigation cannot update restored UI feedback", async () => {
    for (const reject of [false, true]) {
        let settle;
        const {ui} = fixture({clipboard: {writeText: () => new Promise((resolve, fail) => {
            settle = reject ? () => fail(new Error("Denied")) : resolve;
        })}});
        const page = ui.getElement("window");
        const copy = ui.getElement("pw-copy").emit("click");
        assert.equal(typeof settle, "function");
        await page.emit("pagehide", {persisted: true});
        await page.emit("pageshow", {persisted: true});
        settle();
        await copy;
        assert.equal(ui.getElement(".copied").style.opacity, "0");
        assert.equal(ui.getElement(".copy").style.opacity, "1");
        assert.equal(ui.getElement("copy-error").hidden, true);
        assert.equal(ui.timers.size, 0);
    }
});

test("Switching visibility without leaving the page preserves the current password", async () => {
    const {ui, generations} = fixture();
    const password = ui.getElement("pw-field");
    const initial = password.value;
    await ui.getElement("document").emit("visibilitychange");
    assert.equal(password.value, initial);
    assert.equal(generations(), 1);
});
