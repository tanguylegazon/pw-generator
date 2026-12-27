const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');

const root = join(__dirname, '..');
const read = (path) => readFileSync(join(root, path));
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');
const lock = JSON.parse(read('.github/vendor-lock.json'));

test('Vendored Custom CSS and its license match the distribution lock', () => {
    assert.equal(lock.repository, 'tanguylegazon/custom-css');
    const gitSha = /^[a-f0-9]{40}$/;
    assert.match(lock.distributionCommit, gitSha);
    assert.match(lock.distributionTree, gitSha);
    if (lock.sourceCommit === null) {
        // The original distribution predates source-bound, incremental builds.
        assert.equal(lock.distributionCommit, '857b8c73cb336c73608c5ca3568d33076bab8f7f');
    } else {
        assert.match(lock.sourceCommit, gitSha);
    }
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
