// 100 nhân vật chính phong cách anime cho GameVerse.
// Dữ liệu tách khỏi phần vẽ: engine/animeChar.ts lo hình, tệp này lo hồ sơ và màu.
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
  'Kiếm sĩ': ['coat', 'kimono', 'jacket'],
  'Pháp sư': ['robe', 'dress'],
  'Sát thủ': ['jacket', 'suit'],
  'Cung thủ': ['hoodie', 'dress', 'pleated'],
  'Hộ vệ': ['armor'],
  'Xạ thủ': ['suit', 'jacket'],
  'Chiến binh': ['armor', 'jacket'],
  'Triệu hồi': ['robe', 'dress'],
  'Y sư': ['dress', 'robe'],
  'Du đãng': ['coat', 'hoodie', 'pleated'],
};

const GAMES = [
  'moba', 'pubg', 'gta6', 'survival', 'warzone', 'warrior-h5', 'roguelike', 'horror',
  'zombie', 'boom', 'drift', 'football', 'basketball', 'tetris', 'snake', 'minesweeper',
  'sudoku', 'chess', 'mahjong', 'pikachu', 'memory', 'flappy', 'brick', 'pong', 'space',
  'tank', 'td', 'idle', 'rhythm', 'dino',
];

const QUOTES = [
  'Ánh sáng này là của tôi.',
  'Đi chậm thôi, tôi còn nhìn đường.',
  'Ngươi chưa thấy tôi lúc nghiêm túc.',
  'Một nhát là đủ.',
  'Tôi không thích ồn ào.',
  'Đừng đứng sau lưng tôi.',
  'Mưa tới rồi, về thôi.',
  'Bình tĩnh, tôi đang đếm.',
  'Tôi thích những trận đấu dài.',
  'Thắng thua không quan trọng bằng kỹ năng.',
  'Còn một mạng, tôi vẫn chơi.',
  'Đêm nay không ngủ.',
  'Tôi nghe thấy tiếng của ngươi.',
  'Đừng chạm vào đồ của tôi.',
  'Tôi đã chờ ngươi rất lâu.',
  'Giỏi lắm, thử lần nữa xem.',
  'Tôi giữ lời hứa của mình.',
  'Chậm một giây là thua.',
  'Đi theo tôi, đừng nói gì.',
  'Lần này tôi sẽ không nhường.',
];

const ROLES = ['Kiếm sĩ', 'Pháp sư', 'Sát thủ', 'Cung thủ', 'Hộ vệ', 'Xạ thủ', 'Chiến binh', 'Triệu hồi', 'Y sư', 'Du đãng'];
const ELEMENTS = ['Hỏa', 'Thủy', 'Phong', 'Lôi', 'Quang', 'Ám', 'Băng', 'Mộc', 'Thổ', 'Tinh'];

