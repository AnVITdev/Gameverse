// 100 anime-style main characters for GameVerse.
// The data is separate from the drawing part: engine/animeChar.ts takes care of the image, this file takes care of the profile and colors.
import type {
  AnimeCharSpec,
  AnimeColors,
  AccessoryStyle,
  HairStyle,
  OutfitStyle,
  WeaponType,
} from '../engine/animeChar';
import { HAIR_STYLES, OUTFIT_STYLES, ACCESSORY_STYLES } from '../engine/animeChar';

export type Rarity = 'SSR' | 'SR' | 'R';

export interface Hero extends AnimeCharSpec {
  id: string;
  name: string;
  title: string;
  role: string;
  element: string;
  game: string;
  quote: string;
  rarity: Rarity;
  weapon: WeaponType;
  hairStyle: HairStyle;
  outfitStyle: OutfitStyle;
  accessory: AccessoryStyle;
  colors: AnimeColors;
  stats: { attack: number; speed: number; defense: number; magic: number };
}

const SKINS = ['#f7d7bb', '#f0c6a2', '#dfae86', '#c9926a', '#a97453'];

interface HairPal { hair: string; hi: string; dark: string }
const HAIRS: HairPal[] = [
  { hair: '#2a1f3d', hi: '#6a5a8a', dark: '#1a1228' },
  { hair: '#ff6a9a', hi: '#ffb0c8', dark: '#8a2a4a' },
  { hair: '#4ad6ff', hi: '#a8ecff', dark: '#1a5a7a' },
  { hair: '#ffd35a', hi: '#ffeda6', dark: '#8a6a1a' },
  { hair: '#8a6aff', hi: '#c8b6ff', dark: '#3a2a8a' },
  { hair: '#e8e8f4', hi: '#ffffff', dark: '#8a8aa8' },
  { hair: '#ff8a3a', hi: '#ffc08a', dark: '#8a3a1a' },
  { hair: '#3ad6a0', hi: '#a0ffd8', dark: '#1a7a5a' },
  { hair: '#8a2a2a', hi: '#c86a5a', dark: '#4a1010' },
  { hair: '#5a6a8a', hi: '#a8b8d8', dark: '#2a3048' },
  { hair: '#c8a8ff', hi: '#eadcff', dark: '#6a4a9a' },
  { hair: '#1a1a24', hi: '#4a4a5a', dark: '#0a0a12' },
  { hair: '#ffb0d8', hi: '#ffe0f0', dark: '#a05a8a' },
  { hair: '#7ad6a0', hi: '#c0ffd8', dark: '#2a7a4a' },
  { hair: '#ffd0a0', hi: '#fff0d8', dark: '#a07a4a' },
  { hair: '#5ad6ff', hi: '#b0f0ff', dark: '#1a6a8a' },
  { hair: '#ff4a6a', hi: '#ff9aaa', dark: '#9a1a3a' },
  { hair: '#a0a0b8', hi: '#e0e0f0', dark: '#5a5a70' },
  { hair: '#b06aff', hi: '#e0c0ff', dark: '#5a2a9a' },
  { hair: '#40c8c0', hi: '#a0f0e8', dark: '#1a6a68' },
];

const EYES = ['#2a6aff', '#ff5a7a', '#3ad6a0', '#ffcc4a', '#b06aff', '#ff8a3a', '#4ad6ff', '#ff4a6a', '#8affc8', '#c8a8ff'];
const ACCENTS = ['#ffd93d', '#6affd6', '#ff5ad6', '#5ad6ff', '#ff8a3a', '#b6ff5a', '#ff4a6a', '#c8a8ff', '#ffb03a', '#3affc8'];

