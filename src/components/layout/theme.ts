export const THEME_KEY = 'tensor-typing-theme';
export const DARK_QUERY = '(prefers-color-scheme: dark)';

// Run before first paint, including on a hard refresh of a statically generated page.
export const themeScript = `(function(){
  var theme;
  try { theme = localStorage.getItem('${THEME_KEY}'); } catch {}
  var dark = theme === 'dark' || (theme !== 'light' && matchMedia('${DARK_QUERY}').matches);
  document.documentElement.classList.toggle('dark', dark);
})();`;
