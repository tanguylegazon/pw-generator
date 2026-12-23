# Password Generator

A privacy-first password generator for the web, powered by the Web Crypto API. The application generates passwords
locally and does not persist or transmit them.

**[Open the generator](https://tanguy-bonandrini.fr/password)**

## Features

- Configurable password length and character sets.
- Entropy-based strength estimates and one-click copying.
- Light and dark themes, with English and French support.

The displayed password is cleared when leaving the page; returning through browser history generates a new one.

## Development

The application is a static site with no build step. To run it locally with Python 3:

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

The test suite covers UI behavior and statistical randomness. Statistical tests are regression checks, not proof of
cryptographic security.

## License

[Mozilla Public License 2.0](LICENSE). See [third-party licenses](THIRD-PARTY-LICENSES.md).