interface OutfitPal { outfit: string; outfit2: string }
const OUTFITS: OutfitPal[] = [
  { outfit: '#4a63e8', outfit2: '#2b3a8a' },
  { outfit: '#7a3aff', outfit2: '#3a1a8a' },
  { outfit: '#1a1a2e', outfit2: '#0a0a1a' },
  { outfit: '#2a6a3a', outfit2: '#1a3a2a' },
  { outfit: '#5a5a6a', outfit2: '#2a2a3a' },
  { outfit: '#8a3a2a', outfit2: '#4a1a1a' },
  { outfit: '#4a5a3a', outfit2: '#2a3a1a' },
  { outfit: '#3a3a4a', outfit2: '#1a1a2a' },
  { outfit: '#d6a060', outfit2: '#8a6a3a' },
  { outfit: '#2a3a8a', outfit2: '#1a2a5a' },
  { outfit: '#ff6a3d', outfit2: '#8a2a1a' },
  { outfit: '#8a1a3a', outfit2: '#3a0a1a' },
  { outfit: '#3aa0a0', outfit2: '#1a5a5a' },
  { outfit: '#a03a8a', outfit2: '#5a1a4a' },
  { outfit: '#c8c8d8', outfit2: '#8a8a9a' },
  { outfit: '#2a4a8a', outfit2: '#14284a' },
  { outfit: '#7a5a2a', outfit2: '#3a2a12' },
  { outfit: '#4a8a5a', outfit2: '#224a2a' },
  { outfit: '#6a2a2a', outfit2: '#3a1212' },
  { outfit: '#3a2a5a', outfit2: '#1a1230' },
  { outfit: '#d8d8ff', outfit2: '#8a8ac8' },
  { outfit: '#ffb04a', outfit2: '#8a5a1a' },
  { outfit: '#2a8aa0', outfit2: '#124a5a' },
  { outfit: '#8a4ac8', outfit2: '#4a1a7a' },
  { outfit: '#e8e8f0', outfit2: '#9a9ab0' },
];

const OUTFIT_BY_ROLE: Record<string, OutfitStyle[]> = {
  'Swordsman': ['coat', 'kimono', 'jacket'],
  'Mage': ['robe', 'dress'],
  'Assassin': ['jacket', 'suit'],
  'Archer': ['hoodie', 'dress', 'pleated'],
  'Guardian': ['armor'],
  'Marksman': ['suit', 'jacket'],
  'Warrior': ['armor', 'jacket'],
  'Summoner': ['robe', 'dress'],
  'Healer': ['dress', 'robe'],
  'Rogue': ['coat', 'hoodie', 'pleated'],
};

const GAMES = [
  'moba', 'pubg', 'gta6', 'survival', 'warzone', 'warrior-h5', 'roguelike', 'horror',
  'zombie', 'boom', 'drift', 'football', 'basketball', 'tetris', 'snake', 'minesweeper',
  'sudoku', 'chess', 'mahjong', 'pikachu', 'memory', 'flappy', 'brick', 'pong', 'space',
  'tank', 'td', 'idle', 'rhythm', 'dino',
];

const QUOTES = [
  'This light is mine.',
  'Slow down, I need to see the road.',
  'You haven’t seen me serious yet.',
  'One slash is enough.',
  'I don’t like noise.',
  'Don’t stand behind me.',
  'It’s raining, let’s go.',
  'Relax, I’m counting.',
  'I like long matches.',
  'Skill matters more than winning.',
  'One life left, and I still play.',
  'No sleep tonight.',
  'I can hear you.',
  'Don’t touch my things.',
  'I’ve waited for you a long time.',
  'Nice try, do it again.',
  'I keep my word.',
  'One second late and you lose.',
  'Follow me, say nothing.',
  'This time I won’t hold back.',
];

const ROLES = ['Swordsman', 'Mage', 'Assassin', 'Archer', 'Guardian', 'Marksman', 'Warrior', 'Summoner', 'Healer', 'Rogue'];
const ELEMENTS = ['Fire', 'Water', 'Wind', 'Lightning', 'Light', 'Dark', 'Ice', 'Wood', 'Earth', 'Star'];

