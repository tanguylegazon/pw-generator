# Password Generator

**Strong passwords, generated locally.**

A free, open-source password generator for the web. No account is required, and the application does not persist
generated passwords or send them to a server.

**[Generate a password](https://tanguy-bonandrini.fr/password)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/preview-dark.webp">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/preview-light.webp">
  <img alt="Password Generator with a generated example, length and character controls, and a copy button" src="docs/assets/preview-light.webp">
</picture>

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

[Mozilla Public License 2.0](LICENSE). See [third-party licenses](THIRD-PARTY-LICENSES.md).
