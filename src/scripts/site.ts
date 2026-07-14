const root = document.documentElement;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function setTheme(next: string) {
  root.dataset.theme = next;
  try {
    localStorage.setItem('holf-theme', next);
  } catch {
    // Local storage may be unavailable. The theme still changes for this visit.
  }
  document.querySelectorAll<HTMLElement>('[data-theme-label]').forEach((node) => {
    node.dataset.themeLabel = next;
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((button) => {
  button.addEventListener('click', () => {
    setTheme(root.dataset.theme === 'light' ? 'dark' : 'light');
  });
});

document.querySelectorAll<HTMLAnchorElement>('[data-language-link]').forEach((link) => {
  link.addEventListener('click', () => {
    try {
      localStorage.setItem('holf-language', link.hreflang || 'en');
    } catch {
      // Navigation still works without storage.
    }
  });
});

const sections = [...document.querySelectorAll<HTMLElement>('[data-route-section]')];
const routeLinks = [...document.querySelectorAll<HTMLAnchorElement>('[data-route-link]')];

if (sections.length && routeLinks.length) {
  const activate = (id: string) => {
    routeLinks.forEach((link) => {
      const active = link.dataset.routeLink === id;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target instanceof HTMLElement) activate(visible.target.id);
    },
    { rootMargin: '-22% 0px -58% 0px', threshold: [0.05, 0.2, 0.5] }
  );
  sections.forEach((section) => observer.observe(section));
}

const progress = document.querySelector<HTMLElement>('[data-route-progress]');
const updateProgress = () => {
  if (!progress) return;
  const max = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
  const value = Math.min(Math.max(window.scrollY / max, 0), 1);
  progress.style.transform = `scaleY(${value})`;
};
updateProgress();
window.addEventListener('scroll', updateProgress, { passive: true });

const revealItems = [...document.querySelectorAll<HTMLElement>('[data-reveal]')];
if (reduceMotion) {
  revealItems.forEach((item) => item.classList.add('is-visible'));
} else {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.12, rootMargin: '0px 0px -8% 0px' }
  );
  revealItems.forEach((item) => revealObserver.observe(item));
}

const heroMedia = document.querySelector<HTMLElement>('[data-hero-media]');
if (heroMedia && !reduceMotion && window.matchMedia('(pointer: fine)').matches) {
  heroMedia.addEventListener('pointermove', (event) => {
    const rect = heroMedia.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    heroMedia.style.setProperty('--tilt-x', `${x * 1.3}deg`);
    heroMedia.style.setProperty('--tilt-y', `${y * -1.3}deg`);
  });
  heroMedia.addEventListener('pointerleave', () => {
    heroMedia.style.setProperty('--tilt-x', '0deg');
    heroMedia.style.setProperty('--tilt-y', '0deg');
  });
}

document.querySelectorAll<HTMLElement>('[data-year]').forEach((node) => {
  node.textContent = String(new Date().getFullYear());
});

const newsletter = document.querySelector<HTMLFormElement>('[data-newsletter-form]');
if (newsletter && !newsletter.action) {
  newsletter.addEventListener('submit', (event) => event.preventDefault());
}
