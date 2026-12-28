const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const root = join(__dirname, '..');
const read = (path) => readFileSync(join(root, path));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const lock = JSON.parse(read('.github/vendor-lock.json'));

test('Vendored Custom CSS and its license match the immutable release lock', () => {
    assert.deepEqual(Object.keys(lock).sort(), ['asset', 'files', 'releaseId', 'releaseTag', 'repository', 'sourceCommit']);
    assert.equal(lock.repository, 'tanguylegazon/custom-css');
    assert.match(lock.sourceCommit, /^[a-f0-9]{40}$/);
    assert.match(lock.releaseTag, /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/);
    assert.ok(Number.isSafeInteger(lock.releaseId) && lock.releaseId > 0);
    assert.deepEqual(Object.keys(lock.asset).sort(), ['id', 'name', 'sha256']);
    assert.ok(Number.isSafeInteger(lock.asset.id) && lock.asset.id > 0);
    assert.equal(lock.asset.name, 'custom-css.tar.gz');
    assert.match(lock.asset.sha256, /^[a-f0-9]{64}$/);
    assert.deepEqual(Object.keys(lock.files).sort(), ['LICENSE', 'custom.min.css']);
    assert.equal(sha256(read('assets/vendor/custom.min.css')), lock.files['custom.min.css']);
    const notices = read('THIRD-PARTY-LICENSES.md').toString('utf8');
    const license = notices.match(/## Custom CSS\n[\s\S]*?\x60\x60\x60text\n([\s\S]*?)\x60\x60\x60/);
    assert.ok(license, 'Custom CSS license notice is present');
    assert.equal(sha256(license[1]), lock.files.LICENSE);
});

test('Custom CSS is loaded locally and has no external resource imports', () => {
    const html = read('index.html').toString('utf8');
    assert.match(html, /<link rel="stylesheet" href="assets\/vendor\/custom\.min\.css">/);
    assert.doesNotMatch(html, /<link\b[^>]*rel="stylesheet"[^>]*href="(?:[a-z][a-z0-9+.-]*:|\/\/)/i);
    const css = read('assets/vendor/custom.min.css').toString('utf8');
    assert.doesNotMatch(css, /@import\b/i);
    for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)/gi)) {
        assert.match(match[1], /^data:/i);
    }
});

test('Legal notice remains linked without JavaScript', () => {
    const html = read('index.html').toString('utf8');
    assert.match(html, /<footer class="site-footer">[\s\S]*?<a href=\"https:\/\/tanguy-bonandrini\.fr\/legal\/\" data-i18n=\"legalNotice\">Legal notice and privacy<\/a>[\s\S]*?<\/footer>/);
});

test('Site brand links to the portfolio homepage without JavaScript', () => {
    const html = read('index.html').toString('utf8');
    assert.match(html, /<header class="password-header navbar floating navbar-bleed">\s*<a href="https:\/\/tanguy-bonandrini\.fr\/">Tanguy Bonandrini<\/a>/);
});

test('Privacy assurance is text only, below generator controls and absent from footer navigation', () => {
    const html = read('index.html').toString('utf8');
    assert.match(html, /<main\b[\s\S]*?class="password-settings"[\s\S]*?<p class="privacy-note" data-i18n="privacy">[^<]+<\/p>\s*<\/main>/);
    assert.doesNotMatch(html, /<footer\b[^>]*>[\s\S]*?class="privacy-note"[\s\S]*?<\/footer>/);
    assert.equal((html.match(/data-i18n="privacy"/g) || []).length, 1);
    const css = read('style.css').toString('utf8');
    const note = css.match(/\.privacy-note\s*\{([^}]+)\}/)[1];
    assert.match(note, /color:\s*var\(--color-text-subtle\)/);
    assert.match(note, /margin:\s*\.5rem 0 0/);
});

test('Footer navigation orders GitHub, legal notice and language', () => {
    const html = read('index.html').toString('utf8');
    assert.match(html, /<footer class="site-footer">\s*<a class="github-link"[\s\S]*?<\/a>\s*<div class="footer-actions">\s*<a href="https:\/\/tanguy-bonandrini\.fr\/legal\/"[\s\S]*?<\/a>\s*<div class="language-control">[\s\S]*?<select id="language" class="ghost small"[\s\S]*?<\/select>[\s\S]*?<\/footer>/);
});
