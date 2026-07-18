export type Lang = 'en' | 'no';

export type LocalizedText = Record<Lang, string>;

export const local = (value: LocalizedText, lang: Lang): string => value[lang] || value.en;

export const homeHrefFor = (lang: Lang): string => (lang === 'no' ? '/no/' : '/en/');

export function routesFor(lang: Lang) {
  return lang === 'no'
    ? {
        home: '/no/',
        projects: '/no/prosjekter/',
        community: '/no/fellesskap/',
        background: '/no/bakgrunn/',
        articles: '/no/artikler/',
        contact: '/no/kontakt/'
      }
    : {
        home: '/en/',
        projects: '/en/projects/',
        community: '/en/community/',
        background: '/en/background/',
        articles: '/en/articles/',
        contact: '/en/contact/'
      };
}
