/*!
 * This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {generatePassword, maxPasswordLength} from './password.js';

const minPasswordLength = 1;

const entropyForFullBar = 128;

const password = document.getElementById('pw-field');
const passwordAnimation = document.getElementById('pw-animation');
const passwordLengthInput = document.getElementById('pw-length');
const refreshButton = document.getElementById('pw-refresh');
const copyButton = document.getElementById('pw-copy');
const avoidSymbolsCheckbox = document.getElementById('avoid-symbols');
const avoidAmbiguousCheckbox = document.getElementById('avoid-ambiguous');
const excludedCharacters = document.getElementById('excluded-characters');
const exclusionsError = document.getElementById('exclusions-error');
const copyError = document.getElementById('copy-error');

excludedCharacters.value = '';


/*****************
 * Local storage *
 *****************/
function readPreference(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writePreference(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {}
}

const allowedSymbols = readPreference('allowSymbols');
const excludedSymbols = readPreference('excludeSymbols');
const allowedAmbiguous = readPreference('allowAmbiguous');
for (const [checkbox, key, fallback] of [
    [avoidSymbolsCheckbox, 'avoidSymbols', allowedSymbols !== null ? allowedSymbols === 'false'
        : excludedSymbols !== null ? excludedSymbols === 'true' : readPreference('includeSymbols') === 'false'],
    [avoidAmbiguousCheckbox, 'avoidAmbiguous', allowedAmbiguous !== null ? allowedAmbiguous === 'false'
        : readPreference('easyCharacters') === 'true'],
]) {
    const saved = readPreference(key);
    checkbox.checked = saved === null ? fallback : saved === 'true';
    writePreference(key, checkbox.checked);
}
try {
    localStorage.removeItem('rememberExclusions');
    localStorage.removeItem('excludedCharacters');
} catch {}


/***********
 * Charset *
 ***********/
let charset = "";
let requiredCharsets = [];
let passwordTimeoutId = null;
let animationFrameId = null;
let pageActive = true;

const digitCharset = "0123456789";
const lowerCaseCharset = "abcdefghijklmnopqrstuvwxyz";
const upperCaseCharset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const symbolCharset = "!\"#$%&'()*+,-./:;<=>?@[\\]^_`{|}~";
const ambiguousCharset = "0Oo1Iil|!2Zz5Ss8B\"'`.,\\:;<>^~";

/**
 * @description Returns the character set allowed by the selected options, before custom exclusions.
 *
 * @returns {string} The complete character set.
 */
function getAvailableCharset() {
    const available =
        !avoidSymbolsCheckbox.checked ?
            digitCharset + lowerCaseCharset + upperCaseCharset + symbolCharset :
            digitCharset + lowerCaseCharset + upperCaseCharset;

    return Array.from(available).filter(char => !avoidAmbiguousCheckbox.checked || !ambiguousCharset.includes(char)).join('');
}

function updateCharset() {
    charset = getAvailableCharset();
    const excluded = new Set(excludedCharacters.value);
    charset = Array.from(charset).filter(char => !excluded.has(char)).join('');
    requiredCharsets = [digitCharset, lowerCaseCharset, upperCaseCharset, symbolCharset]
        .filter(set => Array.from(set).some(char => charset.includes(char)));
}

function hasAnyCharacterFromSet(text, set) {
    for (let i = 0; i < text.length; ++i) {
        if (set.includes(text[i])) return true;
    }
    return false;
}

function matchesUiConstraints(passwordText) {
    return requiredCharsets.filter(set => hasAnyCharacterFromSet(passwordText, set)).length
        === Math.min(passwordText.length, requiredCharsets.length);
}

function generatePasswordForUi(length) {
    let candidate = generatePassword(length, charset);

    while (!matchesUiConstraints(candidate)) {
        candidate = generatePassword(length, charset);
    }

    return candidate;
}


/************
 * Password *
 ************/
function updatePassword() {
    if (!pageActive) return;
    const length = Number(passwordLengthInput.value);
    if (Number.isSafeInteger(length) && length >= minPasswordLength && length <= maxPasswordLength) {
        clearTimeout(passwordTimeoutId);
        passwordTimeoutId = null;
        copyError.hidden = true;
        const empty = charset.length === 0;
        exclusionsError.hidden = !empty;
        excludedCharacters.setAttribute('aria-invalid', String(empty));
        copyButton.disabled = empty;
        refreshButton.disabled = empty;
        if (empty) {
            password.value = '';
            clearScramble();
            updateEntropyBar(0);
            return;
        }
        password.value = generatePasswordForUi(length);
        textScrambleEffect(password.value);
        updateEntropy();
    }
}

function clearScramble() {
    if (animationFrameId !== null) cancelAnimationFrame(animationFrameId);
    animationFrameId = null;
    passwordAnimation.value = '';
    passwordAnimation.hidden = true;
    password.classList.remove('scrambling');
}

/**
 * @description This function creates a scramble effect on the text. It gradually reveals the actual text by randomly
 * replacing characters in the text with characters from the character set.
 * @param {string} text - The text to be scrambled.
 */
function textScrambleEffect(text) {
    const baseDuration = 200;
    const durationVariance = 0.4;
    const textArray = new Array(text.length).fill('');

    const durations = [];
    for (let i = 0; i < text.length; ++i) {
        durations[i] =
            baseDuration * ((1 - durationVariance) + 2 * durationVariance * Math.random());
    }

    clearScramble();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const startTime = performance.now();
    password.classList.add('scrambling');
    passwordAnimation.hidden = false;

    function updateFrame(currentTime) {
        let allDone = true;
        for (let i = 0; i < text.length; ++i) {
            if (currentTime - startTime < durations[i]) {
                const num = Math.floor(Math.random() * charset.length);
                textArray[i] = charset.charAt(num);
                allDone = false;
            } else {
                textArray[i] = text.charAt(i);
            }
        }

        if (allDone) {
            clearScramble();
        } else {
            passwordAnimation.value = textArray.join('');
            animationFrameId = requestAnimationFrame(updateFrame);
        }
    }

    updateFrame(startTime);
}

updateCharset();
updatePassword();


/***********
 * Entropy *
 ***********/
// The UI categories are disjoint. Rejection sampling leaves all valid strings equally likely.
function calculateUiEntropy(length, sizes) {
    if (!length || !sizes.length) return 0;

    // Below the category count, every position must use a different category.
    function countDistinct(remaining, available) {
        if (remaining === 0) return 1n;
        return available.reduce((total, size, index) =>
            total + BigInt(size) * countDistinct(remaining - 1, available.filter((_, i) => i !== index)), 0n);
    }

    // Inclusion-exclusion over at most four categories. Subtract strings missing each category.
    function countAllRequired(alphabetSize, index) {
        if (index === sizes.length) return BigInt(alphabetSize) ** BigInt(length);
        return countAllRequired(alphabetSize, index + 1)
            - countAllRequired(alphabetSize - sizes[index], index + 1);
    }

    const count = length < sizes.length
        ? countDistinct(length, sizes)
        : countAllRequired(sizes.reduce((sum, size) => sum + size, 0), 0);
    // Keep the leading 53 bits so the conversion stays finite even at length 1024.
    const shift = Math.max(0, count.toString(2).length - 53);
    return shift + Math.log2(Number(count >> BigInt(shift)));
}

function updateEntropy() {
    const sizes = requiredCharsets.map(set => Array.from(set).filter(char => charset.includes(char)).length);
    updateEntropyBar(calculateUiEntropy(password.value.length, sizes));
}

/**
 * @description Updates the color and width of the entropy bar based on the entropy value. The bar width is maxed out
 * at 128 bits of entropy.
 * @param {number} entropy - The entropy value of the password.
 */
function updateEntropyBar(entropy) {
    const entropyBar = document.getElementById('entropy-bar');

    if (entropy < 48) {
        entropyBar.style.backgroundColor = 'var(--strength-danger)';
    } else if (entropy < 80) {
        entropyBar.style.backgroundColor = 'var(--strength-warning)';
    } else if (entropy < 112) {
        entropyBar.style.backgroundColor = 'var(--strength-good)';
    } else {
        entropyBar.style.backgroundColor = 'var(--strength-excellent)';
    }

    entropyBar.style.inlineSize = Math.min(entropy / entropyForFullBar * 100, 100) + '%';
    entropyBar.parentElement.setAttribute('aria-valuenow', Math.min(entropy, entropyForFullBar));
    entropyBar.parentElement.setAttribute('aria-valuetext', i18n.translate('entropy', {bits: Math.round(entropy)}));
}

document.addEventListener('languagechange', updateEntropy);


/*************************
 * Password length input *
 *************************/
passwordLengthInput.addEventListener('input', function () {
    this.value = this.value.replace(/\D/g, '');
    clearTimeout(passwordTimeoutId);
    if (Number(this.value) !== password.value.length) {
        passwordTimeoutId = setTimeout(updatePassword, 650);
    }
});

function normalizePasswordLength() {
    const length = Number(passwordLengthInput.value);
    passwordLengthInput.value = String(Math.max(minPasswordLength, Math.min(maxPasswordLength,
        Number.isNaN(length) ? minPasswordLength : Math.trunc(length))));
}

passwordLengthInput.addEventListener('blur', function () {
    clearTimeout(passwordTimeoutId);
    normalizePasswordLength();
    if (Number(this.value) !== password.value.length) updatePassword();
});

/*****************************
 * Password length increment *
 *****************************/
const decreaseButton = document.getElementById('pw-length-decrease');
const increaseButton = document.getElementById('pw-length-increase');

function increasePasswordLength() {
    if (passwordLengthInput.value < maxPasswordLength) {
        let value = Number(passwordLengthInput.value);
        passwordLengthInput.value = String(++value);
        updatePassword();
    }
}

function decreasePasswordLength() {
    if (passwordLengthInput.value > minPasswordLength) {
        let value = Number(passwordLengthInput.value);
        passwordLengthInput.value = String(--value);
        updatePassword();
    }
}

/**
 * @description This function listens for the arrow up and arrow down keys to increase or decrease the password length.
 * @param event - The keydown event.
 */
function increaseDecreaseArrowKeys(event) {
    if (event.key === 'ArrowUp') {
        event.preventDefault();
        increasePasswordLength();
    } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        decreasePasswordLength();
    }
}

