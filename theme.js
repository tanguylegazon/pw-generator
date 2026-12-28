/*!
 * This material includes code from Custom CSS by tanguylegazon, licensed under the MIT License.
 * A copy of the license is available at https://github.com/tanguylegazon/custom-css/blob/main/LICENSE.
 */

(() => {
    const root = document.documentElement;
    const storageKey = 'password-theme';

    function readTheme() {
        try {
            return localStorage.getItem(storageKey);
        } catch (_) {
            return null;
        }
    }

    function applyTheme(theme) {
        if (theme === 'light' || theme === 'dark') root.dataset.theme = theme;
        else delete root.dataset.theme;
    }

    applyTheme(readTheme());

    document.addEventListener('DOMContentLoaded', () => {
        const navigation = document.querySelector('.password-header');
        let frame = null;
        function updateNavigation() {
            // The glass also follows positive elastic overscroll.
            navigation.toggleAttribute('data-scrolled', !navigation.hasAttribute('data-oversized') && window.scrollY >= 24);
        }

        function scheduleNavigationUpdate() {
            if (frame !== null) return;
            frame = requestAnimationFrame(() => {
                frame = null;
                updateNavigation();
            });
        }

        function layoutNavigation() {
            const height = navigation.getBoundingClientRect().height;
            const lineHeight = parseFloat(getComputedStyle(document.body).lineHeight);
            const oversized = height + lineHeight > document.scrollingElement.clientHeight;
            navigation.toggleAttribute('data-oversized', oversized);
            navigation.toggleAttribute('data-pinned', !oversized);
            root.style.setProperty('--scroll-offset', oversized ? '0px' : `${height}px`);
            updateNavigation();
        }

        window.addEventListener('scroll', scheduleNavigationUpdate, {passive: true});
        window.addEventListener('resize', layoutNavigation);
        window.addEventListener('pageshow', layoutNavigation);
        new ResizeObserver(layoutNavigation).observe(navigation, {box: 'border-box'});
        layoutNavigation();
        requestAnimationFrame(() => navigation.classList.add('is-ready'));

        const group = document.querySelector('.theme-switch');
        const buttons = group.querySelectorAll('.theme-switch-button');
        const select = document.querySelector('.theme-switch-native select');

        function syncTheme(theme) {
            applyTheme(theme);
            const selected = root.dataset.theme || 'auto';
            group.dataset.selected = selected;
            const label = i18n.translate(selected);
            group.querySelector('.theme-current-label').textContent = label;
            group.querySelector('summary').setAttribute('aria-label', i18n.translate('selectedTheme', {theme: label}));
            buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeValue === selected)));
            for (const option of select.options) {
                const text = i18n.translate(option.value);
                if (option.textContent !== text) option.textContent = text;
            }
            if (select.value !== selected) select.value = selected;
        }

        function chooseTheme(theme) {
            syncTheme(theme);
            try {
                if (theme === 'auto') localStorage.removeItem(storageKey);
                else localStorage.setItem(storageKey, theme);
            } catch {}
        }

        select.addEventListener('change', () => chooseTheme(select.value));
        buttons.forEach(button => button.addEventListener('click', () => {
            chooseTheme(button.dataset.themeValue);
            group.open = false;
            group.querySelector('summary').focus({preventScroll: true});
        }));

        document.addEventListener('click', event => {
            if (!group.contains(event.target)) group.open = false;
        });
        group.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                group.open = false;
                group.querySelector('summary').focus({preventScroll: true});
            }
        });
        window.addEventListener('storage', event => {
            if (event.key === storageKey || event.key === null) syncTheme(readTheme());
        });
        document.addEventListener('languagechange', () => syncTheme(root.dataset.theme || 'auto'));
        syncTheme(readTheme());
    });
})();
