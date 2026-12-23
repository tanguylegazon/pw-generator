# Password Generator

**Strong passwords, generated locally.**

A free, open-source password generator for the web. No account is required, and the application does not persist
generated passwords or send them to a server.

<a href="https://tanguy-bonandrini.fr/password">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://tanguylegazon.github.io/assets/pw-generator/readme/preview-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="https://tanguylegazon.github.io/assets/pw-generator/readme/preview-light.png">
  <img alt="Open Password Generator — preview on desktop and mobile" src="https://tanguylegazon.github.io/assets/pw-generator/readme/preview-light.png">
</picture>
</a>

## Features

- Cryptographically secure password generation.
- Configurable length, character sets and exclusions.
- Entropy-based strength estimates and one-click copying.
- Responsive layout in light and dark themes, available in English and French.

## Development

No build step is required. Serve the static site over HTTP rather than opening `index.html` directly:

```sh
git clone https://github.com/tanguylegazon/pw-generator.git
cd pw-generator
python3 -m http.server --bind 127.0.0.1 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000) in your browser.

Run the test suite with Node.js:

```sh
node --test tests/*.test.cjs
```

The suite includes interaction and statistical regression tests.

## License

This project is licensed under the Mozilla Public License 2.0 (MPL-2.0). See [LICENSE](LICENSE) for details.

Third-party materials are subject to their respective licenses. See [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md) for details.
