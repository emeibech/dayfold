export const themeStorageKey = "dayfold-theme";

// Apply an explicit preference before the page paints, leaving CSS to handle
// system preference when no override has been saved.
export const themeInitScript = `
  try {
    const theme = localStorage.getItem(${JSON.stringify(themeStorageKey)});
    if (theme === "light" || theme === "dark") {
      document.documentElement.dataset.theme = theme;
    }
  } catch {}
`;