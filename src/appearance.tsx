import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { IconCheck } from './components/Icons';

const themes = [
  { id: 'lagoon', name: 'Lagoon', description: 'Graphite & soft teal' },
  { id: 'amber', name: 'Amber', description: 'Deep plum & warm gold' },
  { id: 'wine', name: 'Burgundy', description: 'The original wine palette' },
] as const;

type Theme = typeof themes[number]['id'] | 'custom';

interface CustomPalette {
  bg: string;
  surface: string;
  accent: string;
}

const DEFAULT_CUSTOM: CustomPalette = { bg: '#111719', surface: '#192225', accent: '#70c0b2' };

const CUSTOM_PROP_NAMES = [
  '--bg',
  '--bg-deep',
  '--surface',
  '--surface-2',
  '--accent',
  '--accent-rgb',
  '--accent-strong',
  '--primary',
  '--primary-hover',
  '--on-primary',
] as const;

type Preferences = { theme: Theme; animations: boolean; custom: CustomPalette };
type Appearance = Preferences & {
  reducedMotion: boolean;
  setTheme: (theme: Theme) => void;
  setAnimations: (enabled: boolean) => void;
  setCustomColor: (key: keyof CustomPalette, value: string) => void;
};

const AppearanceContext = createContext<Appearance | null>(null);

function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (themes.some((theme) => theme.id === value) || value === 'custom');
}

function isHex(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
}

function readCustomPalette(value: unknown): CustomPalette {
  const source = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  return {
    bg: isHex(source.bg) ? source.bg : DEFAULT_CUSTOM.bg,
    surface: isHex(source.surface) ? source.surface : DEFAULT_CUSTOM.surface,
    accent: isHex(source.accent) ? source.accent : DEFAULT_CUSTOM.accent,
  };
}

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem('vpc-appearance') ?? 'null');
    return {
      theme: isTheme(saved?.theme) ? saved.theme : 'lagoon',
      animations: saved?.animations !== false,
      custom: readCustomPalette(saved?.custom),
    };
  } catch {
    return { theme: 'lagoon', animations: true, custom: DEFAULT_CUSTOM };
  }
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

function rgbToHex(channels: [number, number, number]): string {
  return `#${channels
    .map((channel) => Math.round(Math.min(255, Math.max(0, channel))).toString(16).padStart(2, '0'))
    .join('')}`;
}

function mixHex(hex: string, target: string, amount: number): string {
  const source = hexToRgb(hex);
  const to = hexToRgb(target);
  return rgbToHex([
    source[0] + (to[0] - source[0]) * amount,
    source[1] + (to[1] - source[1]) * amount,
    source[2] + (to[2] - source[2]) * amount,
  ]);
}