/**
 * @description This function adds event listeners to the increase or decrease button with a delay and repetition when
 * the button is held down.
 * @param {HTMLElement} button - The button which is held down.
 * @param {Function} operation - The operation to be performed when the button is pressed.
 */
function addIncreaseDecreaseListeners(button, operation) {
    let timeoutId = null;
    let intervalId = null;

    function startAction(event) {
        if (event.button !== 0) return;
        endAction();
        button.setPointerCapture(event.pointerId);
        timeoutId = setTimeout(() => {
            intervalId = setInterval(operation, 20);
        }, 900);
    }

    function endAction() {
        clearInterval(intervalId);
        clearTimeout(timeoutId);
    }

    button.addEventListener('pointerdown', startAction);
    button.addEventListener('pointerup', endAction);
    button.addEventListener('pointercancel', endAction);
    button.addEventListener('lostpointercapture', endAction);
    window.addEventListener('blur', endAction);
    document.addEventListener('visibilitychange', endAction);
    window.addEventListener('pagehide', endAction);
}

increaseButton.addEventListener('click', increasePasswordLength);
decreaseButton.addEventListener('click', decreasePasswordLength);
addIncreaseDecreaseListeners(increaseButton, increasePasswordLength);
addIncreaseDecreaseListeners(decreaseButton, decreasePasswordLength);


