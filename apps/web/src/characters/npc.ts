// 1000 anime-style supporting characters, divided equally among 30 games. Birth according to the recommended formula
// Each device comes out the same set, no need to download photos.
import type { AnimeCharSpec, HairStyle, OutfitStyle, AccessoryStyle, WeaponType } from '../engine/animeChar';
import { HAIR_STYLES, OUTFIT_STYLES, ACCESSORY_STYLES } from '../engine/animeChar';

export type NpcRarity = 'SSR' | 'SR' | 'R';

export interface Npc extends AnimeCharSpec {
  id: string;
  name: string;
  title: string;
  role: string;
  element: string;
  game: string;
  rarity: NpcRarity;
  level: number;
  quote: string;
  hairStyle: HairStyle;
  outfitStyle: OutfitStyle;
  accessory: AccessoryStyle;
  weapon: WeaponType;
  colors: {
    skin: string; hair: string; hairHi: string; hairDark: string;
    eye: string; eye2: string; outfit: string; outfit2: string;
    accent: string; pants: string; boots: string; metal: string;
  };
  stats: { attack: number; speed: number; defense: number; magic: number };
}

export const NPC_GAMES = [
  'moba', 'pubg', 'gta6', 'survival', 'warzone', 'warrior-h5', 'roguelike', 'horror',
  'zombie', 'boom', 'drift', 'football', 'basketball', 'tetris', 'snake', 'minesweeper',
  'sudoku', 'chess', 'mahjong', 'pikachu', 'memory', 'flappy', 'brick', 'pong', 'space',
  'tank', 'td', 'idle', 'rhythm', 'dino',
] as const;

export const NPC_GAME_LABEL: Record<string, string> = {
  moba: 'Arena', pubg: 'PUBG', gta6: 'Neon City', survival: 'Survival Island', warzone: 'Warzone',
  'warrior-h5': 'H5 Warrior', roguelike: 'Roguelike', horror: 'Horror', zombie: 'Zombie', boom: 'Boom',
  drift: 'Drift', football: 'Soccer', basketball: 'Basketball', tetris: 'Tetris', snake: 'Snake',
  minesweeper: 'Minesweeper', sudoku: 'Sudoku', chess: 'Chess', mahjong: 'Mahjong', pikachu: 'Pikachu',
  memory: 'Memory', flappy: 'Flappy', brick: 'Brick', pong: 'Pong', space: 'Space shooter',
  tank: 'Tank', td: 'Tower defense', idle: 'Idle', rhythm: 'Rhythm', dino: 'Dino',
};

const SURNAMES = [
  'Sato', 'Suzuki', 'Tanaka', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida',
  'Yamada', 'Sasaki', 'Yamaguchi', 'Matsumoto', 'Inoue', 'Kimura', 'Hayashi', 'Shimizu', 'Mori', 'Abe',
  'Ikeda', 'Hashimoto', 'Ishikawa', 'Ogawa', 'Fujita',
];
const GIVEN = [
  'Haru', 'Sora', 'Yuki', 'Ren', 'Aoi', 'Riku', 'Hina', 'Kaito', 'Mei', 'Jun',
  'Sakura', 'Ken', 'Mio', 'Taro', 'Nao', 'Sho', 'Rin', 'Daiki', 'Yui', 'Kenta',
  'Emi', 'Toru', 'Akari', 'Kazu', 'Miki', 'Sota', 'Reina', 'Haruto', 'Ayumi', 'Naoki',
  'Chika', 'Ryota', 'Sana', 'Koji', 'Natsumi', 'Yuuto', 'Hikari', 'Mao', 'Tatsuya', 'Noa',
];

const ROLES = ['Swordsman', 'Mage', 'Assassin', 'Archer', 'Guardian', 'Marksman', 'Warrior', 'Summoner', 'Healer', 'Rogue'];
const ELEMENTS = ['Fire', 'Water', 'Wind', 'Lightning', 'Light', 'Dark', 'Ice', 'Wood', 'Earth', 'Star'];