function luminance(hex: string): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function paletteVars(palette: CustomPalette): Record<string, string> {
  const [r, g, b] = hexToRgb(palette.accent);
  const accentStrong = mixHex(palette.accent, '#ffffff', 0.24);
  return {
    '--bg': palette.bg,
    '--bg-deep': mixHex(palette.bg, '#000000', 0.34),
    '--surface': palette.surface,
    '--surface-2': mixHex(palette.surface, '#ffffff', 0.07),
    '--accent': palette.accent,
    '--accent-rgb': `${r} ${g} ${b}`,
    '--accent-strong': accentStrong,
    '--primary': palette.accent,
    '--primary-hover': accentStrong,
    '--on-primary': luminance(palette.accent) > 0.55 ? '#102520' : '#f3e9e4',
  };
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(readPreferences);
  const [systemReducedMotion, setSystemReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const reducedMotion = !preferences.animations || systemReducedMotion;

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystemReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = preferences.theme;
    root.dataset.motion = reducedMotion ? 'reduced' : 'full';
    if (preferences.theme === 'custom') {
      for (const [name, value] of Object.entries(paletteVars(preferences.custom))) {
        root.style.setProperty(name, value);
      }
    } else {
      for (const name of CUSTOM_PROP_NAMES) root.style.removeProperty(name);
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content', getComputedStyle(root).getPropertyValue('--bg').trim(),
    );
  }, [preferences.theme, preferences.custom, reducedMotion]);

  useEffect(() => {
    try {
      localStorage.setItem('vpc-appearance', JSON.stringify(preferences));
    } catch {
      // Preferences still apply for this session when storage is blocked.
    }
  }, [preferences]);

  return (
    <AppearanceContext.Provider value={{
      ...preferences,
      reducedMotion,
      setTheme: (theme) => setPreferences((previous) => ({ ...previous, theme })),
      setAnimations: (animations) => setPreferences((previous) => ({ ...previous, animations })),
      setCustomColor: (key, value) => {
        if (!isHex(value)) return;
        setPreferences((previous) => ({
          ...previous,
          theme: 'custom',
          custom: { ...previous.custom, [key]: value },
        }));
      },
    }}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance() {
  const appearance = useContext(AppearanceContext);
  if (!appearance) throw new Error('AppearanceProvider is required.');
  return appearance;
}

export function AppearanceSettings() {
  const { theme, animations, reducedMotion, custom, setTheme, setAnimations, setCustomColor } =
    useAppearance();
  const customPreview = paletteVars(custom) as CSSProperties;

  return (
    <section className="card appearance-card" aria-labelledby="appearance-title">
      <div className="appearance-heading">
        <div>
          <p className="eyebrow">Make it yours</p>
          <h2 className="card-title" id="appearance-title">Appearance</h2>
        </div>
        <span className="appearance-note">Saved on this device</span>
      </div>
      <fieldset className="theme-picker">
        <legend className="appearance-label">Color palette</legend>
        <div className="theme-options">
          {themes.map((option) => (
            <label className={`theme-option${theme === option.id ? ' is-selected' : ''}`} key={option.id}>
              <input
                type="radio"
                name="color-theme"
                value={option.id}
                aria-label={option.name}
                checked={theme === option.id}
                onChange={() => setTheme(option.id)}
              />
              <span className="theme-preview" data-theme={option.id} aria-hidden="true">
                <span className="theme-preview-sidebar"><i /><i /><i /></span>
                <span className="theme-preview-content">
                  <span className="theme-preview-line" />
                  <span className="theme-preview-covers"><i /><i /><i /></span>
                  <span className="theme-preview-player"><i /></span>
                </span>
              </span>
              <span className="theme-option-title">
                {option.name}
                {theme === option.id && <IconCheck size={15} />}
              </span>
              <span className="theme-option-description">{option.description}</span>
            </label>
          ))}

          <label className={`theme-option theme-option-custom${theme === 'custom' ? ' is-selected' : ''}`}>
            <input
              type="radio"
              name="color-theme"
              value="custom"
              aria-label="Custom palette"
              checked={theme === 'custom'}
              onChange={() => setTheme('custom')}
            />
            <span className="theme-preview" style={customPreview} aria-hidden="true">
              <span className="theme-preview-sidebar"><i /><i /><i /></span>
              <span className="theme-preview-content">
                <span className="theme-preview-line" />
                <span className="theme-preview-covers"><i /><i /><i /></span>
                <span className="theme-preview-player"><i /></span>
              </span>
            </span>
            <span className="theme-option-title">
              Custom
              {theme === 'custom' && <IconCheck size={15} />}
            </span>
            <span className="theme-option-description">Pick your own colors</span>
            <span className="palette-inputs">
              {([
                ['bg', 'Background'],
                ['surface', 'Panels'],
                ['accent', 'Accent'],
              ] as const).map(([key, label]) => (
                <span className="palette-input" key={key}>
                  <input
                    type="color"
                    value={custom[key]}
                    aria-label={`${label} color`}
                    onChange={(event) => setCustomColor(key, event.target.value)}
                  />
                  <span>{label}</span>
                </span>
              ))}
            </span>
          </label>
        </div>
      </fieldset>
      <label className="motion-setting">
        <span>
          <span className="appearance-label">Interface animations</span>
          <span className="motion-description" id="motion-description">
            {animations && reducedMotion
              ? 'Reduced motion is enabled on your device.'
              : 'Gentle transitions and feedback. Respects your device’s motion setting.'}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          aria-label="Interface animations"
          aria-describedby="motion-description"
          checked={animations}
          onChange={(event) => setAnimations(event.target.checked)}
        />
        <span className="motion-switch" aria-hidden="true" />
      </label>
    </section>
  );
}