/****************************
 * Copy to clipboard button *
 ****************************/
let clipboardTimeoutId = null;
let copyRequestId = 0;

function resetCopyFeedback() {
    clearTimeout(clipboardTimeoutId);
    clipboardTimeoutId = null;
    copyButton.querySelectorAll('.copied').forEach(element => element.style.opacity = '0');
    copyButton.querySelectorAll('.copy').forEach(element => element.style.opacity = '1');
}

copyButton.addEventListener('click', async () => {
    if (!pageActive || !password.value) return;
    const requestId = ++copyRequestId;
    resetCopyFeedback();
    copyError.hidden = true;
    password.focus();
    password.select();
    const value = password.value;
    if (!value) return;

    try {
        await navigator.clipboard.writeText(value);
        if (requestId !== copyRequestId) return;
        const copiedElements = copyButton.querySelectorAll('.copied');
        const copyElements = copyButton.querySelectorAll('.copy');

        copiedElements.forEach(element => element.style.opacity = '1');
        copyElements.forEach(element => element.style.opacity = '0');

        clipboardTimeoutId = setTimeout(resetCopyFeedback, 2500);
    } catch {
        if (requestId === copyRequestId) copyError.hidden = false;
    }
});


/******************
 * Page lifecycle *
 ******************/
window.addEventListener('pagehide', () => {
    pageActive = false;
    clearTimeout(passwordTimeoutId);
    passwordTimeoutId = null;
    clearScramble();
    password.value = '';
    ++copyRequestId;
    resetCopyFeedback();
    copyError.hidden = true;
    updateEntropyBar(0);
});