const WEAPON_BY_ROLE: Record<string, WeaponType[]> = {
  'Swordsman': ['katana', 'katana', 'greatsword'],
  'Mage': ['staff'],
  'Assassin': ['dual_pistol', 'katana', 'fist'],
  'Archer': ['bow', 'bow', 'rifle'],
  'Guardian': ['shield', 'spear'],
  'Marksman': ['rifle', 'sniper', 'dual_pistol'],
  'Warrior': ['greatsword', 'spear', 'fist'],
  'Summoner': ['staff'],
  'Healer': ['staff'],
  'Rogue': ['dual_pistol', 'katana', 'fist'],
};

const OUTFIT_BY_ROLE: Record<string, OutfitStyle[]> = {
  'Swordsman': ['kimono', 'coat', 'jacket'],
  'Mage': ['robe', 'dress', 'coat'],
  'Assassin': ['suit', 'jacket', 'hoodie'],
  'Archer': ['hoodie', 'dress', 'pleated'],
  'Guardian': ['armor', 'jacket'],
  'Marksman': ['suit', 'jacket'],
  'Warrior': ['armor', 'jacket'],
  'Summoner': ['robe', 'dress'],
  'Healer': ['dress', 'robe', 'pleated'],
  'Rogue': ['coat', 'hoodie', 'pleated'],
};

const HAIRS: Array<{ hair: string; hi: string; dark: string }> = [
  { hair: '#2b2138', hi: '#66568a', dark: '#170f24' },
  { hair: '#f3d9a4', hi: '#fff3cf', dark: '#b99a5e' },
  { hair: '#ef7aa8', hi: '#ffb6cf', dark: '#a8436c' },
  { hair: '#6fc6ff', hi: '#b5e6ff', dark: '#2f6f9e' },
  { hair: '#a98bff', hi: '#d6c6ff', dark: '#5f3fa8' },
  { hair: '#63e0b6', hi: '#adf7da', dark: '#2b8a68' },
  { hair: '#ff9a5c', hi: '#ffc79e', dark: '#b25a26' },
  { hair: '#c9cfda', hi: '#f2f6ff', dark: '#7c8494' },
  { hair: '#8b3a3a', hi: '#c86a6a', dark: '#511d1d' },
  { hair: '#4a5ad0', hi: '#8b9aff', dark: '#26307a' },
];
const EYES = ['#8a4bff', '#2f9bff', '#ff5a8a', '#2fd6a0', '#ffb13d', '#ff4d5e', '#57e0ff', '#c06bff', '#7bff8a', '#ffd166'];
const SKINS = ['#f8d9bc', '#f2c9a0', '#e0ad83', '#c98a60', '#a86b45', '#fff0e0', '#d9a679', '#8c5a3c'];
const OUTFITS: Array<{ outfit: string; outfit2: string }> = [
  { outfit: '#4e6cf0', outfit2: '#26317a' },
  { outfit: '#e64b5e', outfit2: '#7a1c27' },
  { outfit: '#2fae7a', outfit2: '#145239' },
  { outfit: '#f0a53a', outfit2: '#7a4e13' },
  { outfit: '#8a5cf0', outfit2: '#412a7a' },
  { outfit: '#3aa6f0', outfit2: '#14527a' },
  { outfit: '#e85fb0', outfit2: '#7a2456' },
  { outfit: '#586074', outfit2: '#2a2f3d' },
  { outfit: '#f5f0e6', outfit2: '#a8a193' },
  { outfit: '#5fbfc9', outfit2: '#256a72' },
];
const ACCENTS = ['#ffd166', '#ff6a8a', '#6affd6', '#9ab8ff', '#ffb56a', '#c6a8ff', '#7dff9a', '#ff9ad6'];
const QUOTES = [
  'This way is faster.',
  'I just do my job.',
  'Don’t block the way.',
  'Nice weather today.',
  'I saw you from afar.',
  'Watch your back.',
  'Please keep your distance.',
  'I mean no harm.',
  'Hurry, we’re late.',
  'Don’t worry, I know this place.',
  'I’ll keep watch here.',
  'You’re stronger than I thought.',
  'I have to get home early.',
  'Shift’s over, let’s go.',
];

