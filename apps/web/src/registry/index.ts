// Single source of truth for game metadata (Hub, Vite build, offline export, QA, cover scripts).
import data from './games.json';

export interface GameGenre {
  id: string;
  label: string;
}
export interface GameMeta {
  id: string;
  dir: string;
  title: string;
  emoji: string;
  file: string;
  href: string;
  genres: string[];
  tags: string[];
  desc: string;
  meta: string[];
  badge?: string;
  flagship?: string;
  download?: boolean;
  popularity: number;
  added?: string;
}

export const GENRES: GameGenre[] = data.genres;
export const GAMES: GameMeta[] = data.games as GameMeta[];
export const GAME_IDS: string[] = GAMES.map((g) => g.id);
export const GAME_BY_ID: Record<string, GameMeta> = Object.fromEntries(GAMES.map((g) => [g.id, g]));
export const genreLabel = (id: string) => GENRES.find((g) => g.id === id)?.label ?? id;
export const coverOf = (g: GameMeta) => `./covers/${g.id}.jpg`;
export const downloadOf = (g: GameMeta) => `./downloads/${g.file}`;
