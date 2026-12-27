// 1000 nhân vật phụ kiểu anime, chia đều cho 30 game. Sinh theo công thức nên
// mỗi máy ra cùng một bộ, không cần tải ảnh.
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
  moba: 'Liên Quân', pubg: 'PUBG', gta6: 'GTA 6', survival: 'Đảo sinh tồn', warzone: 'Warzone',
  'warrior-h5': 'Chiến binh H5', roguelike: 'Roguelike', horror: 'Kinh dị', zombie: 'Zombie', boom: 'Boom',
  drift: 'Drift', football: 'Bóng đá', basketball: 'Bóng rổ', tetris: 'Tetris', snake: 'Rắn săn mồi',
  minesweeper: 'Dò mìn', sudoku: 'Sudoku', chess: 'Cờ vua', mahjong: 'Mạt chược', pikachu: 'Pikachu',
  memory: 'Lật thẻ', flappy: 'Flappy', brick: 'Brick', pong: 'Pong', space: 'Bắn không gian',
  tank: 'Xe tăng', td: 'Thủ thành', idle: 'Idle', rhythm: 'Nhịp điệu', dino: 'Khủng long',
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

const ROLES = ['Kiếm sĩ', 'Pháp sư', 'Sát thủ', 'Cung thủ', 'Hộ vệ', 'Xạ thủ', 'Chiến binh', 'Triệu hồi', 'Y sư', 'Du đãng'];
const ELEMENTS = ['Hỏa', 'Thủy', 'Phong', 'Lôi', 'Quang', 'Ám', 'Băng', 'Mộc', 'Thổ', 'Tinh'];

const WEAPON_BY_ROLE: Record<string, WeaponType[]> = {
  'Kiếm sĩ': ['katana', 'katana', 'greatsword'],
  'Pháp sư': ['staff'],
  'Sát thủ': ['dual_pistol', 'katana', 'fist'],
  'Cung thủ': ['bow', 'bow', 'rifle'],
  'Hộ vệ': ['shield', 'spear'],
  'Xạ thủ': ['rifle', 'sniper', 'dual_pistol'],
  'Chiến binh': ['greatsword', 'spear', 'fist'],
  'Triệu hồi': ['staff'],
  'Y sư': ['staff'],
  'Du đãng': ['dual_pistol', 'katana', 'fist'],
};

const OUTFIT_BY_ROLE: Record<string, OutfitStyle[]> = {
  'Kiếm sĩ': ['kimono', 'coat', 'jacket'],
  'Pháp sư': ['robe', 'dress', 'coat'],
  'Sát thủ': ['suit', 'jacket', 'hoodie'],
  'Cung thủ': ['hoodie', 'dress', 'pleated'],
  'Hộ vệ': ['armor', 'jacket'],
  'Xạ thủ': ['suit', 'jacket'],
  'Chiến binh': ['armor', 'jacket'],
  'Triệu hồi': ['robe', 'dress'],
  'Y sư': ['dress', 'robe', 'pleated'],
  'Du đãng': ['coat', 'hoodie', 'pleated'],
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
  'Đi đường này thì nhanh hơn.',
  'Tôi chỉ làm việc của mình.',
  'Đừng đứng chắn đường.',
  'Hôm nay trời đẹp nhỉ.',
  'Tôi đã thấy ngươi từ xa.',
  'Cẩn thận phía sau.',
  'Giữ khoảng cách giúp tôi.',
  'Tôi không có ý xấu.',
  'Mau lên, sắp muộn rồi.',
  'Đừng lo, tôi biết chỗ này.',
  'Tôi đứng đây canh cho.',
  'Ngươi mạnh hơn tôi tưởng.',
  'Tôi còn phải về sớm.',
  'Đổi ca rồi, về thôi.',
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
  // hoán vị chỉ số để tên cạnh nhau không trùng đệm, vẫn đủ 1000 tên riêng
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

/** Danh sách nhân vật phụ của một game (mặc định lấy hết). */
export function npcsForGame(gameId: string, limit = 999): Npc[] {
  return (NPC_BY_GAME[gameId] ?? []).slice(0, limit);
}

/** Nhân vật phụ thứ `index` của game, tự lặp vòng khi vượt số lượng. */
export function npcForGame(gameId: string, index: number): Npc {
  const list = NPC_BY_GAME[gameId] ?? NPCS;
  return list[Math.abs(index) % list.length];
}
