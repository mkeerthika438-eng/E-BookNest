import { useState, useRef, useEffect } from 'react';
import { Palette, Check } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function ThemeSelector({ compact = false }) {
  const { theme, setTheme, themes } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!compact) {
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {themes.map((t) => {
          const active = theme === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTheme(t.id)}
              className="btn btn-sm"
              style={{
                background: active ? 'var(--primary-light)' : 'var(--surface-soft)',
                color: 'var(--text)',
                border: active ? '1.5px solid var(--primary)' : '1.5px solid var(--border)',
                padding: '8px 14px'
              }}
            >
              <span
                style={{
                  width: 14, height: 14, borderRadius: '50%',
                  background: `linear-gradient(135deg, ${t.bg} 45%, ${t.swatch} 55%)`,
                  border: '1px solid var(--border)'
                }}
              />
              {t.name}
              {active && <Check size={14} color="var(--primary)" />}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => setOpen((o) => !o)}
        title="Switch Theme"
        aria-label="Switch Theme"
      >
        <Palette size={17} />
      </button>
      {open && (
        <div
          className="card"
          style={{
            position: 'absolute',
            right: 0,
            top: 42,
            minWidth: 195,
            padding: 8,
            zIndex: 80,
            boxShadow: 'var(--shadow-lg)'
          }}
        >
          <div className="text-sm muted" style={{ padding: '4px 10px 6px', fontSize: '0.75rem', fontWeight: 700 }}>
            APPEARANCE THEME
          </div>
          {themes.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => { setTheme(t.id); setOpen(false); }}
              className="btn btn-ghost btn-sm btn-block"
              style={{
                justifyContent: 'space-between',
                background: theme === t.id ? 'var(--primary-light)' : 'transparent'
              }}
            >
              <span className="flex gap-8" style={{ alignItems: 'center' }}>
                <span
                  style={{
                    width: 13, height: 13, borderRadius: '50%',
                    background: `linear-gradient(135deg, ${t.bg} 45%, ${t.swatch} 55%)`,
                    border: '1px solid var(--border)'
                  }}
                />
                {t.name}
              </span>
              {theme === t.id && <Check size={13} color="var(--primary)" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
