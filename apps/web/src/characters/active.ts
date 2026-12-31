// The main character is choosing: save in localStorage, reuse in every game.
import type { AnimeCharSpec } from '../engine/animeChar';
import { HEROES, getHero, type Hero } from './roster';
import { clearMainChar } from './mainCast';

export const HERO_KEY = 'gv:hero';
export const HERO_EVENT = 'gv:hero';

export function getActiveHeroId(): string {
  try {
    const id = localStorage.getItem(HERO_KEY);
    if (id && getHero(id)) return id;
  } catch {
    /* private mode */
  }
  return HEROES[0].id;
}

export function getActiveHero(): Hero {
  return getHero(getActiveHeroId()) ?? HEROES[0];
}

export function setActiveHero(id: string): boolean {
  if (!getHero(id)) return false;
  clearMainChar();
  try {
    localStorage.setItem(HERO_KEY, id);
    window.dispatchEvent(new CustomEvent(HERO_EVENT, { detail: id }));
  } catch {
    /* ignore */
  }
  return true;
}

/** Use the currently selected character instead of an old preset; keep all other fields of the preset. */ 
export function heroOr(fallback?: AnimeCharSpec | null): AnimeCharSpec {
  const hero = getActiveHero();
  return {
    ...(fallback ?? {}),
    ...hero,
    colors: { ...(fallback?.colors ?? {}), ...hero.colors },
  };
}
