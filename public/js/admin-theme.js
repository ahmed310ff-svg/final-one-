/* MAISON NOIR theme controller — robust, independent of admin data scripts */
(() => {
  'use strict';
  const KEY = 'maison-admin-theme';
  const root = document.documentElement;

  const readTheme = () => {
    try {
      const value = localStorage.getItem(KEY);
      return value === 'dark' || value === 'light' ? value : 'light';
    } catch (_) {
      return 'light';
    }
  };

  const applyTheme = (theme) => {
    const dark = theme === 'dark';
    const value = dark ? 'dark' : 'light';
    root.dataset.theme = value;
    root.style.colorScheme = value;
    const button = document.getElementById('themeToggle');
    if (button) {
      const icon = button.querySelector('.theme-toggle-icon');
      const label = button.querySelector('.theme-toggle-label');
      if (icon) icon.textContent = dark ? '☀' : '☾';
      if (label) label.textContent = dark ? 'الوضع الفاتح' : 'الوضع الداكن';
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
      button.setAttribute('aria-label', dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن');
      button.title = dark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن';
    }
  };

  // Apply saved preference as soon as this deferred script runs.
  applyTheme(readTheme());

  // Capture the click before any other dashboard handlers can interfere.
  document.addEventListener('click', (event) => {
    const button = event.target && event.target.closest
      ? event.target.closest('#themeToggle')
      : null;
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(KEY, next); } catch (_) {}
  }, true);

  // Keep the button state correct if the dashboard header is re-rendered.
  const observer = new MutationObserver(() => {
    const button = document.getElementById('themeToggle');
    if (button && button.dataset.themeReady !== '1') {
      button.dataset.themeReady = '1';
      applyTheme(root.dataset.theme || readTheme());
    }
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