// name | title | role | element | weapon | rarity
const DATA: Array<[string, string, string, string, WeaponType, Rarity]> = [
  ['Akirah', 'Kiếm sĩ ánh trăng', 'Kiếm sĩ', 'Quang', 'katana', 'SSR'],
  ['Mirei', 'Pháp sư tinh tú', 'Pháp sư', 'Tinh', 'staff', 'SSR'],
  ['Kaito', 'Sát thủ bóng đêm', 'Sát thủ', 'Ám', 'katana', 'SSR'],
  ['Yuna', 'Cung thủ rừng xanh', 'Cung thủ', 'Mộc', 'bow', 'SSR'],
  ['Goro', 'Hộ vệ sắt đá', 'Hộ vệ', 'Thổ', 'shield', 'SSR'],
  ['Rin', 'Xạ thủ băng giá', 'Xạ thủ', 'Băng', 'sniper', 'SR'],
  ['Hana', 'Y sư ánh sáng', 'Y sư', 'Quang', 'staff', 'SR'],
  ['Leon', 'Chiến binh lửa', 'Chiến binh', 'Hỏa', 'greatsword', 'SSR'],
  ['Shiro', 'Triệu hồi sấm sét', 'Triệu hồi', 'Lôi', 'staff', 'SR'],
  ['Mei', 'Vũ công gió', 'Sát thủ', 'Phong', 'dual_pistol', 'SR'],
  ['Ryo', 'Lãng khách biển', 'Du đãng', 'Thủy', 'katana', 'R'],
  ['Nami', 'Thủy thủ bão tố', 'Chiến binh', 'Thủy', 'spear', 'SR'],
  ['Rei', 'Xạ thủ hoàng hôn', 'Xạ thủ', 'Hỏa', 'rifle', 'R'],
  ['Sora', 'Hộ vệ thiên không', 'Hộ vệ', 'Phong', 'spear', 'SR'],
  ['Yuki', 'Nữ pháp sư tuyết', 'Pháp sư', 'Băng', 'staff', 'SSR'],
  ['Jin', 'Kiếm sĩ đỏ', 'Kiếm sĩ', 'Hỏa', 'katana', 'SR'],
  ['Aoi', 'Cung thủ nước', 'Cung thủ', 'Thủy', 'bow', 'R'],
  ['Taro', 'Đấu sĩ đất', 'Chiến binh', 'Thổ', 'fist', 'R'],
  ['Luna', 'Triệu hồi trăng', 'Triệu hồi', 'Tinh', 'staff', 'SSR'],
  ['Kira', 'Sát thủ tia chớp', 'Sát thủ', 'Lôi', 'dual_pistol', 'SR'],
  ['Emi', 'Y sư hoa cỏ', 'Y sư', 'Mộc', 'staff', 'R'],
  ['Daichi', 'Hộ vệ núi', 'Hộ vệ', 'Thổ', 'shield', 'SR'],
  ['Sakura', 'Kiếm sĩ hoa anh đào', 'Kiếm sĩ', 'Mộc', 'katana', 'SSR'],
  ['Haru', 'Xạ thủ mùa xuân', 'Xạ thủ', 'Phong', 'rifle', 'R'],
  ['Natsuki', 'Pháp sư mùa hạ', 'Pháp sư', 'Hỏa', 'staff', 'SR'],
  ['Fuyu', 'Cung thủ mùa đông', 'Cung thủ', 'Băng', 'bow', 'R'],
  ['Akira', 'Chiến binh bình minh', 'Chiến binh', 'Quang', 'greatsword', 'SSR'],
  ['Kuro', 'Sát thủ hắc ám', 'Sát thủ', 'Ám', 'katana', 'SR'],
  ['Midori', 'Y sư lá xanh', 'Y sư', 'Mộc', 'staff', 'R'],
  ['Tsubasa', 'Du đãng bầu trời', 'Du đãng', 'Phong', 'dual_pistol', 'R'],
  ['Hikari', 'Triệu hồi ánh sáng', 'Triệu hồi', 'Quang', 'staff', 'SSR'],
  ['Yami', 'Triệu hồi bóng tối', 'Triệu hồi', 'Ám', 'staff', 'SR'],
  ['Raiden', 'Chiến binh sấm', 'Chiến binh', 'Lôi', 'greatsword', 'SSR'],
  ['Mizu', 'Pháp sư nước', 'Pháp sư', 'Thủy', 'staff', 'R'],
  ['Kaze', 'Sát thủ gió', 'Sát thủ', 'Phong', 'dual_pistol', 'SR'],
  ['Iwa', 'Hộ vệ đá', 'Hộ vệ', 'Thổ', 'shield', 'R'],
  ['Homura', 'Xạ thủ lửa', 'Xạ thủ', 'Hỏa', 'rifle', 'SR'],
  ['Suzu', 'Cung thủ chuông gió', 'Cung thủ', 'Phong', 'bow', 'R'],
  ['Kaede', 'Kiếm sĩ phong', 'Kiếm sĩ', 'Phong', 'katana', 'SR'],
  ['Tomo', 'Y sư bình yên', 'Y sư', 'Quang', 'staff', 'R'],
  ['Ren', 'Du đãng đường phố', 'Du đãng', 'Ám', 'dual_pistol', 'R'],
  ['Ayaka', 'Hộ vệ hoa tuyết', 'Hộ vệ', 'Băng', 'shield', 'SR'],
  ['Kenta', 'Chiến binh thép', 'Chiến binh', 'Thổ', 'greatsword', 'R'],
  ['Mio', 'Pháp sư sao băng', 'Pháp sư', 'Tinh', 'staff', 'SSR'],
  ['Sota', 'Xạ thủ bến cảng', 'Xạ thủ', 'Thủy', 'rifle', 'R'],
  ['Chiyo', 'Triệu hồi ngàn năm', 'Triệu hồi', 'Tinh', 'staff', 'SSR'],
  ['Hayato', 'Kiếm sĩ gió lốc', 'Kiếm sĩ', 'Phong', 'katana', 'SR'],
  ['Nao', 'Cung thủ đêm mưa', 'Cung thủ', 'Thủy', 'bow', 'R'],
  ['Gin', 'Sát thủ bạc', 'Sát thủ', 'Quang', 'katana', 'SR'],
  ['Ruka', 'Y sư ánh trăng', 'Y sư', 'Tinh', 'staff', 'R'],
  ['Itsuki', 'Hộ vệ rừng sâu', 'Hộ vệ', 'Mộc', 'shield', 'R'],
  ['Kohaku', 'Xạ thủ hổ phách', 'Xạ thủ', 'Thổ', 'sniper', 'SR'],
  ['Shion', 'Pháp sư tím', 'Pháp sư', 'Ám', 'staff', 'R'],
  ['Takeru', 'Chiến binh giáp đỏ', 'Chiến binh', 'Hỏa', 'greatsword', 'SR'],
  ['Akane', 'Kiếm sĩ đỏ thẫm', 'Kiếm sĩ', 'Hỏa', 'katana', 'SSR'],
  ['Riku', 'Du đãng vùng ven', 'Du đãng', 'Thổ', 'dual_pistol', 'R'],
  ['Yui', 'Cung thủ tinh khôi', 'Cung thủ', 'Quang', 'bow', 'SR'],
  ['Hiro', 'Triệu hồi cổ ngữ', 'Triệu hồi', 'Lôi', 'staff', 'R'],
  ['Maya', 'Sát thủ hồ ly', 'Sát thủ', 'Tinh', 'dual_pistol', 'SR'],
  ['Kenji', 'Hộ vệ thép nguội', 'Hộ vệ', 'Băng', 'shield', 'R'],
  ['Aya', 'Y sư gió nhẹ', 'Y sư', 'Phong', 'staff', 'SR'],
  ['Tetsu', 'Chiến binh gang', 'Chiến binh', 'Thổ', 'fist', 'R'],
  ['Saki', 'Pháp sư sóng biển', 'Pháp sư', 'Thủy', 'staff', 'R'],
  ['Jun', 'Xạ thủ sương mù', 'Xạ thủ', 'Băng', 'sniper', 'SR'],
  ['Naomi', 'Kiếm sĩ ánh sét', 'Kiếm sĩ', 'Lôi', 'katana', 'SSR'],
  ['Kazu', 'Du đãng bến tàu', 'Du đãng', 'Thủy', 'dual_pistol', 'R'],
  ['Fumi', 'Cung thủ gió lạnh', 'Cung thủ', 'Băng', 'bow', 'R'],
  ['Rinji', 'Sát thủ khói', 'Sát thủ', 'Ám', 'katana', 'SR'],
  ['Sana', 'Y sư nắng sớm', 'Y sư', 'Quang', 'staff', 'R'],
  ['Katsuo', 'Hộ vệ biển', 'Hộ vệ', 'Thủy', 'shield', 'R'],
  ['Hikaru', 'Triệu hồi sao', 'Triệu hồi', 'Quang', 'staff', 'SSR'],
  ['Nozomi', 'Pháp sư ước nguyện', 'Pháp sư', 'Tinh', 'staff', 'SR'],
  ['Isamu', 'Chiến binh gan lì', 'Chiến binh', 'Hỏa', 'greatsword', 'R'],
  ['Kaori', 'Kiếm sĩ hương', 'Kiếm sĩ', 'Mộc', 'katana', 'SR'],
  ['Sho', 'Xạ thủ nhanh tay', 'Xạ thủ', 'Phong', 'rifle', 'R'],
  ['Momo', 'Cung thủ đào', 'Cung thủ', 'Mộc', 'bow', 'R'],
  ['Ryuu', 'Sát thủ long', 'Sát thủ', 'Lôi', 'katana', 'SSR'],
  ['Ame', 'Y sư mưa', 'Y sư', 'Thủy', 'staff', 'R'],
  ['Toshi', 'Hộ vệ thành', 'Hộ vệ', 'Thổ', 'shield', 'SR'],
  ['Yori', 'Du đãng đêm', 'Du đãng', 'Ám', 'dual_pistol', 'R'],
  ['Kiyo', 'Pháp sư tro', 'Pháp sư', 'Hỏa', 'staff', 'R'],
  ['Daigo', 'Chiến binh núi lửa', 'Chiến binh', 'Hỏa', 'fist', 'SR'],
  ['Sayo', 'Cung thủ trăng non', 'Cung thủ', 'Tinh', 'bow', 'R'],
  ['Eiji', 'Kiếm sĩ bình minh', 'Kiếm sĩ', 'Quang', 'katana', 'SR'],
  ['Nana', 'Triệu hồi bướm', 'Triệu hồi', 'Mộc', 'staff', 'R'],
  ['Toru', 'Xạ thủ đỉnh núi', 'Xạ thủ', 'Thổ', 'sniper', 'R'],
  ['Mika', 'Sát thủ hoa', 'Sát thủ', 'Mộc', 'dual_pistol', 'SR'],
  ['Go', 'Hộ vệ búa', 'Hộ vệ', 'Hỏa', 'shield', 'R'],
  ['Umi', 'Pháp sư đại dương', 'Pháp sư', 'Thủy', 'staff', 'SSR'],
  ['Rai', 'Chiến binh chớp', 'Chiến binh', 'Lôi', 'spear', 'SR'],
  ['Ko', 'Du đãng gió', 'Du đãng', 'Phong', 'dual_pistol', 'R'],
  ['Shin', 'Kiếm sĩ lưỡi đôi', 'Kiếm sĩ', 'Ám', 'katana', 'SR'],
  ['Hina', 'Y sư tuyết', 'Y sư', 'Băng', 'staff', 'R'],
  ['Akito', 'Cung thủ sấm', 'Cung thủ', 'Lôi', 'bow', 'SR'],
  ['Zen', 'Sát thủ thiền', 'Sát thủ', 'Quang', 'fist', 'SSR'],
  ['Ryoma', 'Xạ thủ băng đảng', 'Xạ thủ', 'Ám', 'rifle', 'R'],
  ['Haruka', 'Triệu hồi mùa', 'Triệu hồi', 'Phong', 'staff', 'R'],
  ['Nobu', 'Hộ vệ lâu đài', 'Hộ vệ', 'Quang', 'shield', 'R'],
  ['Kanon', 'Y sư tuyết trắng', 'Y sư', 'Băng', 'staff', 'SR'],
  ['Raiga', 'Hộ vệ sấm sét', 'Hộ vệ', 'Lôi', 'shield', 'SSR'],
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
