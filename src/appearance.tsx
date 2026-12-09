import { createContext, useContext, useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { IconCheck } from './components/Icons';

const themes = [
  { id: 'lagoon', name: 'Lagoon', description: 'Graphite & soft teal' },
  { id: 'amber', name: 'Amber', description: 'Deep plum & warm gold' },
  { id: 'wine', name: 'Burgundy', description: 'The original wine palette' },
] as const;

type Theme = typeof themes[number]['id'];
type Preferences = { theme: Theme; animations: boolean };
type Appearance = Preferences & {
  reducedMotion: boolean;
  setTheme: (theme: Theme) => void;
  setAnimations: (enabled: boolean) => void;
};

const AppearanceContext = createContext<Appearance | null>(null);

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem('vpc-appearance') ?? 'null');
    return {
      theme: themes.find((theme) => theme.id === saved?.theme)?.id ?? 'lagoon',
      animations: saved?.animations !== false,
    };
  } catch {
    return { theme: 'lagoon', animations: true };
  }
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
    document.querySelector('meta[name="theme-color"]')?.setAttribute(
      'content', getComputedStyle(root).getPropertyValue('--bg').trim(),
    );
  }, [preferences.theme, reducedMotion]);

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
  const { theme, animations, reducedMotion, setTheme, setAnimations } = useAppearance();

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