const slug = (i: number) => `npc-${String(i + 1).padStart(4, '0')}`;
const pick = <T,>(arr: T[], i: number): T => arr[i % arr.length];

function stat(i: number, salt: number, rarity: NpcRarity): number {
  const base = 24 + ((i * 41 + salt * 67) % 58);
  const boost = rarity === 'SSR' ? 16 : rarity === 'SR' ? 8 : 0;
  return Math.min(100, base + boost);
}

export const NPCS: Npc[] = Array.from({ length: 1000 }, (_, i) => {
  const role = pick(ROLES, i * 3);
  const element = pick(ELEMENTS, i * 7);
  const roleIndex = ROLES.indexOf(role);
  const game = pick(NPC_GAMES as unknown as string[], i);
  const rarity: NpcRarity = i % 20 === 0 ? 'SSR' : i % 4 === 0 ? 'SR' : 'R';
  const roleWeapons = WEAPON_BY_ROLE[role] ?? ['fist'];
  const roleOutfits = OUTFIT_BY_ROLE[role] ?? ['jacket'];
  const hair = pick(HAIRS, i * 3 + roleIndex);
  const outfit = pick(OUTFITS, i * 7 + roleIndex);
  // Transpose the index so that the names are next to each other without overlapping padding, still enough for 1000 unique names
  const pi = (i * 37) % 1000;
  const name = `${SURNAMES[pi % SURNAMES.length]} ${GIVEN[Math.floor(pi / SURNAMES.length)]}`;
  return {
    id: slug(i),
    name,
    title: `${role} ${element.toLowerCase()} #${i + 1}`,
    role,
    element,
    game,
    rarity,
    level: 1 + ((i * 13) % 80),
    quote: pick(QUOTES, i * 5),
    weapon: pick(roleWeapons, i),
    hairStyle: pick(HAIR_STYLES, i * 3 + roleIndex),
    outfitStyle: pick(roleOutfits, i + roleIndex),
    accessory: pick(ACCESSORY_STYLES, i * 5 + ROLES.indexOf(role)),
    archetype: role,
    colors: {
      skin: pick(SKINS, i),
      hair: hair.hair,
      hairHi: hair.hi,
      hairDark: hair.dark,
      eye: pick(EYES, i * 3),
      eye2: pick(EYES, i * 3 + 4),
      outfit: outfit.outfit,
      outfit2: outfit.outfit2,
      accent: pick(ACCENTS, i * 5),
      pants: '#22283e',
      boots: '#14182a',
      metal: '#c9d6ff',
    },
    stats: {
      attack: stat(i, 1, rarity),
      speed: stat(i, 2, rarity),
      defense: stat(i, 3, rarity),
      magic: stat(i, 4, rarity),
    },
  };
});

export const NPC_COUNT = NPCS.length;
export const NPC_BY_ID: Record<string, Npc> = Object.fromEntries(NPCS.map((n) => [n.id, n]));
export const getNpc = (id: string): Npc | undefined => NPC_BY_ID[id];

export const NPC_BY_GAME: Record<string, Npc[]> = Object.fromEntries(
  NPC_GAMES.map((g) => [g, NPCS.filter((n) => n.game === g)]),
);

/** List of supporting characters of a game (all by default). */ 
export function npcsForGame(gameId: string, limit = 999): Npc[] {
  return (NPC_BY_GAME[gameId] ?? []).slice(0, limit);
}

/** The 'index' supporting character of the game, loops when it exceeds its number. */ 
export function npcForGame(gameId: string, index: number): Npc {
  const list = NPC_BY_GAME[gameId] ?? NPCS;
  return list[Math.abs(index) % list.length];
}
