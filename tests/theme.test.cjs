const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {test} = require("node:test");

function loadTheme(initial = {}, blocked = false) {
    const listeners = new Map(), windowListeners = new Map(), storage = new Map(Object.entries(initial));
    const on = (map, type, callback) => {
        if (!map.has(type)) map.set(type, []);
        map.get(type).push(callback);
    };
    const emit = (map, type, event = {}) => {
        for (const callback of map.get(type) || []) callback(event);
    };
    const root = {dataset: {}};
    const summary = {focus(options) { this.focused = true; this.preventScroll = options?.preventScroll; }, setAttribute(name, value) { this[name] = value; }};
    const label = {textContent: "Auto"};
    const buttons = ["light", "auto", "dark"].map(theme => ({
        dataset: {themeValue: theme},
        attributes: new Map(),
        addEventListener(type, callback) { this[type] = callback; },
        setAttribute(name, value) { this.attributes.set(name, value); },
    }));
    const groupListeners = new Map();
    const group = {
        dataset: {selected: "auto"},
        open: false,
        querySelector(selector) { return selector === "summary" ? summary : label; },
        querySelectorAll() { return buttons; },
        contains(target) { return target === group || target === summary || buttons.includes(target); },
        addEventListener(type, callback) { on(groupListeners, type, callback); },
    };
    const navigation = {toggleAttribute() {}, classList: {add() {}}};
    const document = {
        documentElement: root, readyState: "loading",
        querySelector(selector) { return selector === ".theme-switch" ? group : navigation; },
        addEventListener(type, callback) { on(listeners, type, callback); },
    };
    let language = "en";
    const context = vm.createContext({
        document, window: {addEventListener(type, callback) { on(windowListeners, type, callback); }},
        localStorage: {
            getItem(key) { if (blocked) throw Error("Storage denied"); return storage.get(key) ?? null; },
            setItem(key, value) { if (blocked) throw Error("Storage denied"); storage.set(key, value); },
            removeItem(key) { if (blocked) throw Error("Storage denied"); storage.delete(key); },
        },
        i18n: {translate: (key, values = {}) => ({light: language === "fr" ? "Clair" : "Light", auto: "Auto", dark: language === "fr" ? "Sombre" : "Dark", selectedTheme: language === "fr" ? "Thème : " + values.theme : "Theme: " + values.theme})[key]},
        scrollY: 0,
        requestAnimationFrame: () => 1,
    });
    const source = fs.readFileSync(path.resolve(__dirname, "..", "theme.js"), "utf8");
    vm.runInContext(source, context);
    const ready = () => emit(listeners, "DOMContentLoaded");
    const choose = theme => { group.open = true; summary.focused = false; buttons.find(b => b.dataset.themeValue === theme).click(); };
    const expect = (theme, translated) => {
        assert.equal(root.dataset.theme, theme === "auto" ? undefined : theme);
        assert.equal(group.dataset.selected, theme);
        assert.equal(label.textContent, translated);
        assert.equal(summary["aria-label"], (language === "fr" ? "Thème : " : "Theme: ") + translated);
        assert.deepEqual(buttons.map(b => b.attributes.get("aria-pressed")), ["light", "auto", "dark"].map(b => String(b === theme)));
    };
    return {root, storage, summary, group, ready, choose, expect,
        storageEvent: key => emit(windowListeners, "storage", {key}),
        clickOutside: () => emit(listeners, "click", {target: {}}),
        escape: () => emit(groupListeners, "keydown", {key: "Escape"}),
        language: value => {language = value; emit(listeners, "languagechange");},
    };
}
const key = "password-theme";
const labels = {light: "Light", auto: "Auto", dark: "Dark"};

test("applies valid preference before DOM ready and ignores invalid values", () => {
    for (const preference of ["light", "dark", "auto", "unexpected", null]) {
        const ui = loadTheme({[key]: preference, unrelated: "preserved"});
        const expected = ["light", "dark"].includes(preference) ? preference : "auto";
        assert.equal(ui.root.dataset.theme, expected === "auto" ? undefined : expected);
        ui.ready();
        ui.expect(expected, labels[expected]);
        assert.equal(ui.storage.get("unrelated"), "preserved");
    }
});
test("persists only explicit preferences and restores focus", () => {
    const ui = loadTheme({unrelated: "preserved"});
    ui.ready();
    for (const choice of ["light", "dark", "auto"]) {
        ui.choose(choice);
        ui.expect(choice, labels[choice]);
        assert.equal(ui.storage.get(key), choice === "auto" ? undefined : choice);
        assert.equal(ui.group.open, false);
        assert.equal(ui.summary.focused, true);
        assert.equal(ui.summary.preventScroll, true);
    }
    assert.equal(ui.storage.get("unrelated"), "preserved");
    ui.group.open = true; ui.clickOutside(); assert.equal(ui.group.open, false);
    ui.group.open = true; ui.summary.focused = false; ui.escape(); assert.equal(ui.group.open, false); assert.equal(ui.summary.focused, true); assert.equal(ui.summary.preventScroll, true);
});
test("synchronizes its own storage key and clear but not unrelated keys", () => {
    const ui = loadTheme({[key]: "light"}); ui.ready();
    ui.storage.set(key, "dark"); ui.storageEvent("other"); ui.expect("light", labels.light);
    ui.storageEvent(key); ui.expect("dark", labels.dark);
    ui.storage.clear(); ui.storageEvent(null); ui.expect("auto", labels.auto);
});
test("permits in-memory choices if storage is denied", () => {
    const ui = loadTheme({}, true);
    ui.ready(); ui.expect("auto", labels.auto);
    ui.choose("dark"); ui.expect("dark", labels.dark);
    ui.choose("auto"); ui.expect("auto", labels.auto);
});
test("password language updates labels without changing preference", () => {
    const ui = loadTheme({"password-theme": "dark"}); ui.ready();
    ui.language("fr"); ui.expect("dark", "Sombre");
    assert.equal(ui.storage.get("password-theme"), "dark");
});
