const assert = require("node:assert/strict");
const {test} = require("node:test");
const {loadUi} = require("./randomness.helpers.cjs");

// Exercise the real options, regeneration and meter with a deterministic valid candidate.
function meter() {
    const ui = loadUi((length, charset) => {
        const first = [/\d/, /[a-z]/, /[A-Z]/, /[^a-zA-Z0-9]/]
            .map(pattern => charset.match(pattern)?.[0] ?? "").join("");
        return first.slice(0, length).padEnd(length, charset[0]);
    });
    const bar = ui.getElement("entropy-bar");
    const attributes = {};
    bar.parentElement.setAttribute = (key, value) => attributes[key] = String(value);
    const {available} = ui.configure(true, false);
    return async (length, alphabet = available, symbols = true, easy = false) => {
        const excluded = [...available].filter(char => !alphabet.includes(char)).join("");
        ui.configure(symbols, easy, excluded);
        ui.getElement("pw-length").value = String(length);
        await ui.getElement("pw-refresh").emit("click");
        return {
            bits: Number(attributes["aria-valuenow"]),
            text: attributes["aria-valuetext"],
            color: bar.style.backgroundColor,
            width: bar.style.inlineSize,
        };
    };
}

test("UI entropy matches exhaustive enumeration of small filtered alphabets", async () => {
    const read = meter();
    for (const groups of [["a"], ["ab"], ["ab", "0"], ["a", "AB", "!"], ["ab", "A", "0", "!"]]) {
        const alphabet = groups.join("");
        for (let length = 1; length <= 6; length++) {
            let count = 0;
            function visit(word) {
                if (word.length < length) {
                    for (const char of alphabet) visit(word + char);
                    return;
                }
                const represented = groups.filter(group => [...word].some(char => group.includes(char)));
                if (represented.length === Math.min(length, groups.length)) count++;
            }
            visit("");
            assert.equal((await read(length, alphabet)).bits, Math.log2(count), alphabet + "/" + length);
        }
    }
    assert.equal((await read(4, "0aA3!", false, true)).bits, Math.log2(36)); // a, A, 3
    assert.equal((await read(4, "")).bits, 0);
});

test("Default entropy follows the UI policy, including short lengths and the meter cap", async () => {
    const read = meter();
    for (const [length, count] of [[1, 94], [2, 6360], [3, 270192], [4, 5191680], [5, 1220044800]]) {
        assert.equal((await read(length)).bits, Math.log2(count));
    }
    assert.ok(Math.abs((await read(16)).bits - 104.5925141352476) < 1e-12);
    const maximum = await read(1024);
    assert.equal(maximum.bits, 128);
    assert.equal(maximum.width, "100%");
    assert.equal(maximum.text, "6712 theoretical bits");
    assert.equal((await read(1024, "a")).bits, 0);
});

test("Meter colors and accessible values use constrained entropy before rounding", async () => {
    const read = meter();
    const alphabet = "abcdefghijklmnop";
    for (const [length, color] of [[11, "danger"], [12, "warning"], [20, "good"], [28, "excellent"]]) {
        const result = await read(length, alphabet);
        assert.equal(result.bits, length * 4);
        assert.equal(result.color, "var(--strength-" + color + ")");
    }
    const result = await read(16, "0!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~");
    assert.ok(Math.abs(result.bits - 79.34744118058343) < 1e-12);
    assert.equal(result.text, "79 theoretical bits");
    assert.equal(result.color, "var(--strength-warning)");
    assert.equal(result.width, result.bits / 128 * 100 + "%");
});