// name | title | role | element | weapon | rarity
const DATA: Array<[string, string, string, string, WeaponType, Rarity]> = [
  ['Akirah', 'Moonlight Swordsman', 'Swordsman', 'Light', 'katana', 'SSR'],
  ['Mirei', 'Starlight Mage', 'Mage', 'Star', 'staff', 'SSR'],
  ['Kaito', 'Nightshade Assassin', 'Assassin', 'Dark', 'katana', 'SSR'],
  ['Yuna', 'Greenwood Archer', 'Archer', 'Wood', 'bow', 'SSR'],
  ['Goro', 'Iron Guardian', 'Guardian', 'Earth', 'shield', 'SSR'],
  ['Rin', 'Frost Marksman', 'Marksman', 'Ice', 'sniper', 'SR'],
  ['Hana', 'Light Healer', 'Healer', 'Light', 'staff', 'SR'],
  ['Leon', 'Flame Warrior', 'Warrior', 'Fire', 'greatsword', 'SSR'],
  ['Shiro', 'Thunder Summoner', 'Summoner', 'Lightning', 'staff', 'SR'],
  ['Mei', 'Wind Dancer', 'Assassin', 'Wind', 'dual_pistol', 'SR'],
  ['Ryo', 'Sea Wanderer', 'Rogue', 'Water', 'katana', 'R'],
  ['Nami', 'Storm Sailor', 'Warrior', 'Water', 'spear', 'SR'],
  ['Rei', 'Sunset Marksman', 'Marksman', 'Fire', 'rifle', 'R'],
  ['Sora', 'Sky Guardian', 'Guardian', 'Wind', 'spear', 'SR'],
  ['Yuki', 'Snow Sorceress', 'Mage', 'Ice', 'staff', 'SSR'],
  ['Jin', 'Crimson Swordsman', 'Swordsman', 'Fire', 'katana', 'SR'],
  ['Aoi', 'Water Archer', 'Archer', 'Water', 'bow', 'R'],
  ['Taro', 'Earth Fighter', 'Warrior', 'Earth', 'fist', 'R'],
  ['Luna', 'Moon Summoner', 'Summoner', 'Star', 'staff', 'SSR'],
  ['Kira', 'Lightning Assassin', 'Assassin', 'Lightning', 'dual_pistol', 'SR'],
  ['Emi', 'Flower Healer', 'Healer', 'Wood', 'staff', 'R'],
  ['Daichi', 'Mountain Guardian', 'Guardian', 'Earth', 'shield', 'SR'],
  ['Sakura', 'Cherry Blossom Swordsman', 'Swordsman', 'Wood', 'katana', 'SSR'],
  ['Haru', 'Spring Marksman', 'Marksman', 'Wind', 'rifle', 'R'],
  ['Natsuki', 'Summer Mage', 'Mage', 'Fire', 'staff', 'SR'],
  ['Fuyu', 'Winter Archer', 'Archer', 'Ice', 'bow', 'R'],
  ['Akira', 'Dawn Warrior', 'Warrior', 'Light', 'greatsword', 'SSR'],
  ['Kuro', 'Dark Assassin', 'Assassin', 'Dark', 'katana', 'SR'],
  ['Midori', 'Green Leaf Healer', 'Healer', 'Wood', 'staff', 'R'],
  ['Tsubasa', 'Sky Rogue', 'Rogue', 'Wind', 'dual_pistol', 'R'],
  ['Hikari', 'Light Summoner', 'Summoner', 'Light', 'staff', 'SSR'],
  ['Yami', 'Shadow Summoner', 'Summoner', 'Dark', 'staff', 'SR'],
  ['Raiden', 'Thunder Warrior', 'Warrior', 'Lightning', 'greatsword', 'SSR'],
  ['Mizu', 'Water Mage', 'Mage', 'Water', 'staff', 'R'],
  ['Kaze', 'Wind Assassin', 'Assassin', 'Wind', 'dual_pistol', 'SR'],
  ['Iwa', 'Stone Guardian', 'Guardian', 'Earth', 'shield', 'R'],
  ['Homura', 'Fire Marksman', 'Marksman', 'Fire', 'rifle', 'SR'],
  ['Suzu', 'Wind Chime Archer', 'Archer', 'Wind', 'bow', 'R'],
  ['Kaede', 'Wind Swordsman', 'Swordsman', 'Wind', 'katana', 'SR'],
  ['Tomo', 'Serene Healer', 'Healer', 'Light', 'staff', 'R'],
  ['Ren', 'Street Rogue', 'Rogue', 'Dark', 'dual_pistol', 'R'],
  ['Ayaka', 'Snowflake Guardian', 'Guardian', 'Ice', 'shield', 'SR'],
  ['Kenta', 'Steel Warrior', 'Warrior', 'Earth', 'greatsword', 'R'],
  ['Mio', 'Meteor Mage', 'Mage', 'Star', 'staff', 'SSR'],
  ['Sota', 'Harbor Marksman', 'Marksman', 'Water', 'rifle', 'R'],
  ['Chiyo', 'Millennium Summoner', 'Summoner', 'Star', 'staff', 'SSR'],
  ['Hayato', 'Cyclone Swordsman', 'Swordsman', 'Wind', 'katana', 'SR'],
  ['Nao', 'Rainy Night Archer', 'Archer', 'Water', 'bow', 'R'],
  ['Gin', 'Silver Assassin', 'Assassin', 'Light', 'katana', 'SR'],
  ['Ruka', 'Moonlight Healer', 'Healer', 'Star', 'staff', 'R'],
  ['Itsuki', 'Deep Forest Guardian', 'Guardian', 'Wood', 'shield', 'R'],
  ['Kohaku', 'Amber Marksman', 'Marksman', 'Earth', 'sniper', 'SR'],
  ['Shion', 'Violet Mage', 'Mage', 'Dark', 'staff', 'R'],
  ['Takeru', 'Red Armor Warrior', 'Warrior', 'Fire', 'greatsword', 'SR'],
  ['Akane', 'Dark Red Swordsman', 'Swordsman', 'Fire', 'katana', 'SSR'],
  ['Riku', 'Outskirts Rogue', 'Rogue', 'Earth', 'dual_pistol', 'R'],
  ['Yui', 'Pure Archer', 'Archer', 'Light', 'bow', 'SR'],
  ['Hiro', 'Ancient Summoner', 'Summoner', 'Lightning', 'staff', 'R'],
  ['Maya', 'Fox Assassin', 'Assassin', 'Star', 'dual_pistol', 'SR'],
  ['Kenji', 'Cold Steel Guardian', 'Guardian', 'Ice', 'shield', 'R'],
  ['Aya', 'Breeze Healer', 'Healer', 'Wind', 'staff', 'SR'],
  ['Tetsu', 'Cast Iron Warrior', 'Warrior', 'Earth', 'fist', 'R'],
  ['Saki', 'Ocean Wave Mage', 'Mage', 'Water', 'staff', 'R'],
  ['Jun', 'Mist Marksman', 'Marksman', 'Ice', 'sniper', 'SR'],
  ['Naomi', 'Lightning Swordsman', 'Swordsman', 'Lightning', 'katana', 'SSR'],
  ['Kazu', 'Dock Rogue', 'Rogue', 'Water', 'dual_pistol', 'R'],
  ['Fumi', 'Cold Wind Archer', 'Archer', 'Ice', 'bow', 'R'],
  ['Rinji', 'Smoke Assassin', 'Assassin', 'Dark', 'katana', 'SR'],
  ['Sana', 'Morning Sun Healer', 'Healer', 'Light', 'staff', 'R'],
  ['Katsuo', 'Sea Guardian', 'Guardian', 'Water', 'shield', 'R'],
  ['Hikaru', 'Star Summoner', 'Summoner', 'Light', 'staff', 'SSR'],
  ['Nozomi', 'Wish Mage', 'Mage', 'Star', 'staff', 'SR'],
  ['Isamu', 'Fearless Warrior', 'Warrior', 'Fire', 'greatsword', 'R'],
  ['Kaori', 'Scent Swordsman', 'Swordsman', 'Wood', 'katana', 'SR'],
  ['Sho', 'Swift Marksman', 'Marksman', 'Wind', 'rifle', 'R'],
  ['Momo', 'Peach Archer', 'Archer', 'Wood', 'bow', 'R'],
  ['Ryuu', 'Dragon Assassin', 'Assassin', 'Lightning', 'katana', 'SSR'],
  ['Ame', 'Rain Healer', 'Healer', 'Water', 'staff', 'R'],
  ['Toshi', 'Citadel Guardian', 'Guardian', 'Earth', 'shield', 'SR'],
  ['Yori', 'Night Rogue', 'Rogue', 'Dark', 'dual_pistol', 'R'],
  ['Kiyo', 'Ash Mage', 'Mage', 'Fire', 'staff', 'R'],
  ['Daigo', 'Volcano Warrior', 'Warrior', 'Fire', 'fist', 'SR'],
  ['Sayo', 'Crescent Moon Archer', 'Archer', 'Star', 'bow', 'R'],
  ['Eiji', 'Dawn Swordsman', 'Swordsman', 'Light', 'katana', 'SR'],
  ['Nana', 'Butterfly Summoner', 'Summoner', 'Wood', 'staff', 'R'],
  ['Toru', 'Mountain Peak Marksman', 'Marksman', 'Earth', 'sniper', 'R'],
  ['Mika', 'Flower Assassin', 'Assassin', 'Wood', 'dual_pistol', 'SR'],
  ['Go', 'Hammer Guardian', 'Guardian', 'Fire', 'shield', 'R'],
  ['Umi', 'Ocean Mage', 'Mage', 'Water', 'staff', 'SSR'],
  ['Rai', 'Flash Warrior', 'Warrior', 'Lightning', 'spear', 'SR'],
  ['Ko', 'Wind Rogue', 'Rogue', 'Wind', 'dual_pistol', 'R'],
  ['Shin', 'Dual Blade Swordsman', 'Swordsman', 'Dark', 'katana', 'SR'],
  ['Hina', 'Snow Healer', 'Healer', 'Ice', 'staff', 'R'],
  ['Akito', 'Thunder Archer', 'Archer', 'Lightning', 'bow', 'SR'],
  ['Zen', 'Zen Assassin', 'Assassin', 'Light', 'fist', 'SSR'],
  ['Ryoma', 'Gang Marksman', 'Marksman', 'Dark', 'rifle', 'R'],
  ['Haruka', 'Season Summoner', 'Summoner', 'Wind', 'staff', 'R'],
  ['Nobu', 'Castle Guardian', 'Guardian', 'Light', 'shield', 'R'],
  ['Kanon', 'White Snow Healer', 'Healer', 'Ice', 'staff', 'SR'],
  ['Raiga', 'Thunder Guardian', 'Guardian', 'Lightning', 'shield', 'SSR'],
];

