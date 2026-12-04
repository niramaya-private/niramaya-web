/**
 * Light, dark, or follow the device, for the signed-in app. The choice is a per-browser
 * convenience kept in localStorage (wrapped: storage can throw in a private window), and the
 * result is one attribute on <html> that the token file reacts to. The landing page and the
 * login never get it, so they stay cream.
 */
export type ThemePreference = "system" | "light" | "dark";

const KEY = "sorted-theme";

export function readThemePreference(): ThemePreference {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "light" || value === "dark" ? value : "system";
  } catch {
    return "system";
  }
}

export function writeThemePreference(preference: ThemePreference): void {
  try {
    if (preference === "system") window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, preference);
  } catch {
    // Storage is unavailable: the choice lasts until the page closes, which is fine.
  }
}

function deviceIsDark(): boolean {
  return (
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
}

/** What the preference means right now. */
export function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "system") return deviceIsDark() ? "dark" : "light";
  return preference;
}

/** Puts the theme on <html>. Light is the absence of the attribute. */
export function applyTheme(preference: ThemePreference): void {
  const root = document.documentElement;
  if (resolveTheme(preference) === "dark") root.dataset.theme = "dark";
  else delete root.dataset.theme;
}

/** Leaving the app for a cream page (the landing page, the login). */
export function clearTheme(): void {
  delete document.documentElement.dataset.theme;
}

/**
 * Runs before first paint (inlined in the root layout) so a dark-mode person never sees a
 * cream flash while the session check loads. It must stay in step with `applyTheme`, and
 * skips the two cream pages.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{var p=location.pathname;if(p==="/"||p.indexOf("/login")===0)return;var v=localStorage.getItem("${KEY}");var d=v==="dark"||(v!=="light"&&window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.dataset.theme="dark"}catch(e){}})();`;
