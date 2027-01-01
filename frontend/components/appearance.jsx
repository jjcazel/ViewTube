import React, { createContext, useContext, useLayoutEffect, useState } from "react";

const Appearance = createContext(null);
const THEME_KEY = "viewtube-theme";

function storedTheme() {
  try {
    return localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark";
  } catch (_) {
    return "dark";
  }
}

export function AppearanceProvider({ children }) {
  const [theme, setTheme] = useState(storedTheme);
  const [sidebarExpanded, setSidebarExpanded] = useState(false);

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch (_) {
      // Private browsing/storage restrictions should not prevent theme changes.
    }
  }, [theme]);

  return <Appearance.Provider value={{
    theme, toggleTheme: () => setTheme(current => current === "dark" ? "light" : "dark"),
    sidebarExpanded, toggleSidebar: () => setSidebarExpanded(current => !current)
  }}>{children}</Appearance.Provider>;
}

export const useAppearance = () => useContext(Appearance);
export default Appearance;

export function ThemeToggle() {
  const { theme, toggleTheme } = useAppearance();
  const label = theme === "dark" ? "Switch to light theme" : "Switch to dark theme";
  return <button className="icon-button theme-toggle" type="button" title={label} aria-label={label} onClick={toggleTheme}>
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {theme === "dark" ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></> : <path d="M20.7 15.1A9.1 9.1 0 0 1 9 3.3a9.1 9.1 0 1 0 11.7 11.8z"/>}
    </svg>
  </button>;
}
