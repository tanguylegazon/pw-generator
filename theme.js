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
            frame = null;
            const scroller = document.scrollingElement;
            const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
            // Safari can report scroll positions outside the document during rubber-banding.
            const scrollPosition = Math.min(maxScroll, Math.max(0, window.scrollY));
            navigation.toggleAttribute('data-unscrollable', maxScroll === 0);
            navigation.toggleAttribute('data-scrolled', scrollPosition >= 24);
        }

        function scheduleNavigationUpdate() {
            if (frame === null) frame = requestAnimationFrame(updateNavigation);
        }

        window.addEventListener('scroll', scheduleNavigationUpdate, {passive: true});
        window.addEventListener('resize', scheduleNavigationUpdate);
        window.addEventListener('pageshow', scheduleNavigationUpdate);
        new ResizeObserver(scheduleNavigationUpdate).observe(document.body);
        updateNavigation();
        requestAnimationFrame(() => navigation.classList.add('is-ready'));

        const group = document.querySelector('.theme-switch');
        const buttons = group.querySelectorAll('.theme-switch-button');

        function syncTheme(theme) {
            applyTheme(theme);
            const selected = root.dataset.theme || 'auto';
            group.dataset.selected = selected;
            const label = i18n.translate(selected);
            group.querySelector('.theme-current-label').textContent = label;
            group.querySelector('summary').setAttribute('aria-label', i18n.translate('selectedTheme', {theme: label}));
            buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeValue === selected)));
        }

        buttons.forEach(button => button.addEventListener('click', () => {
            const theme = button.dataset.themeValue;
            syncTheme(theme);
            group.open = false;
            group.querySelector('summary').focus({preventScroll: true});
            try {
                if (theme === 'auto') localStorage.removeItem(storageKey);
                else localStorage.setItem(storageKey, theme);
            } catch {}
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
