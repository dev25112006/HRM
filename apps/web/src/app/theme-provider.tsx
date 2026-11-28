"use client";

import { createContext, useContext, useState, useEffect } from "react";

export type ThemeMode = "light" | "dark" | "system";

const ThemeContext = createContext<{
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}>({ mode: "system", setMode: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>("system");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedMode = localStorage.getItem("hrm-theme");
    if (savedMode === "light" || savedMode === "dark" || savedMode === "system") setMode(savedMode);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem("hrm-theme", mode);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const effectiveMode = mode === "system" ? (media.matches ? "dark" : "light") : mode;
      document.documentElement.classList.remove("light", "dark", "system");
      document.documentElement.classList.add(effectiveMode);
    };
    apply();
    if (mode !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [mode, ready]);

  const setModeHandler = (newMode: ThemeMode) => {
    setMode(newMode);
  };

  return (
    <ThemeContext.Provider value={{ mode, setMode: setModeHandler }}>
      {children}
    </ThemeContext.Provider>
  );
}
