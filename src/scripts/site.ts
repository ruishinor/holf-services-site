type Theme = 'light' | 'dark' | 'classic';

const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const themeColours: Record<Theme, string> = {
  light: '#eef2f4',
  dark: '#0f1820',
  classic: '#101010'
};

function isTheme(value: string | null | undefined): value is Theme {
  return value === 'light' || value === 'dark' || value === 'classic';
}

function readStoredTheme(): Theme | null {
  try {
    const stored = localStorage.getItem('holf-theme');
    return isTheme(stored) ? stored : null;
  } catch {
    return null;
  }
}

function defaultTheme(): Theme {
  return isTheme(root.dataset.defaultTheme) ? root.dataset.defaultTheme : 'dark';
}

function updateThemeControls(theme: Theme) {
  document.querySelectorAll<HTMLButtonElement>('[data-theme-select]').forEach((button) => {
    const active = button.dataset.themeSelect === theme;
    button.setAttribute('aria-pressed', String(active));
    button.classList.toggle('is-active', active);
  });
}

function applyTheme(theme: Theme, persist = false) {
  root.dataset.theme = theme;
  const themeColor = document.querySelector<HTMLMetaElement>('[data-theme-color]');
  if (themeColor) themeColor.content = themeColours[theme];
  updateThemeControls(theme);

  if (!persist) return;
  try {
    localStorage.setItem('holf-theme', theme);
  } catch {
    // The selected theme remains active for this page when storage is unavailable.
  }
}

function resolveTheme() {
  const resolved = readStoredTheme() ?? (isTheme(root.dataset.theme) ? root.dataset.theme : defaultTheme());
  applyTheme(resolved, false);
}

resolveTheme();

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('[data-theme-select]') : null;
  if (!target) return;
  const next = target.dataset.themeSelect;
  if (isTheme(next)) applyTheme(next, true);
});

window.addEventListener('storage', (event) => {
  if (event.key === 'holf-theme' && isTheme(event.newValue)) applyTheme(event.newValue, false);
});

const menuToggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const drawer = document.querySelector<HTMLElement>('[data-mobile-drawer]');
const backdrop = document.querySelector<HTMLButtonElement>('[data-menu-backdrop]');
const closeButton = document.querySelector<HTMLButtonElement>('[data-menu-close]');
let lastFocused: HTMLElement | null = null;

function drawerFocusable(): HTMLElement[] {
  if (!drawer || drawer.hidden) return [];
  return [...drawer.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), input:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
  )].filter((element) => !element.hasAttribute('hidden') && element.getAttribute('aria-hidden') !== 'true');
}

function closeMenu(restoreFocus = true) {
  if (!drawer || !menuToggle) return;
  drawer.classList.remove('is-open');
  drawer.hidden = true;
  if (backdrop) backdrop.hidden = true;
  menuToggle.setAttribute('aria-expanded', 'false');
  menuToggle.setAttribute('aria-label', menuToggle.dataset.labelOpen || 'Open menu');
  document.body.classList.remove('menu-open');
  if (restoreFocus) (lastFocused || menuToggle).focus();
}

function openMenu() {
  if (!drawer || !menuToggle) return;
  // WebKit does not consistently focus buttons on pointer activation. The
  // toggle is the only drawer trigger, so it is the deterministic return point.
  lastFocused = menuToggle;
  drawer.hidden = false;
  if (backdrop) backdrop.hidden = false;
  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-label', menuToggle.dataset.labelClose || 'Close menu');
  document.body.classList.add('menu-open');
  requestAnimationFrame(() => {
    drawer.classList.add('is-open');
    drawerFocusable()[0]?.focus();
  });
}

if (menuToggle && drawer) {
  menuToggle.addEventListener('click', () => {
    if (menuToggle.getAttribute('aria-expanded') === 'true') closeMenu();
    else openMenu();
  });

  closeButton?.addEventListener('click', () => closeMenu());
  backdrop?.addEventListener('click', () => closeMenu());
  drawer.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((link) => {
    link.addEventListener('click', () => closeMenu(false));
  });

  document.addEventListener('keydown', (event) => {
    if (menuToggle.getAttribute('aria-expanded') !== 'true') return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== 'Tab') return;
    const items = drawerFocusable();
    if (!items.length) return;
    const first = items[0]!;
    const last = items[items.length - 1]!;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 980 && menuToggle.getAttribute('aria-expanded') === 'true') closeMenu(false);
  });
}

// Native history remains the primary mechanism. The custom link uses it only
// when a same-origin referrer proves that a useful previous page exists.
document.querySelectorAll<HTMLAnchorElement>('[data-history-back]').forEach((link) => {
  link.addEventListener('click', (event) => {
    let sameOriginReferrer = false;
    try {
      sameOriginReferrer = Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin;
    } catch {
      sameOriginReferrer = false;
    }
    if (!sameOriginReferrer || window.history.length < 2) return;
    event.preventDefault();
    window.history.back();
  });
});

// Close native details-based language menus after choosing an option and when
// focus moves elsewhere. Language navigation itself works without JavaScript.
document.querySelectorAll<HTMLDetailsElement>('[data-language-menu]').forEach((menu) => {
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => menu.removeAttribute('open')));
});

document.addEventListener('click', (event) => {
  document.querySelectorAll<HTMLDetailsElement>('[data-language-menu][open]').forEach((menu) => {
    if (event.target instanceof Node && !menu.contains(event.target)) menu.removeAttribute('open');
  });
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelectorAll<HTMLDetailsElement>('[data-language-menu][open]').forEach((menu) => {
    event.preventDefault();
    menu.removeAttribute('open');
    menu.querySelector<HTMLElement>('summary')?.focus();
  });
});

window.addEventListener('pageshow', () => {
  resolveTheme();
  closeMenu(false);
});
