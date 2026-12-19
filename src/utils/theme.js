/**
 * Resolve the theme preference to a concrete theme.
 * @param {'light'|'dark'|'system'} theme
 * @param {boolean} prefersDark
 */
export function resolveTheme(theme, prefersDark = false) {
  if (theme === 'system') return prefersDark ? 'dark' : 'light';
  return theme === 'dark' ? 'dark' : 'light';
}

/**
 * Apply a theme to the document root and return the resolved theme.
 * @param {'light'|'dark'|'system'} theme
 */
export function applyTheme(theme) {
  if (typeof document === 'undefined') return 'light';
  const prefersDark =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false;
  const resolved = resolveTheme(theme, prefersDark);
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0b0f0d' : '#f7f9f8');
  return resolved;
}
