import { createContext, useContext, useEffect, useState } from 'react';

export const THEMES = [
  { id: 'white-blue', name: 'White & Blue', swatch: '#2563EB', bg: '#FFFFFF' },
  { id: 'dark', name: 'Dark Mode', swatch: '#3B82F6', bg: '#0B1120' },
  { id: 'midnight', name: 'Midnight', swatch: '#60A5FA', bg: '#050816' },
  { id: 'lavender', name: 'Soft Lavender', swatch: '#7C3AED', bg: '#FAF8FF' },
  { id: 'forest', name: 'Forest Green', swatch: '#15803D', bg: '#F6FBF7' }
];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('ebooknest_theme');
    return THEMES.some((t) => t.id === saved) ? saved : 'white-blue';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('ebooknest_theme', theme);
  }, [theme]);

  return (
    <ThemeContext.Provider value={{ theme, setTheme, themes: THEMES }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);