window.addEventListener('pageshow', event => {
    pageActive = true;
    if (!event.persisted) return;
    normalizePasswordLength();
    updateCharset();
    updatePassword();
});


/*****************
 * Other actions *
 *****************/
if ('maxTouchPoints' in navigator && navigator.maxTouchPoints > 0) {
    passwordLengthInput.addEventListener('click', function () {
        this.select();
    });

    password.addEventListener('click', function () {
        this.select();
    });
} else {
    passwordLengthInput.addEventListener('focus', function () {
        this.select();
    });

    password.addEventListener('focus', function () {
        this.select();
    });
}

passwordLengthInput.addEventListener('keydown', increaseDecreaseArrowKeys);

excludedCharacters.addEventListener('input', () => {
    const value = excludedCharacters.value;
    const unique = Array.from(new Set(value)).join('');
    if (value !== unique) {
        const start = Array.from(new Set(value.slice(0, excludedCharacters.selectionStart))).join('').length;
        const end = Array.from(new Set(value.slice(0, excludedCharacters.selectionEnd))).join('').length;
        excludedCharacters.value = unique;
        excludedCharacters.setSelectionRange(start, end);
    }
    const previousCharset = charset;
    updateCharset();
    if (charset !== previousCharset) updatePassword();
});

for (const [checkbox, key] of [[avoidSymbolsCheckbox, 'avoidSymbols'], [avoidAmbiguousCheckbox, 'avoidAmbiguous']]) {
    checkbox.addEventListener('change', () => {
        writePreference(key, checkbox.checked);
        updateCharset();
        updatePassword();
    });
}

const refreshButtonSVG = refreshButton.querySelector('svg');
refreshButton.addEventListener('click', () => {
    updatePassword();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    refreshButtonSVG.classList.add('rotate');
    refreshButtonSVG.getAnimations().forEach(animation => animation.currentTime = 0);
});
for (const event of ['animationend', 'animationcancel']) {
    refreshButtonSVG.addEventListener(event, () => refreshButtonSVG.classList.remove('rotate'));
}

export {getAvailableCharset};
