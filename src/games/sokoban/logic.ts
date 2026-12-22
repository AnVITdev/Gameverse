// Đẩy Thùng — dữ liệu 8 màn chơi và cách tính sao.
export interface LevelDef { name: string; par: number; map: string[]; }
export const LEVELS: LevelDef[] = [
  {
    name: 'Khởi động', par: 12,
    map: ['##########', '#        #', '#  ..    #', '#  $$    #', '#   @    #', '#        #', '##########'],
  },
  {
    name: 'Ba thùng', par: 16,
    map: ['#########', '#       #', '#  ...  #', '#  $$$  #', '#   @   #', '#       #', '#########'],
  },
  {
    name: 'Vòng qua cột', par: 26,
    map: ['##########', '#  .     #', '#        #', '#  $  #  #', '#   @    #', '#  $  .  #', '#        #', '##########'],
  },
  {
    name: 'Bốn góc', par: 56,
    map: ['##########', '#   ##   #', '# $ .. $ #', '#   ##   #', '#   @    #', '#   ##   #', '# $ .. $ #', '#   ##   #', '##########'],
  },
  {
    name: 'Hai phòng', par: 64,
    map: ['##########', '#   #    #', '# . # $  #', '#   #    #', '## ###   #', '#     @  #', '#  $  .  #', '##########'],
  },
  {
    name: 'Len tường', par: 46,
    map: ['##########', '#        #', '#  #  .  #', '#  $  #  #', '#  $  .  #', '#   @    #', '#        #', '##########'],
  },
  {
    name: 'Kho hàng', par: 72,
    map: ['##########', '#    #   #', '# $$ # . #', '# $  # . #', '#  @   . #', '#    #   #', '##########'],
  },
  {
    name: 'Thử thách cuối', par: 110,
    map: ['##########', '#  .     #', '#  #  #  #', '#  $  $  #', '#   ..   #', '#  $  #  #', '#  #  #  #', '#   @    #', '##########'],
  },
];

/** 3 stars at or under par, 2 stars up to 145% of par, otherwise 1 star. */
export function starsFor(steps: number, par: number): number {
  return steps <= par ? 3 : steps <= Math.ceil(par * 1.45) ? 2 : 1;
}

/** Key of a Sokoban map cell (maps are at most 64 columns wide). */
export function cellKey(x: number, y: number): number {
  return y * 64 + x;
}