const slug = (i: number) => `hero-${String(i + 1).padStart(3, '0')}`;

function stat(i: number, salt: number, rarity: Rarity): number {
  const base = 42 + ((i * 37 + salt * 53) % 44);
  const boost = rarity === 'SSR' ? 14 : rarity === 'SR' ? 7 : 0;
  return Math.min(100, base + boost);
}

export const HEROES: Hero[] = DATA.map((d, i) => {
  const [name, title, role, element, weapon, rarity] = d;
  const roleIndex = ROLES.indexOf(role);
  const elementIndex = ELEMENTS.indexOf(element);
  const hair = HAIRS[(i * 3 + roleIndex) % HAIRS.length];
  const outfit = OUTFITS[(i * 7 + elementIndex) % OUTFITS.length];
  const outfits = OUTFIT_BY_ROLE[role] ?? ['jacket'];
  const hairStyle = HAIR_STYLES[(i * 3 + roleIndex) % HAIR_STYLES.length];
  const outfitStyle = outfits[(i + elementIndex) % outfits.length];
  const accessory = ACCESSORY_STYLES[(i * 5 + elementIndex) % ACCESSORY_STYLES.length];
  const id = slug(i);
  return {
    id,
    name,
    title,
    role,
    element,
    game: GAMES[(i * 3) % GAMES.length],
    quote: QUOTES[i % QUOTES.length],
    rarity,
    weapon,
    hairStyle,
    outfitStyle,
    accessory,
    archetype: role,
    colors: {
      skin: SKINS[i % SKINS.length],
      hair: hair.hair,
      hairHi: hair.hi,
      hairDark: hair.dark,
      eye: EYES[i % EYES.length],
      eye2: EYES[(i + 4) % EYES.length],
      outfit: outfit.outfit,
      outfit2: outfit.outfit2,
      accent: ACCENTS[(i * 3) % ACCENTS.length],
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

export const HERO_BY_ID: Record<string, Hero> = Object.fromEntries(HEROES.map((h) => [h.id, h]));
export const getHero = (id: string): Hero | undefined => HERO_BY_ID[id];
export const HERO_COUNT = HEROES.length;
export { HAIR_STYLES, OUTFIT_STYLES, ACCESSORY_STYLES };
