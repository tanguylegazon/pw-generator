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
    const root = {dataset: {}, scrollHeight: 844, clientHeight: 844};
    const body = {};
    const frames = [];
    let resizeBody;
    const summary = {focus(options) { this.focused = true; this.preventScroll = options?.preventScroll; }, setAttribute(name, value) { this[name] = value; }};
    const label = {textContent: "Auto"};
    const buttons = ["light", "auto", "dark"].map(theme => ({
        dataset: {themeValue: theme},
        attributes: new Map(),
        addEventListener(type, callback) { this[type] = callback; },
        setAttribute(name, value) { this.attributes.set(name, value); },
    }));
    const groupListeners = new Map();
    const select = {
        value: "auto", options: buttons.map(button => ({value: button.dataset.themeValue})),
        addEventListener(type, callback) { this[type] = callback; },
    };
    const group = {
        dataset: {selected: "auto"},
        open: false,
        querySelector(selector) { return selector === "summary" ? summary : label; },
        querySelectorAll() { return buttons; },
        contains(target) { return target === group || target === summary || buttons.includes(target); },
        addEventListener(type, callback) { on(groupListeners, type, callback); },
    };
    const navigationState = new Set();
    const navigation = {
        toggleAttribute(name, active) {
            if (active) navigationState.add(name);
            else navigationState.delete(name);
        },
        classList: {add() {}},
    };
    const document = {
        documentElement: root, scrollingElement: root, body, readyState: "loading",
        querySelector(selector) {
            if (selector === ".theme-switch") return group;
            if (selector === ".theme-switch-native select") return select;
            return navigation;
        },
        addEventListener(type, callback) { on(listeners, type, callback); },
    };
    let language = "en";
    const window = {
        scrollY: 0,
        addEventListener(type, callback) { on(windowListeners, type, callback); },
    };
    const context = vm.createContext({
        document, window,
        ResizeObserver: class {
            constructor(callback) { resizeBody = callback; }
            observe(target) { assert.equal(target, body); }
        },
        localStorage: {
            getItem(key) { if (blocked) throw Error("Storage denied"); return storage.get(key) ?? null; },
            setItem(key, value) { if (blocked) throw Error("Storage denied"); storage.set(key, value); },
            removeItem(key) { if (blocked) throw Error("Storage denied"); storage.delete(key); },
        },
        i18n: {translate: (key, values = {}) => ({light: language === "fr" ? "Clair" : "Light", auto: "Auto", dark: language === "fr" ? "Sombre" : "Dark", selectedTheme: language === "fr" ? "Thème : " + values.theme : "Theme: " + values.theme})[key]},
        requestAnimationFrame(callback) { return frames.push(callback); },
    });
    const source = fs.readFileSync(path.resolve(__dirname, "..", "theme.js"), "utf8");
    vm.runInContext(source, context);
    const ready = () => emit(listeners, "DOMContentLoaded");
    const choose = theme => { group.open = true; summary.focused = false; buttons.find(b => b.dataset.themeValue === theme).click(); };
    const expect = (theme, translated) => {
        assert.equal(root.dataset.theme, theme === "auto" ? undefined : theme);
        assert.equal(group.dataset.selected, theme);
        assert.equal(select.value, theme);
        assert.equal(label.textContent, translated);
        assert.equal(summary["aria-label"], (language === "fr" ? "Thème : " : "Theme: ") + translated);
        assert.deepEqual(buttons.map(b => b.attributes.get("aria-pressed")), ["light", "auto", "dark"].map(b => String(b === theme)));
    };
    return {root, storage, summary, group, ready, choose, expect, navigationState, select,
        chooseNative: theme => { select.value = theme; select.change(); },
        frame: () => { for (const callback of frames.splice(0)) callback(); },
        setScroll: y => { window.scrollY = y; emit(windowListeners, "scroll"); },
        resizeViewport: height => { root.clientHeight = height; emit(windowListeners, "resize"); },
        resizeBody: height => { root.scrollHeight = height; resizeBody(); },
        pageshow: y => { window.scrollY = y; emit(windowListeners, "pageshow"); },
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
    assert.deepEqual(ui.select.options.map(option => option.textContent), ["Clair", "Auto", "Sombre"]);
});

test("the native picker shares the theme preference without moving focus to the desktop trigger", () => {
    const ui = loadTheme();
    ui.ready();
    ui.chooseNative("dark"); ui.expect("dark", "Dark");
    assert.equal(ui.storage.get(key), "dark");
    assert.equal(ui.summary.focused, undefined);
    ui.chooseNative("auto"); ui.expect("auto", "Auto");
    assert.equal(ui.storage.has(key), false);
});

test("elastic scroll cannot activate the navbar when the document fits or barely overflows", () => {
    const ui = loadTheme();
    ui.ready();
    assert.deepEqual([...ui.navigationState], ["data-unscrollable"]);
    for (const y of [82, -82]) {
        ui.setScroll(y);
        ui.frame();
        assert.deepEqual([...ui.navigationState], ["data-unscrollable"]);
    }

    ui.resizeBody(864);
    ui.frame();
    assert.equal(ui.navigationState.size, 0);

    ui.setScroll(82);
    ui.frame();
    assert.equal(ui.navigationState.size, 0);
});

test("the navbar follows real scroll and refreshes its range on resize and pageshow", () => {
    const ui = loadTheme();
    ui.ready();
    ui.resizeViewport(620);
    ui.setScroll(23);
    ui.frame();
    assert.equal(ui.navigationState.size, 0);
    ui.setScroll(24);
    ui.frame();
    assert.deepEqual([...ui.navigationState], ["data-scrolled"]);

    ui.pageshow(-82);
    ui.frame();
    assert.equal(ui.navigationState.size, 0);
    ui.pageshow(120);
    ui.frame();
    assert.deepEqual([...ui.navigationState], ["data-scrolled"]);

    ui.resizeViewport(844);
    ui.frame();
    assert.deepEqual([...ui.navigationState], ["data-unscrollable"]);
});
