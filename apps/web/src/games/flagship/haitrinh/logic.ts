// Hải Trình Huyền Thoại — lõi luật chơi thuần (không DOM), dùng cho trình duyệt và test.
// Thế giới mở 6000×6000, 12 đảo, 6 cổ vật, 8 mặt hàng, 12 loài cá, trùm Kraken và 100 tính năng.

export const WORLD = 6000;
export const HOUR_SEC = 240; // 4 phút = 1 ngày (trước đây 20 giây, quá chóng mặt)
export const SAVE_VERSION = 4;
export const TAU = Math.PI * 2;
export const GRID = 240;
export const GRID_N = 25;
export const SHIP_R = 18;

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);
export function normAngle(a: number): number {
  a = a % TAU;
  if (a > Math.PI) a -= TAU;
  if (a < -Math.PI) a += TAU;
  return a;
}
export function turnToward(cur: number, target: number, maxStep: number): number {
  return cur + clamp(normAngle(target - cur), -maxStep, maxStep);
}
export function isNight(hour: number): boolean {
  return hour >= 19 || hour < 5;
}

// ---------- RNG có hạt giống (lưu trong state để save/load tái lập) ----------
export function nextRng(o: { rng: number }): number {
  let t = (o.rng = (o.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (s: { rng: number }, a: number, b: number) => a + nextRng(s) * (b - a);
const rint = (s: { rng: number }, a: number, b: number) => Math.floor(rr(s, a, b + 1));
export function dateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function dailySeedFor(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 1000000000 || 1;
}

// ---------- Bách khoa 100 tính năng ----------
export type FeatureGroup = 'world' | 'ship' | 'combat' | 'econ' | 'explore' | 'crew' | 'ui';
export interface FeatureDef { id: string; name: string; desc: string; group: FeatureGroup; icon: string; }
export const GROUPS: { id: FeatureGroup; label: string; icon: string }[] = [
  { id: 'world', label: 'Thế Giới & Hành Trình', icon: '🧭' },
  { id: 'ship', label: 'Con Tàu & Điều Khiển', icon: '⛵' },
  { id: 'combat', label: 'Chiến Đấu & Sinh Tồn', icon: '⚔️' },
  { id: 'econ', label: 'Kinh Tế & Hải Cảng', icon: '⚖️' },
  { id: 'explore', label: 'Khám Phá & Nhiệm Vụ', icon: '🗺️' },
  { id: 'crew', label: 'Thủy Thủ & Tiến Trình', icon: '👑' },
  { id: 'ui', label: 'Giao Diện & Lưu', icon: '🎛️' },
];

export const FEATURES: FeatureDef[] = [
  // A. Thế Giới & Hành Trình (16)
  { id: 'world-open', name: 'Thế giới mở 6000m', desc: 'Đại dương rộng 6000×6000 đơn vị, đi đâu cũng được.', group: 'world', icon: '🌊' },
  { id: 'world-12islands', name: 'Quần đảo 12 đảo', desc: '12 hòn đảo riêng biệt với tên gọi và truyền thuyết.', group: 'world', icon: '🏝️' },
  { id: 'world-biomes', name: '7 vùng sinh thái', desc: 'San hô, rừng ngọc, núi lửa, băng giá, cổ tích, trăng, sương mù.', group: 'world', icon: '🌍' },
  { id: 'world-fog', name: 'Sương mù chiến tranh', desc: 'Bản đồ mở dần khi tàu khám phá đại dương.', group: 'world', icon: '🌫️' },
  { id: 'world-seed', name: 'Mùa hằng ngày', desc: 'Hành trình hôm nay dùng hạt giống riêng theo ngày.', group: 'world', icon: '📅' },
  { id: 'world-compass', name: 'La bàn & chỉ hướng', desc: 'La bàn HUD và mũi tên chỉ điểm mốc, kho báu gần nhất.', group: 'world', icon: '🧭' },
  { id: 'world-waypoint', name: 'Điểm mốc trên hải đồ', desc: 'Chạm vào hải đồ để đặt mũi tên dẫn đường.', group: 'world', icon: '📍' },
  { id: 'world-seachart', name: 'Hải đồ toàn màn hình', desc: 'Mở bản đồ lớn bằng phím M để xem đảo, tàu, mốc.', group: 'world', icon: '🗺️' },
  { id: 'world-landmarks', name: 'Hải đăng dẫn đường', desc: 'Đèn Hồn Ma mở toàn bộ hải đồ và soi sáng đêm tối.', group: 'world', icon: '🗼' },
  { id: 'world-weather', name: 'Thời tiết động', desc: 'Nắng, gió, mưa, sương mù và bão chuyển đổi liên tục.', group: 'world', icon: '⛅' },
  { id: 'world-daynight', name: 'Chu kỳ ngày đêm', desc: '24 giờ trong ngày; đêm tối ảnh hưởng tầm nhìn và quái vật.', group: 'world', icon: '🌙' },
  { id: 'world-wind', name: 'Hệ thống gió', desc: 'Gió thuận đẩy tàu nhanh hơn, ngược gió ghì chậm.', group: 'world', icon: '💨' },
  { id: 'world-currents', name: 'Hải lưu', desc: 'Ba dải hải lưu đẩy tàu theo dòng chảy.', group: 'world', icon: '➰' },
  { id: 'world-shallows', name: 'Nước nông & ám tiêu', desc: 'Vùng nước nông ven đảo làm chậm tàu; đá ngầm gây sát thương.', group: 'world', icon: '🪨' },
  { id: 'world-whirlpool', name: 'Xoáy nước', desc: 'Xoáy nước hút tàu, xoay mũi và giấu kho báu ở tâm.', group: 'world', icon: '🌀' },
  { id: 'world-fogvisibility', name: 'Tầm nhìn thời tiết', desc: 'Sương mù và bão thu hẹp tầm nhìn của thuyền trưởng.', group: 'world', icon: '👁️' },
  // B. Con Tàu & Điều Khiển (16)
  { id: 'ctrl-sail', name: 'Lái tàu bằng bàn phím', desc: 'W/S ga, A/D lái, hoặc phím mũi tên.', group: 'ship', icon: '⌨️' },
  { id: 'ctrl-touch', name: 'Cảm ứng đa nút', desc: 'Nút lái, ga, pháo, tương tác, kỹ năng cho màn hình cảm ứng.', group: 'ship', icon: '📱' },
  { id: 'ctrl-mouse', name: 'Ngắm & bắn bằng chuột', desc: 'Nhấp vào mặt biển để bắn pháo về hướng đó.', group: 'ship', icon: '🖱️' },
  { id: 'ctrl-autotarget', name: 'Tự ngắm mục tiêu', desc: 'Phím Space tự chọn tàu địch gần nhất trong tầm.', group: 'ship', icon: '🎯' },
  { id: 'ctrl-anchor', name: 'Thả neo phanh gấp', desc: 'Giữ X để thả neo, giảm tốc tức thì.', group: 'ship', icon: '⚓' },
  { id: 'ctrl-boost', name: 'Căng buồm tăng tốc', desc: 'Shift bung buồm tăng 40% tốc độ trong 2 giây.', group: 'ship', icon: '🚀' },
  { id: 'ship-hull', name: 'Thân tàu 5 cấp', desc: 'Nâng cấp thân tàu tăng máu tối đa và giáp.', group: 'ship', icon: '🛡️' },
  { id: 'ship-sails', name: 'Cánh buồm 5 cấp', desc: 'Nâng cấp buồm tăng tốc độ và độ linh hoạt.', group: 'ship', icon: '⛵' },
  { id: 'ship-cannons', name: 'Pháo thuyền 5 cấp', desc: 'Nâng cấp pháo tăng sát thương, tầm bắn, thêm nòng.', group: 'ship', icon: '💥' },
  { id: 'ship-cargo', name: 'Khoang hàng 5 cấp', desc: 'Nâng cấp khoang chứa thêm 10 đơn vị mỗi cấp.', group: 'ship', icon: '📦' },
  { id: 'ship-visual', name: 'Tàu đổi hình', desc: 'Cánh buồm, pháo và đuôi tàu thay đổi theo cấp nâng cấp.', group: 'ship', icon: '🎨' },
  { id: 'ship-repair', name: 'Sửa chữa bằng gỗ', desc: 'Sửa thân tàu bằng gỗ và vàng tại cảng hoặc kỹ năng R.', group: 'ship', icon: '🔧' },
  { id: 'ship-anchor-visual', name: 'Neo & bóng nước', desc: 'Khi thả neo, sóng lặng dần quanh mạn tàu.', group: 'ship', icon: '🪝' },
  { id: 'ship-wake', name: 'Vệt sóng đuôi tàu', desc: 'Bọt trắng và sóng đuôi dài dần theo tốc độ.', group: 'ship', icon: '💦' },
  { id: 'ship-lantern', name: 'Đèn lồng đêm', desc: 'Đèn lồng tỏa quầng sáng ấm khi màn đêm buông xuống.', group: 'ship', icon: '🏮' },
  { id: 'ship-flags', name: 'Cờ hiệu tung bay', desc: 'Lá cờ đỏ trên cột buồm phấp phới theo gió.', group: 'ship', icon: '🚩' },
  // C. Chiến Đấu & Sinh Tồn (16)
  { id: 'combat-broadside', name: 'Bắn pháo hai mạn', desc: 'Khai hỏa đồng loạt dàn pháo hai bên mạn tàu.', group: 'combat', icon: '💣' },
  { id: 'combat-projectile', name: 'Đạn pháo có vệt lửa', desc: 'Đạn pháo bay thẳng, có vệt lửa và nổ tung khi trúng.', group: 'combat', icon: '☄️' },
  { id: 'combat-skills', name: 'Kỹ năng đặc biệt', desc: 'Ba kỹ năng Q/R/T với thời gian hồi riêng.', group: 'combat', icon: '✨' },
  { id: 'combat-barrage', name: 'Bão Đạn (Q)', desc: 'Bắn 12 viên đạn tỏa tròn quanh tàu, mở khóa bởi Trống Sấm.', group: 'combat', icon: '🌠' },
  { id: 'combat-whirl', name: 'Xoáy Nước (T)', desc: 'Tạo xoáy hút, gây sát thương và nuốt đạn địch, mở bởi Đinh Ba.', group: 'combat', icon: '🌪️' },
  { id: 'combat-repair', name: 'Sửa chữa tức thời (R)', desc: 'Hồi 30+ máu tốn 4 gỗ và 12 vàng.', group: 'combat', icon: '🩹' },
  { id: 'combat-ram', name: 'Đâm va tàu địch', desc: 'Lao tốc độ cao húc mạn tàu địch gây sát thương.', group: 'combat', icon: '🐏' },
  { id: 'combat-boarding', name: 'Đổ bộ chiếm tàu', desc: 'Tàu địch yếu máu, áp sát nhấn E để thủy thủ tràn sang.', group: 'combat', icon: '🪜' },
  { id: 'combat-pirates', name: 'Hải tặc tuần tra', desc: 'Tàu cướp và chiến thuyền tuần tra quanh Hang Hắc Thạch.', group: 'combat', icon: '🏴‍☠️' },
  { id: 'combat-frigate', name: 'Chiến thuyền hộ tống', desc: 'Tàu địch bắn hai phát mỗi loạt, máu dày hơn.', group: 'combat', icon: '🚢' },
  { id: 'combat-ghosts', name: 'Tàu ma đêm tối', desc: 'Tàu ma xuất hiện khi trời tối hoặc sương mù.', group: 'combat', icon: '👻' },
  { id: 'combat-hunters', name: 'Thợ săn tiền thưởng', desc: 'Truy nã từ 2 sao sẽ triệu tàu săn nhanh và nguy hiểm.', group: 'combat', icon: '🏹' },
  { id: 'combat-bounty', name: 'Truy nã & trả thưởng', desc: 'Tấn công tàu buôn tăng sao truy nã; trả vàng ở cảng để xóa.', group: 'combat', icon: '⭐' },
  { id: 'combat-plunder', name: 'Cướp tàu buôn', desc: 'Tàu buôn bỏ chạy khi bị tấn công, đánh chìm để lấy hàng.', group: 'combat', icon: '💰' },
  { id: 'combat-sharks', name: 'Cá mập tấn công', desc: 'Cá mập lao vào cắn tàu nếu bạn lượn gần bãi câu.', group: 'combat', icon: '🦈' },
  { id: 'combat-kraken', name: 'Trùm Kraken 2 pha', desc: 'Kraken khổng lồ với xúc tu, mực độc và pha cuồng nộ.', group: 'combat', icon: '🐙' },
  // D. Kinh Tế & Hải Cảng (14)
  { id: 'port-dock', name: 'Cập cảng', desc: 'Áp sát bến cảng bất kỳ và nhấn E để mở giao diện cảng.', group: 'econ', icon: '⚓' },
  { id: 'port-markets', name: '8 mặt hàng giao thương', desc: 'Vải, gia vị, ngọc trai, quặng, đá băng, cổ vật, rượu, dược thảo.', group: 'econ', icon: '📊' },
  { id: 'port-prices', name: 'Giá động', desc: 'Giá mua bán biến động theo thời gian, tồn kho và vùng.', group: 'econ', icon: '💹' },
  { id: 'port-demand', name: 'Hàng đặc sản & khan hiếm', desc: 'Cảng bán rẻ đặc sản địa phương và trả giá cao cho hàng cần.', group: 'econ', icon: '🏷️' },
  { id: 'port-trade', name: 'Mua bán từng món', desc: 'Mua/bán từng đơn vị hoặc bán nhanh toàn bộ hàng.', group: 'econ', icon: '🔁' },
  { id: 'port-stock', name: 'Kho cảng giới hạn', desc: 'Mỗi cảng chỉ có lượng hàng nhất định, bán hết sẽ khan.', group: 'econ', icon: '🏪' },
  { id: 'port-shipyard', name: 'Xưởng đóng tàu', desc: 'Nâng cấp thân, buồm, pháo, khoang tại xưởng.', group: 'econ', icon: '🛠️' },
  { id: 'port-crew', name: 'Quán rượu tuyển thủy thủ', desc: 'Thuê thêm thủy thủ tối đa 6 người.', group: 'econ', icon: '🍺' },
  { id: 'port-provisions', name: 'Lương thực & gỗ', desc: 'Mua lương thực, gỗ sửa tàu tại cảng.', group: 'econ', icon: '🍞' },
  { id: 'port-wages', name: 'Lương & bữa ăn hằng ngày', desc: 'Mỗi bình minh trả lương, trừ lương thực; thiếu sẽ mất tinh thần.', group: 'econ', icon: '🪙' },
  { id: 'econ-ledger', name: 'Sổ thu chi', desc: 'Ghi lại tổng chi mua hàng và tổng thu bán hàng.', group: 'econ', icon: '📒' },
  { id: 'econ-loot', name: 'Rương trôi & chiến lợi phẩm', desc: 'Tự động vớt gỗ, vàng, lương thực và hàng hóa trôi nổi.', group: 'econ', icon: '🎁' },
  { id: 'econ-gold', name: 'Kho báu & kỷ lục vàng', desc: 'Tích lũy vàng, phá kỷ lục tài sản mỗi hành trình.', group: 'econ', icon: '🏆' },
  { id: 'econ-blackmarket', name: 'Nộp phạt xóa truy nã', desc: 'Trả vàng tại cảng để xóa sao truy nã và đuổi thợ săn.', group: 'econ', icon: '⚖️' },
  // E. Khám Phá & Nhiệm Vụ (18)
  { id: 'relic-six', name: '6 cổ vật huyền thoại', desc: 'Sáu cổ vật rải khắp quần đảo, mở sức mạnh và kết thúc.', group: 'explore', icon: '🏺' },
  { id: 'relic-compass', name: 'La Bàn Hải Tặc', desc: 'Ở Đền Cổ Tích: chỉ hướng kho báu và +10% vàng chiến lợi phẩm.', group: 'explore', icon: '🧭' },
  { id: 'relic-stormdrum', name: 'Trống Sấm', desc: 'Ở Đảo Băng Giá: mở khóa kỹ năng Bão Đạn (Q).', group: 'explore', icon: '🥁' },
  { id: 'relic-sunstone', name: 'Đá Mặt Trời', desc: 'Ở Đảo Hỏa Sơn: giảm sát thương nhiệt, sét và bão.', group: 'explore', icon: '☀️' },
  { id: 'relic-trident', name: 'Đinh Ba Biển Cả', desc: 'Ở Vịnh Sương Mù: mở khóa Xoáy Nước (T) và +15% sát thương.', group: 'explore', icon: '🔱' },
  { id: 'relic-pearl', name: 'Ngọc Long Vương', desc: 'Ở Đảo Trăng Vàng (ban đêm): +30% sát thương vào Kraken.', group: 'explore', icon: '🫧' },
  { id: 'relic-lantern', name: 'Đèn Hồn Ma', desc: 'Ở Mũi Hải Đăng: mở toàn bộ hải đồ, +15 tinh thần thủy thủ.', group: 'explore', icon: '🏮' },
  { id: 'quest-main', name: 'Nhiệm vụ chính 5 chương', desc: '5 chương dẫn dắt từ tay lái mới tới huyền thoại biển cả.', group: 'explore', icon: '📜' },
  { id: 'quest-side', name: 'Nhiệm vụ phụ', desc: 'Thương lộ, Săn cá, Dẹp cướp tự hoàn thành khi đủ điều kiện.', group: 'explore', icon: '📌' },
  { id: 'quest-bountyboard', name: 'Bảng treo thưởng', desc: '3 nhiệm vụ ngắn thay mới liên tục, nhận ở bảng nhiệm vụ trong cảng.', group: 'explore', icon: '📋' },
  { id: 'quest-rumors', name: 'Tin đồn quán rượu', desc: 'Hỏi chủ quán để nhận gợi ý về cổ vật, kho báu và Kraken.', group: 'explore', icon: '🍻' },
  { id: 'dig-treasure', name: 'Đào kho báu', desc: 'Đến dấu X trên biển và nhấn E để đào 8 kho báu.', group: 'explore', icon: '⛏️' },
  { id: 'explore-discovery', name: 'Thưởng khám phá', desc: 'Lần đầu tới đảo mới nhận +25 XP và đánh dấu hải đồ.', group: 'explore', icon: '🌟' },
  { id: 'fish-minigame', name: 'Câu cá hai nhịp', desc: 'Chờ cá cắn, nhấn E giật cần rồi canh vạch xanh.', group: 'explore', icon: '🎣' },
  { id: 'fish-species', name: 'Sổ 12 loài cá', desc: 'Ghi lại mọi loài cá đã câu vào nhật ký.', group: 'explore', icon: '🐟' },
  { id: 'fish-record', name: 'Kỷ lục cân nặng', desc: 'Mỗi loài lưu con cá nặng nhất từng bắt.', group: 'explore', icon: '⚖️' },
  { id: 'fish-conditions', name: 'Cá theo điều kiện', desc: 'Một số loài chỉ xuất hiện theo vùng, ban đêm hoặc thời tiết.', group: 'explore', icon: '🌦️' },
  { id: 'night-moon', name: 'Nghi lễ Đảo Trăng Vàng', desc: 'Ngọc Long Vương chỉ hiện ra khi màn đêm buông xuống.', group: 'explore', icon: '🌕' },
  // F. Thủy Thủ & Tiến Trình (10)
  { id: 'crew-hire', name: 'Tuyển thủy thủ', desc: 'Thuê thủy thủ tại quán rượu, tối đa 6 người.', group: 'crew', icon: '🧑‍✈️' },
  { id: 'crew-morale', name: 'Tinh thần thủy thủ', desc: 'Tinh thần cao tăng tốc tàu; đói lương, thiếu ăn làm giảm.', group: 'crew', icon: '💪' },
  { id: 'crew-effect', name: 'Thủy thủ tăng sức mạnh', desc: 'Mỗi thủy thủ tăng tốc độ và giảm thời gian nạp pháo.', group: 'crew', icon: '🤝' },
  { id: 'crew-food', name: 'Khẩu phần lương thực', desc: 'Thủy thủ ăn lương thực mỗi ngày; hết lương thực tàu chậm lại.', group: 'crew', icon: '🍲' },
  { id: 'prog-xp', name: 'Kinh nghiệm thuyền trưởng', desc: 'Kiếm XP từ khám phá, chiến đấu, câu cá và nhiệm vụ.', group: 'crew', icon: '⭐' },
  { id: 'prog-levelup', name: 'Lên cấp thuyền trưởng', desc: 'Lên cấp tăng máu tối đa, hồi máu và sát thương.', group: 'crew', icon: '⤴️' },
  { id: 'prog-title', name: 'Danh hiệu thuyền trưởng', desc: 'Tân Binh → Thủy Thủ → Hoa Tiêu → Thuyền Trưởng → Huyền Thoại.', group: 'crew', icon: '👑' },
  { id: 'boss-pirate', name: 'Thuyền Trưởng Bóng Đêm', desc: 'Hạ trùm hải tặc canh giữ Hang Hắc Thạch.', group: 'crew', icon: '☠️' },
  { id: 'ending-legend', name: 'Kết thúc huyền thoại', desc: 'Đánh bại Kraken để nhận xếp hạng S/A/B/C.', group: 'crew', icon: '🏁' },
  { id: 'prog-newgame', name: 'Hành trình mới', desc: 'Bắt đầu lại với độ khó mới, giữ kỷ lục và bách khoa.', group: 'crew', icon: '🔄' },
  // G. Giao Diện, Âm Thanh & Lưu (10)
  { id: 'ui-hud', name: 'HUD đầy đủ', desc: 'Máu, vàng, lương thực, gió, giờ, XP, kỹ năng trên một màn hình.', group: 'ui', icon: '📺' },
  { id: 'ui-minimap', name: 'Bản đồ nhỏ radar', desc: 'La bàn thu nhỏ hiển thị đảo, tàu địch, kho báu và mốc.', group: 'ui', icon: '🧿' },
  { id: 'ui-questtracker', name: 'Nhật ký nhiệm vụ', desc: 'Theo dõi chương truyện chính và tiến độ nhiệm vụ phụ.', group: 'ui', icon: '📖' },
  { id: 'ui-bossbar', name: 'Thanh máu trùm', desc: 'Thanh máu Kraken và trùm hải tặc hiển thị nổi bật.', group: 'ui', icon: '❤️‍🔥' },
  { id: 'ui-toasts', name: 'Thông báo nổi', desc: 'Thông báo phần thưởng, mở khóa tính năng và sự kiện.', group: 'ui', icon: '🔔' },
  { id: 'ui-codex', name: 'Bách khoa 100 tính năng', desc: 'Màn hình tra cứu 100 tính năng theo nhóm và trạng thái mở khóa.', group: 'ui', icon: '📚' },
  { id: 'audio-sfx', name: 'Âm thanh tổng hợp', desc: 'Đại bác, vỡ gỗ, giật cá, tiền xu, sấm sét tạo bằng WebAudio.', group: 'ui', icon: '🔊' },
  { id: 'audio-ambient', name: 'Âm thanh môi trường động', desc: 'Tiếng biển, gió, mưa và giai điệu shanty thay đổi theo tình huống.', group: 'ui', icon: '🌊' },
  { id: 'access-settings', name: 'Trợ năng & cài đặt', desc: 'Tắt rung màn hình, giảm hiệu ứng, chất lượng đồ họa, âm lượng.', group: 'ui', icon: '♿' },
  { id: 'qa-save', name: 'Tự động lưu & chơi tiếp', desc: 'Tự lưu vào localStorage và có nút Chơi tiếp ở menu.', group: 'ui', icon: '💾' },
];

// ---------- Thực thể & kiểu dữ liệu ----------
export type Weather = 'clear' | 'windy' | 'rain' | 'fog' | 'storm';
export const WEATHER_LABEL: Record<Weather, string> = {
  clear: 'Trời quang', windy: 'Gió lớn', rain: 'Mưa rào', fog: 'Sương mù', storm: 'Bão tố',
};
export type Diff = 'easy' | 'normal' | 'hard';
export const DIFF_LABEL: Record<Diff, string> = { easy: 'Thong Thả', normal: 'Hải Tặc', hard: 'Huyền Thoại' };
export type GoodId = 'vai' | 'giavi' | 'ngoc' | 'quang' | 'dabang' | 'covat' | 'ruou' | 'duoc';
export type RelicId = 'compass' | 'stormdrum' | 'sunstone' | 'trident' | 'pearl' | 'lantern';
export type UpgradeKey = 'hull' | 'sail' | 'cannon' | 'cargo';
export type IslandKind = 'port' | 'reef' | 'jungle' | 'pirate' | 'volcano' | 'ice' | 'ruins' | 'lighthouse' | 'moon' | 'desert' | 'mist' | 'lair';
export type EnemyKind = 'pirate' | 'frigate' | 'ghost' | 'hunter' | 'merchant' | 'shark' | 'tentacle' | 'captain';
export type InteractResult = 'port' | 'relic' | 'relicLocked' | 'chest' | 'fishStart' | 'fishHook' | 'fishCatch' | 'fishMiss' | 'board' | 'boardFail' | 'none';

export interface Vec { x: number; y: number }
export interface Island {
  id: string; name: string; kind: IslandKind; x: number; y: number; r: number;
  port: boolean; relic?: RelicId; cheap: GoodId[]; demand: GoodId[]; desc: string;
}
export interface GoodDef { id: GoodId; name: string; base: number; icon: string }
export interface RelicDef { id: RelicId; name: string; icon: string; desc: string; island: string; feature: string }
export interface EnemyDef {
  name: string; hp: number; speed: number; dmg: number; range: number; reload: number; shots: number;
  r: number; hostile: boolean; aggro: number; gold: number; xp: number; color: string;
}
export interface FishDef {
  id: string; name: string; icon: string; rarity: number; weight: number; gold: number;
  minW: number; maxW: number; biomes?: IslandKind[]; night?: boolean; weather?: Weather[];
}
export interface FishSpot { x: number; y: number; biome: IslandKind; name: string }
export interface UpgLevel { gold: number; wood: number }
export interface UpgDef { name: string; icon: string; desc: string; costs: UpgLevel[] }

export const ISLANDS: Island[] = [
  { id: 'binhminh', name: 'Cảng Bình Minh', kind: 'port', x: 950, y: 950, r: 200, port: true, cheap: ['vai', 'ruou'], demand: ['giavi', 'ngoc'], desc: 'Hải cảng quê hương, chợ sầm uất và xưởng đóng tàu.' },
  { id: 'sanho', name: 'Đảo San Hô', kind: 'reef', x: 2000, y: 620, r: 150, port: true, cheap: ['ngoc', 'ruou'], demand: ['quang', 'duoc'], desc: 'Vòng san hô ngọc bích, thiên đường câu cá.' },
  { id: 'rungngoc', name: 'Đảo Rừng Ngọc', kind: 'jungle', x: 3000, y: 1250, r: 175, port: true, cheap: ['duoc', 'vai'], demand: ['quang', 'dabang'], desc: 'Rừng già quanh năm sương phủ, xuất khẩu thảo dược.' },
  { id: 'hacthach', name: 'Hang Hắc Thạch', kind: 'pirate', x: 4250, y: 800, r: 170, port: false, cheap: [], demand: [], desc: 'Sào huyệt hải tặc, Thuyền Trưởng Bóng Đêm đang chờ.' },
  { id: 'hoason', name: 'Đảo Hỏa Sơn', kind: 'volcano', x: 5200, y: 1550, r: 205, port: false, relic: 'sunstone', cheap: [], demand: [], desc: 'Núi lửa gầm gừ, nơi cất giữ Đá Mặt Trời.' },
  { id: 'bangia', name: 'Đảo Băng Giá', kind: 'ice', x: 4950, y: 2750, r: 180, port: true, relic: 'stormdrum', cheap: ['dabang'], demand: ['ruou', 'giavi'], desc: 'Băng đảo vĩnh cửu với tiếng trống vọng trong bão tuyết.' },
  { id: 'dentich', name: 'Đền Cổ Tích', kind: 'ruins', x: 3850, y: 2450, r: 155, port: false, relic: 'compass', cheap: [], demand: [], desc: 'Phế tích cổ đại giấu La Bàn Hải Tặc.' },
  { id: 'haidang', name: 'Mũi Hải Đăng', kind: 'lighthouse', x: 3100, y: 3150, r: 150, port: true, relic: 'lantern', cheap: ['duoc', 'covat'], demand: ['ruou', 'dabang'], desc: 'Ngọn hải đăng soi sáng cả quần đảo.' },
  { id: 'trangvang', name: 'Đảo Trăng Vàng', kind: 'moon', x: 4450, y: 4100, r: 160, port: true, relic: 'pearl', cheap: ['covat'], demand: ['ngoc', 'ruou'], desc: 'Đền thờ mặt trăng chỉ mở cửa khi đêm xuống.' },
  { id: 'xuongrong', name: 'Hoang Mạc Xương Rồng', kind: 'desert', x: 2450, y: 4300, r: 190, port: false, cheap: [], demand: [], desc: 'Cát vàng cháy nắng, nơi chôn giấu kho báu cổ.' },
  { id: 'vinhsuong', name: 'Vịnh Sương Mù', kind: 'mist', x: 1300, y: 3650, r: 165, port: false, relic: 'trident', cheap: [], demand: [], desc: 'Vùng biển ma ám với những con tàu không bóng người.' },
  { id: 'longvuong', name: 'Long Vương Đảo', kind: 'lair', x: 1850, y: 5250, r: 230, port: false, cheap: [], demand: [], desc: 'Hang ổ của Kraken — chặng cuối của huyền thoại.' },
];
export const ISLAND_BY_ID: Record<string, Island> = Object.fromEntries(ISLANDS.map((i) => [i.id, i]));

export const GOODS: GoodDef[] = [
  { id: 'vai', name: 'Vải lụa', base: 45, icon: '🧵' },
  { id: 'giavi', name: 'Gia vị', base: 70, icon: '🌶️' },
  { id: 'ngoc', name: 'Ngọc trai', base: 115, icon: '🫧' },
  { id: 'quang', name: 'Quặng sắt', base: 55, icon: '⛏️' },
  { id: 'dabang', name: 'Đá băng', base: 125, icon: '🧊' },
  { id: 'covat', name: 'Cổ vật', base: 190, icon: '🏺' },
  { id: 'ruou', name: 'Rượu hải tặc', base: 50, icon: '🍺' },
  { id: 'duoc', name: 'Dược thảo', base: 60, icon: '🌿' },
];
export const GOOD_BY_ID: Record<GoodId, GoodDef> = Object.fromEntries(GOODS.map((g) => [g.id, g])) as Record<GoodId, GoodDef>;

export const RELICS: RelicDef[] = [
  { id: 'compass', name: 'La Bàn Hải Tặc', icon: '🧭', desc: 'Chỉ hướng kho báu gần nhất, +10% vàng chiến lợi phẩm.', island: 'dentich', feature: 'relic-compass' },
  { id: 'stormdrum', name: 'Trống Sấm', icon: '🥁', desc: 'Mở khóa Bão Đạn (Q).', island: 'bangia', feature: 'relic-stormdrum' },
  { id: 'sunstone', name: 'Đá Mặt Trời', icon: '☀️', desc: 'Giảm một nửa sát thương nhiệt, sét và phạt thời tiết.', island: 'hoason', feature: 'relic-sunstone' },
  { id: 'trident', name: 'Đinh Ba Biển Cả', icon: '🔱', desc: 'Mở khóa Xoáy Nước (T), +15% sát thương pháo.', island: 'vinhsuong', feature: 'relic-trident' },
  { id: 'pearl', name: 'Ngọc Long Vương', icon: '🫧', desc: '+30% sát thương vào Kraken.', island: 'trangvang', feature: 'relic-pearl' },
  { id: 'lantern', name: 'Đèn Hồn Ma', icon: '🏮', desc: 'Mở toàn bộ hải đồ, +15 tinh thần thủy thủ.', island: 'haidang', feature: 'relic-lantern' },
];
export const RELIC_BY_ID: Record<RelicId, RelicDef> = Object.fromEntries(RELICS.map((r) => [r.id, r])) as Record<RelicId, RelicDef>;

export const UPGRADES: Record<UpgradeKey, UpgDef> = {
  hull: {
    name: 'Thân Tàu', icon: '🛡️', desc: '+24 máu tối đa, +1 giáp mỗi cấp.',
    costs: [{ gold: 140, wood: 4 }, { gold: 250, wood: 7 }, { gold: 400, wood: 11 }, { gold: 600, wood: 15 }, { gold: 850, wood: 20 }],
  },
  sail: {
    name: 'Cánh Buồm', icon: '⛵', desc: '+9% tốc độ và +0.12 độ lái mỗi cấp.',
    costs: [{ gold: 120, wood: 5 }, { gold: 220, wood: 8 }, { gold: 360, wood: 12 }, { gold: 540, wood: 16 }, { gold: 760, wood: 22 }],
  },
  cannon: {
    name: 'Pháo Thuyền', icon: '💥', desc: '+3 sát thương, +14 tầm bắn, -5% hồi pháo; cấp 2 & 4 thêm nòng.',
    costs: [{ gold: 160, wood: 4 }, { gold: 280, wood: 7 }, { gold: 440, wood: 11 }, { gold: 650, wood: 16 }, { gold: 900, wood: 22 }],
  },
  cargo: {
    name: 'Khoang Hàng', icon: '📦', desc: '+10 sức chứa hàng mỗi cấp.',
    costs: [{ gold: 110, wood: 4 }, { gold: 200, wood: 7 }, { gold: 330, wood: 10 }, { gold: 500, wood: 14 }, { gold: 720, wood: 19 }],
  },
};

export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = {
  pirate: { name: 'Tàu Cướp', hp: 70, speed: 155, dmg: 8, range: 310, reload: 1.7, shots: 1, r: 20, hostile: true, aggro: 480, gold: 42, xp: 22, color: '#e0564f' },
  frigate: { name: 'Chiến Thuyền Cướp', hp: 145, speed: 138, dmg: 12, range: 345, reload: 1.9, shots: 2, r: 26, hostile: true, aggro: 520, gold: 88, xp: 38, color: '#c23b6c' },
  ghost: { name: 'Tàu Ma', hp: 95, speed: 150, dmg: 11, range: 330, reload: 1.6, shots: 1, r: 22, hostile: true, aggro: 520, gold: 58, xp: 32, color: '#7be0d6' },
  hunter: { name: 'Tàu Săn Tiền Thưởng', hp: 165, speed: 182, dmg: 14, range: 360, reload: 1.45, shots: 2, r: 24, hostile: true, aggro: 760, gold: 75, xp: 46, color: '#ffb347' },
  merchant: { name: 'Tàu Buôn', hp: 110, speed: 112, dmg: 0, range: 0, reload: 99, shots: 0, r: 24, hostile: false, aggro: 0, gold: 70, xp: 18, color: '#e8c07a' },
  shark: { name: 'Cá Mập', hp: 38, speed: 196, dmg: 9, range: 36, reload: 1.1, shots: 0, r: 14, hostile: true, aggro: 340, gold: 14, xp: 12, color: '#5f8fb8' },
  tentacle: { name: 'Xúc Tu Kraken', hp: 72, speed: 0, dmg: 9, range: 440, reload: 2.6, shots: 1, r: 24, hostile: true, aggro: 480, gold: 0, xp: 10, color: '#7a4fc9' },
  captain: { name: 'Thuyền Trưởng Bóng Đêm', hp: 380, speed: 165, dmg: 17, range: 365, reload: 1.25, shots: 3, r: 32, hostile: true, aggro: 900, gold: 280, xp: 130, color: '#8b3dff' },
};

export const FISH: FishDef[] = [
  { id: 'camu', name: 'Cá Mú', icon: '🐠', rarity: 1, weight: 6, gold: 14, minW: 0.5, maxW: 2.2 },
  { id: 'cahong', name: 'Cá Hồng', icon: '🐟', rarity: 1, weight: 6, gold: 18, minW: 0.6, maxW: 2.8 },
  { id: 'cathu', name: 'Cá Thu', icon: '🐟', rarity: 2, weight: 3.5, gold: 28, minW: 1.2, maxW: 4.5 },
  { id: 'cangu', name: 'Cá Ngừ', icon: '🐟', rarity: 2, weight: 3, gold: 36, minW: 2.5, maxW: 9 },
  { id: 'cakiem', name: 'Cá Kiếm', icon: '🗡️', rarity: 3, weight: 1.6, gold: 62, minW: 8, maxW: 26 },
  { id: 'camapnho', name: 'Cá Mập Nhỏ', icon: '🦈', rarity: 3, weight: 1.4, gold: 58, minW: 5, maxW: 18, biomes: ['reef', 'lair', 'mist'] },
  { id: 'caden', name: 'Cá Đèn', icon: '💡', rarity: 2, weight: 2.2, gold: 40, minW: 0.2, maxW: 1.2, night: true },
  { id: 'cabang', name: 'Cá Băng', icon: '❄️', rarity: 3, weight: 1.8, gold: 68, minW: 1, maxW: 5, biomes: ['ice'] },
  { id: 'cala', name: 'Cá Lửa', icon: '🔥', rarity: 3, weight: 1.8, gold: 72, minW: 1, maxW: 4, biomes: ['volcano'] },
  { id: 'cavang', name: 'Cá Vàng', icon: '🌟', rarity: 4, weight: 0.7, gold: 115, minW: 2, maxW: 6 },
  { id: 'carong', name: 'Cá Rồng', icon: '🐉', rarity: 5, weight: 0.35, gold: 240, minW: 5, maxW: 16, biomes: ['lair', 'mist'] },
  { id: 'cama', name: 'Cá Ma', icon: '👻', rarity: 4, weight: 0.8, gold: 135, minW: 1, maxW: 4, night: true, weather: ['fog', 'storm'], biomes: ['mist'] },
];
export const FISH_BY_ID: Record<string, FishDef> = Object.fromEntries(FISH.map((f) => [f.id, f]));

export const FISH_SPOTS: FishSpot[] = [
  { x: 1330, y: 1140, biome: 'port', name: 'Bến Bình Minh' },
  { x: 2000, y: 960, biome: 'reef', name: 'Vịnh San Hô' },
  { x: 2360, y: 700, biome: 'reef', name: 'Rạn San Hô Đông' },
  { x: 3090, y: 1620, biome: 'jungle', name: 'Vực Rừng Ngọc' },
  { x: 1300, y: 3980, biome: 'mist', name: 'Bến Sương Mù' },
  { x: 5330, y: 2900, biome: 'ice', name: 'Hồ Băng' },
  { x: 5300, y: 1900, biome: 'volcano', name: 'Vũng Lửa' },
  { x: 4740, y: 4380, biome: 'moon', name: 'Bến Trăng' },
  { x: 1520, y: 5560, biome: 'lair', name: 'Vực Long Vương' },
  { x: 3450, y: 3450, biome: 'lighthouse', name: 'Chân Hải Đăng' },
];

export interface FlowZone { x: number; y: number; rx: number; ry: number; vx: number; vy: number }
export const CURRENTS: FlowZone[] = [
  { x: 2100, y: 1500, rx: 560, ry: 240, vx: 115, vy: 0 },
  { x: 3800, y: 3250, rx: 620, ry: 260, vx: -95, vy: -105 },
  { x: 1250, y: 4850, rx: 520, ry: 250, vx: 100, vy: -125 },
];
export const WHIRLPOOLS: { x: number; y: number; r: number }[] = [
  { x: 2620, y: 2280, r: 190 }, { x: 5050, y: 3500, r: 175 },
  { x: 700, y: 2680, r: 165 }, { x: 3650, y: 4780, r: 180 },
];
export interface RockDef { x: number; y: number; r: number; kind: 'rock' | 'iceberg' | 'lava' }
export const ROCKS: RockDef[] = [
  { x: 1770, y: 520, r: 26, kind: 'rock' }, { x: 2250, y: 900, r: 22, kind: 'rock' }, { x: 2780, y: 1400, r: 24, kind: 'rock' },
  { x: 4060, y: 1080, r: 26, kind: 'rock' }, { x: 4520, y: 1020, r: 28, kind: 'rock' }, { x: 3650, y: 2720, r: 24, kind: 'rock' },
  { x: 3480, y: 3330, r: 22, kind: 'rock' }, { x: 2700, y: 4120, r: 26, kind: 'rock' }, { x: 2200, y: 4560, r: 24, kind: 'rock' },
  { x: 4620, y: 2950, r: 26, kind: 'iceberg' }, { x: 5240, y: 2620, r: 30, kind: 'iceberg' }, { x: 4740, y: 2470, r: 22, kind: 'iceberg' },
  { x: 5420, y: 1830, r: 28, kind: 'lava' }, { x: 4900, y: 1690, r: 24, kind: 'lava' },
  { x: 1100, y: 3400, r: 24, kind: 'rock' }, { x: 2130, y: 5450, r: 26, kind: 'rock' },
];
export interface ChestDef { x: number; y: number; gold: number; good: GoodId; qty: number }
export const CHESTS: ChestDef[] = [
  { x: 1520, y: 1660, gold: 120, good: 'covat', qty: 1 },
  { x: 2940, y: 470, gold: 95, good: 'ngoc', qty: 2 },
  { x: 4660, y: 1930, gold: 165, good: 'dabang', qty: 2 },
  { x: 3420, y: 1680, gold: 105, good: 'giavi', qty: 2 },
  { x: 4280, y: 3260, gold: 135, good: 'covat', qty: 1 },
  { x: 2880, y: 4800, gold: 155, good: 'quang', qty: 3 },
  { x: 820, y: 4200, gold: 115, good: 'duoc', qty: 2 },
  { x: 5540, y: 4360, gold: 210, good: 'ngoc', qty: 2 },
];

export const MAIN_QUESTS: { title: string; desc: string; gold: number; xp: number }[] = [
  { title: 'Khởi Hành', desc: 'Khám phá 3 hòn đảo', gold: 100, xp: 60 },
  { title: 'Hai Cổ Vật', desc: 'Thu thập 2 cổ vật huyền thoại', gold: 150, xp: 100 },
  { title: 'Ngọn Hải Đăng', desc: 'Lấy Đèn Hồn Ma ở Mũi Hải Đăng', gold: 100, xp: 120 },
  { title: 'Dẹp Loạn', desc: 'Đánh chìm 8 tàu địch', gold: 200, xp: 150 },
  { title: 'Long Vương', desc: 'Đánh bại Kraken ở Long Vương Đảo', gold: 0, xp: 0 },
];
export const TITLES = ['Tân Binh', 'Thủy Thủ', 'Hoa Tiêu', 'Thuyền Phó', 'Thuyền Trưởng', 'Hải Vương', 'Huyền Thoại Biển Cả'];

// ---------- Trạng thái trò chơi ----------
export interface Enemy {
  id: number; kind: EnemyKind; x: number; y: number; heading: number; speed: number; hp: number; maxHp: number;
  r: number; fireCd: number; meleeCd: number; provoked: boolean; patrolT: number; strafe: number; orbit: number; age: number;
}
export interface Projectile { x: number; y: number; vx: number; vy: number; dmg: number; life: number; from: 'player' | 'enemy'; kind: 'ball' | 'ink'; r: number }
export interface FloatItem { id: number; x: number; y: number; kind: 'wood' | 'gold' | 'food' | 'cargo'; amount: number; good?: GoodId; active: boolean; respawn: number; phase: number }
export interface Chest { x: number; y: number; gold: number; good: GoodId; qty: number; opened: boolean }
export interface FishingState { phase: 'wait' | 'hook' | 'reel'; t: number; fishId: string; spotX: number; spotY: number; zc: number; zm: number; dir: number }
export interface Bounty { id: number; type: 'pirate' | 'fish' | 'discover' | 'treasure' | 'trade'; need: number; prog: number; gold: number; xp: number; label: string }
export interface SideQuest { id: string; name: string; desc: string; need: number; gold: number; wood: number; xp: number; done: boolean }
export interface Kraken { hp: number; maxHp: number; phase: number; t: number; tentT: number; inkT: number }
export interface Maelstrom { x: number; y: number; t: number; max: number }
export interface GameEvent {
  t: string; x?: number; y?: number; id?: string; name?: string; level?: number; text?: string;
  value?: number; kind?: string; good?: string; amount?: number; icon?: string; q?: number;
}
export interface Input { throttle: number; turn: number; anchor?: boolean; boost?: boolean }
export interface Counters {
  kills: number; shipsSunk: number; pirateKills: number; merchantSunk: number; discovered: number;
  fishCaught: number; treasures: number; tradeSpent: number; tradeRevenue: number; questsDone: number; goldEarned: number;
}
export interface HS {
  ver: number; seed: number; rng: number; diff: Diff; daily: boolean; dailyKey: string; runId?: number;
  t: number; hour: number; night: boolean; weather: Weather; weatherT: number; windDir: number; windPower: number; lightningT: number;
  phase: 'playing' | 'dead' | 'win';
  x: number; y: number; heading: number; speed: number;
  hp: number; level: number; xp: number;
  gold: number; wood: number; food: number; cargo: Record<GoodId, number>;
  upgrades: Record<UpgradeKey, number>;
  crew: number; morale: number;
  relics: RelicId[];
  discovered: Record<string, boolean>; explored: boolean[]; mapRevealed: boolean;
  enemies: Enemy[]; projectiles: Projectile[]; chests: Chest[]; floats: FloatItem[];
  stock: Record<string, Record<GoodId, number>>;
  fish: Record<string, { count: number; best: number }>; fishing: FishingState | null;
  bounties: Bounty[]; sideQuests: SideQuest[];
  mainIdx: number;
  counters: Counters;
  bountyStars: number; bountyHunterT: number;
  reload: number; qCd: number; rCd: number; tCd: number; ramCd: number;
  boostT: number; boostCd: number; anchorT: number; heatTick: number;
  kraken: Kraken | null; krakenDefeated: boolean;
  maelstrom: Maelstrom | null;
  rockCd?: number; revealT?: number; hintT?: number;
  spawnT: number; merchantT: number; captainSpawned: boolean; captainDead: boolean;
  nextId: number; whirlLoot: boolean[];
  codex: Record<string, number>; events: GameEvent[];
}
export interface CreateOpts { seed?: number; diff?: Diff; daily?: boolean; dailyKey?: string; runId?: number }

const DIFF_HP: Record<Diff, number> = { easy: 0.8, normal: 1, hard: 1.3 };
const DIFF_DMG: Record<Diff, number> = { easy: 0.75, normal: 1, hard: 1.25 };
const DIFF_LOOT: Record<Diff, number> = { easy: 1.15, normal: 1, hard: 0.85 };
export const diffEnemyHp = (s: { diff: Diff }) => DIFF_HP[s.diff];
export const diffEnemyDmg = (s: { diff: Diff }) => DIFF_DMG[s.diff];
export const diffLoot = (s: { diff: Diff }) => DIFF_LOOT[s.diff];
export function diffStartGold(diff: Diff): number { return diff === 'easy' ? 360 : diff === 'hard' ? 170 : 260; }

export function unlock(s: HS, id: string): void {
  if (!s.codex[id]) {
    s.codex[id] = 1;
    s.events.push({ t: 'feature', id });
  }
}
export function featuresUnlocked(s: HS): number { return Object.keys(s.codex).length; }
export function hasRelic(s: HS, id: RelicId): boolean { return s.relics.includes(id); }

export function shipMaxHp(s: HS): number { return 120 + 24 * s.upgrades.hull + 10 * (s.level - 1); }
export function armorOf(s: HS): number { return s.upgrades.hull; }
export function cargoCapOf(s: HS): number { return 30 + 10 * s.upgrades.cargo; }
export function cargoUsed(s: HS): number { return GOODS.reduce((n, g) => n + (s.cargo[g.id] ?? 0), 0); }
export function cannonDmgOf(s: HS): number {
  return (12 + 3 * s.upgrades.cannon + 0.5 * (s.level - 1)) * (hasRelic(s, 'trident') ? 1.15 : 1);
}
export function cannonRangeOf(s: HS): number { return 360 + 14 * s.upgrades.cannon; }
export function shotsPerSide(s: HS): number { return 2 + Math.floor(s.upgrades.cannon / 2); }
export function reloadTimeOf(s: HS): number {
  const base = 1.15 * Math.pow(0.95, s.upgrades.cannon) * (1 - 0.025 * s.crew) * (s.food <= 0 ? 1.25 : 1);
  return Math.max(0.38, base);
}
export function xpNeed(level: number): number { return 60 + (level - 1) * 55; }
export function titleOf(s: HS): string { return TITLES[clamp(s.level - 1, 0, TITLES.length - 1)]; }
export function isPortIsland(id: string): boolean { return !!ISLAND_BY_ID[id]?.port; }
export function currentAt(x: number, y: number): FlowZone | null {
  for (const c of CURRENTS) {
    const dx = (x - c.x) / c.rx, dy = (y - c.y) / c.ry;
    if (dx * dx + dy * dy < 1) return c;
  }
  return null;
}
export function gameScore(s: HS): number {
  return Math.round(
    s.gold + s.relics.length * 180 + s.counters.discovered * 40 + s.counters.shipsSunk * 15 +
    s.counters.fishCaught * 8 + s.counters.treasures * 30 + s.mainIdx * 50 + s.level * 30 +
    (s.krakenDefeated ? 500 : 0) + (s.phase === 'win' ? 300 : 0),
  );
}
export function legendRank(s: HS): 'S' | 'A' | 'B' | 'C' {
  const sc = gameScore(s);
  return sc >= 3200 ? 'S' : sc >= 2400 ? 'A' : sc >= 1600 ? 'B' : 'C';
}

export function makeBounty(s: HS): Bounty {
  const types: Bounty['type'][] = ['pirate', 'fish', 'discover', 'treasure', 'trade'];
  const type = types[rint(s, 0, types.length - 1)];
  const id = s.nextId++;
  if (type === 'pirate') {
    const need = rint(s, 2, 3);
    return { id, type, need, prog: 0, gold: 80 + need * 22, xp: 45 + need * 8, label: `Đánh chìm ${need} tàu hải tặc` };
  }
  if (type === 'fish') {
    const need = rint(s, 1, 2);
    return { id, type, need, prog: 0, gold: 55 + need * 25, xp: 35 + need * 10, label: `Câu ${need} con cá` };
  }
  if (type === 'discover') {
    const need = rint(s, 1, 2);
    return { id, type, need, prog: 0, gold: 65 + need * 25, xp: 40 + need * 10, label: `Khám phá ${need} hòn đảo mới` };
  }
  if (type === 'treasure') {
    return { id, type, need: 1, prog: 0, gold: 120, xp: 70, label: 'Đào 1 kho báu giấu kín' };
  }
  const need = rint(s, 2, 3);
  return { id, type, need, prog: 0, gold: 60 + need * 20, xp: 35 + need * 8, label: `Bán ${need} đơn vị hàng cho cảng` };
}

export function createGame(opts: CreateOpts = {}): HS {
  const dailyKey = opts.daily ? (opts.dailyKey ?? dateKey()) : '';
  const seed = (opts.seed ?? (opts.daily ? dailySeedFor(dailyKey) : Math.floor(Math.random() * 900000000) + 1)) >>> 0 || 1;
  const diff = opts.diff ?? 'normal';
  const home = ISLAND_BY_ID.binhminh;
  const startX = home.x + home.r + 62;
  const startY = home.y + 14;
  const stock: Record<string, Record<GoodId, number>> = {};
  const tmp: { rng: number } = { rng: seed };
  for (const isl of ISLANDS) {
    if (!isl.port) continue;
    const m = {} as Record<GoodId, number>;
    for (const g of GOODS) {
      const base = isl.cheap.includes(g.id) ? 22 : isl.demand.includes(g.id) ? 4 : 12;
      m[g.id] = Math.max(0, base + rint(tmp, -2, 5));
    }
    stock[isl.id] = m;
  }
  const floats: FloatItem[] = [];
  const s: HS = {
    ver: SAVE_VERSION, seed, rng: seed, diff, daily: !!opts.daily, dailyKey, runId: opts.runId ?? 0,
    t: 0, hour: 8, night: false, weather: 'clear', weatherT: 70, windDir: -0.5, windPower: 0.55, lightningT: 3,
    phase: 'playing',
    x: startX, y: startY, heading: Math.PI, speed: 0,
    hp: 120, level: 1, xp: 0,
    gold: diffStartGold(diff), wood: 12, food: 24, cargo: { vai: 0, giavi: 0, ngoc: 0, quang: 0, dabang: 0, covat: 0, ruou: 0, duoc: 0 },
    upgrades: { hull: 0, sail: 0, cannon: 0, cargo: 0 },
    crew: 2, morale: 72,
    relics: [],
    discovered: {}, explored: new Array(GRID_N * GRID_N).fill(false), mapRevealed: false,
    enemies: [], projectiles: [],
    chests: CHESTS.map((c) => ({ ...c, opened: false })),
    floats,
    stock,
    fish: {}, fishing: null,
    bounties: [], sideQuests: [
      { id: 'trade', name: 'Thương Lộ', desc: 'Kiếm 300 vàng lợi nhuận giao thương', need: 300, gold: 150, wood: 0, xp: 80, done: false },
      { id: 'fish', name: 'Săn Cá', desc: 'Câu 5 con cá', need: 5, gold: 100, wood: 6, xp: 60, done: false },
      { id: 'pirate', name: 'Dẹp Cướp', desc: 'Đánh chìm 6 tàu hải tặc', need: 6, gold: 200, wood: 0, xp: 120, done: false },
    ],
    mainIdx: 0,
    counters: { kills: 0, shipsSunk: 0, pirateKills: 0, merchantSunk: 0, discovered: 0, fishCaught: 0, treasures: 0, tradeSpent: 0, tradeRevenue: 0, questsDone: 0, goldEarned: 0 },
    bountyStars: 0, bountyHunterT: 8,
    reload: 0, qCd: 0, rCd: 0, tCd: 0, ramCd: 0,
    boostT: 0, boostCd: 0, anchorT: 0, heatTick: 0,
    kraken: null, krakenDefeated: false,
    maelstrom: null,
    spawnT: 4, merchantT: 14, captainSpawned: false, captainDead: false,
    nextId: 1,
    whirlLoot: WHIRLPOOLS.map(() => false),
    codex: {}, events: [],
  };
  for (let i = 0; i < 3; i++) s.bounties.push(makeBounty(s));
  // Vật trôi nổi ban đầu quanh các đảo
  for (let i = 0; i < 16; i++) {
    const isl = ISLANDS[Math.floor(nextRng(s) * ISLANDS.length)];
    const a = nextRng(s) * TAU, d = isl.r + 120 + nextRng(s) * 260;
    const kindRoll = nextRng(s);
    const kind: FloatItem['kind'] = kindRoll < 0.34 ? 'wood' : kindRoll < 0.62 ? 'gold' : kindRoll < 0.82 ? 'food' : 'cargo';
    const good = GOODS[Math.floor(nextRng(s) * GOODS.length)].id;
    floats.push({
      id: s.nextId++, x: clamp(isl.x + Math.cos(a) * d, 80, WORLD - 80), y: clamp(isl.y + Math.sin(a) * d, 80, WORLD - 80),
      kind, amount: kind === 'wood' ? 2 + Math.floor(nextRng(s) * 3) : kind === 'gold' ? 15 + Math.floor(nextRng(s) * 35) : kind === 'food' ? 2 + Math.floor(nextRng(s) * 3) : 1,
      good, active: true, respawn: 0, phase: nextRng(s) * TAU,
    });
  }
  for (const f of ['world-open', 'world-biomes', 'world-fog', 'world-seed', 'world-compass', 'world-wind', 'world-daynight', 'crew-effect']) {
    unlock(s, f);
  }
  refreshQuests(s);
  return s;
}

// ---------- Thị trường & cảng ----------
export interface MarketRow { id: GoodId; name: string; icon: string; buy: number; sell: number; stock: number; tag: 'cheap' | 'demand' | ''; owned: number }
function hashStr(t: string): number {
  let h = 0;
  for (let i = 0; i < t.length; i++) h = (Math.imul(h, 31) + t.charCodeAt(i)) | 0;
  return (h >>> 0) / 4294967295;
}
export function goodPrice(s: HS, islandId: string, goodId: GoodId): { buy: number; sell: number; tag: 'cheap' | 'demand' | '' } {
  const isl = ISLAND_BY_ID[islandId];
  const g = GOOD_BY_ID[goodId];
  if (!isl || !g) return { buy: 1, sell: 1, tag: '' };
  const cheap = isl.cheap.includes(goodId);
  const demand = isl.demand.includes(goodId);
  const factor = cheap ? 0.72 : demand ? 1.38 : 1;
  const fluct = 1 + 0.07 * Math.sin(s.t * 0.03 + hashStr(islandId + goodId) * TAU);
  const st = s.stock[islandId]?.[goodId] ?? 0;
  const scarcity = st <= 0 ? 1.32 : st < 4 ? 1.12 : st > 16 ? 0.92 : 1;
  const mid = g.base * factor * fluct * scarcity;
  return { buy: Math.max(1, Math.round(mid * 1.08)), sell: Math.max(1, Math.round(mid * 0.9)), tag: cheap ? 'cheap' : demand ? 'demand' : '' };
}
export function marketRows(s: HS, islandId: string): MarketRow[] {
  return GOODS.map((g) => {
    const p = goodPrice(s, islandId, g.id);
    return { id: g.id, name: g.name, icon: g.icon, buy: p.buy, sell: p.sell, stock: s.stock[islandId]?.[g.id] ?? 0, tag: p.tag, owned: s.cargo[g.id] };
  });
}
export function buyGood(s: HS, islandId: string, goodId: GoodId, qty = 1): boolean {
  if (s.phase !== 'playing' || qty <= 0) return false;
  const p = goodPrice(s, islandId, goodId);
  const stock = s.stock[islandId]?.[goodId] ?? 0;
  const cost = p.buy * qty;
  if (stock < qty) { s.events.push({ t: 'noStock' }); return false; }
  if (cargoUsed(s) + qty > cargoCapOf(s)) { s.events.push({ t: 'cargoFull' }); return false; }
  if (s.gold < cost) { s.events.push({ t: 'noGold' }); return false; }
  s.gold -= cost;
  s.cargo[goodId] += qty;
  s.stock[islandId][goodId] -= qty;
  s.counters.tradeSpent += cost;
  if (p.tag === 'cheap' || p.tag === 'demand') unlock(s, 'port-demand');
  unlock(s, 'port-trade'); unlock(s, 'port-stock'); unlock(s, 'econ-ledger');
  s.events.push({ t: 'buy', good: goodId, amount: qty, value: cost });
  return true;
}
export function sellGood(s: HS, islandId: string, goodId: GoodId, qty = 1): boolean {
  if (s.phase !== 'playing' || qty <= 0) return false;
  const owned = s.cargo[goodId] ?? 0;
  if (owned < qty) return false;
  const p = goodPrice(s, islandId, goodId);
  const rev = p.sell * qty;
  s.cargo[goodId] -= qty;
  s.gold += rev;
  s.stock[islandId][goodId] += qty;
  s.counters.tradeRevenue += rev;
  s.counters.goldEarned += rev;
  if (p.tag === 'cheap' || p.tag === 'demand') unlock(s, 'port-demand');
  unlock(s, 'port-trade'); unlock(s, 'econ-ledger');
  if (s.gold >= 500) unlock(s, 'econ-gold');
  for (const b of s.bounties) if (b.type === 'trade') b.prog = Math.min(b.need, b.prog + qty);
  s.events.push({ t: 'sell', good: goodId, amount: qty, value: rev });
  return true;
}
export function sellAllGoods(s: HS, islandId: string): number {
  let total = 0;
  for (const g of GOODS) {
    const q = s.cargo[g.id] ?? 0;
    if (q > 0) {
      const p = goodPrice(s, islandId, g.id);
      if (sellGood(s, islandId, g.id, q)) total += p.sell * q;
    }
  }
  return total;
}
export function buyProvision(s: HS, kind: 'food' | 'wood', qty = 1): boolean {
  if (s.phase !== 'playing' || qty <= 0) return false;
  const cost = (kind === 'food' ? 6 : 9) * qty;
  if (s.gold < cost) { s.events.push({ t: 'noGold' }); return false; }
  s.gold -= cost;
  if (kind === 'food') s.food += qty; else s.wood += qty;
  unlock(s, 'port-provisions');
  s.events.push({ t: 'provision', kind, amount: qty });
  return true;
}
export function repairAtPort(s: HS): boolean {
  const maxHp = shipMaxHp(s);
  const need = Math.min(25, maxHp - s.hp);
  if (need <= 0) return false;
  const woodNeed = Math.max(1, Math.ceil(need / 12));
  const goldNeed = Math.ceil(need * 0.8);
  if (s.wood < woodNeed || s.gold < goldNeed) { s.events.push({ t: 'noMaterial' }); return false; }
  s.wood -= woodNeed;
  s.gold -= goldNeed;
  s.hp = Math.min(maxHp, s.hp + need);
  unlock(s, 'ship-repair');
  s.events.push({ t: 'repair', value: need });
  return true;
}
export function upgradeLevel(s: HS, key: UpgradeKey): number { return s.upgrades[key]; }
export function upgradeCost(s: HS, key: UpgradeKey): UpgLevel | null {
  const lv = s.upgrades[key];
  return lv >= 5 ? null : UPGRADES[key].costs[lv];
}
export function upgradeShip(s: HS, key: UpgradeKey): boolean {
  if (s.phase !== 'playing') return false;
  const cost = upgradeCost(s, key);
  if (!cost) return false;
  if (s.gold < cost.gold || s.wood < cost.wood) {
    s.events.push({ t: s.gold < cost.gold ? 'noGold' : 'noMaterial' });
    return false;
  }
  s.gold -= cost.gold;
  s.wood -= cost.wood;
  s.upgrades[key]++;
  if (key === 'hull') s.hp = Math.min(shipMaxHp(s), s.hp + 24);
  unlock(s, key === 'hull' ? 'ship-hull' : key === 'sail' ? 'ship-sails' : key === 'cannon' ? 'ship-cannons' : 'ship-cargo');
  unlock(s, 'ship-visual'); unlock(s, 'port-shipyard');
  s.events.push({ t: 'upgrade', kind: key, level: s.upgrades[key] });
  return true;
}
export function hireCrew(s: HS): boolean {
  if (s.phase !== 'playing') return false;
  if (s.crew >= 6) { s.events.push({ t: 'crewFull' }); return false; }
  if (s.gold < 28) { s.events.push({ t: 'noGold' }); return false; }
  s.gold -= 28;
  s.crew++;
  s.morale = Math.min(100, s.morale + 4);
  unlock(s, 'crew-hire'); unlock(s, 'port-crew');
  s.events.push({ t: 'crew', value: s.crew });
  return true;
}
export function payBounty(s: HS): boolean {
  if (s.bountyStars <= 0) return false;
  const cost = Math.ceil(s.bountyStars) * 60;
  if (s.gold < cost) { s.events.push({ t: 'noGold' }); return false; }
  s.gold -= cost;
  s.bountyStars = 0;
  unlock(s, 'econ-blackmarket');
  s.events.push({ t: 'bountyClear', value: cost });
  return true;
}
export function getRumor(s: HS): string {
  const missing = RELICS.filter((r) => !hasRelic(s, r.id));
  if (missing.length) {
    const r = missing[0];
    const isl = ISLAND_BY_ID[r.island];
    if (r.id === 'pearl') return `Tin đồn: ${r.name} chỉ xuất hiện ở ${isl.name} khi màn đêm buông xuống (19:00–05:00).`;
    return `Tin đồn: ${r.name} đang được giấu ở ${isl.name}. Hãy cập bến gần đảo và nhấn E để khám phá.`;
  }
  const chest = s.chests.find((c) => !c.opened);
  if (chest) {
    const near = ISLANDS.slice().sort((a, b) => dist(chest.x, chest.y, a.x, a.y) - dist(chest.x, chest.y, b.x, b.y))[0];
    return `Tin đồn: có dấu X kho báu gần ${near.name}. La Bàn Hải Tặc sẽ chỉ đúng hướng.`;
  }
  if (!s.krakenDefeated) return 'Tin đồn: Kraken đang ngủ ở Long Vương Đảo. Cần ít nhất 4 cổ vật mới đánh thức được nó.';
  return 'Tin đồn: cả đại dương đang kể tên bạn — Huyền Thoại Biển Cả!';
}

// ---------- Nhiệm vụ & treo thưởng ----------
export function mainProgress(s: HS): { cur: number; need: number } {
  switch (s.mainIdx) {
    case 0: return { cur: Math.min(3, s.counters.discovered), need: 3 };
    case 1: return { cur: Math.min(2, s.relics.length), need: 2 };
    case 2: return { cur: hasRelic(s, 'lantern') ? 1 : 0, need: 1 };
    case 3: return { cur: Math.min(8, s.counters.shipsSunk), need: 8 };
    case 4: return { cur: s.krakenDefeated ? 1 : 0, need: 1 };
    default: return { cur: 1, need: 1 };
  }
}
function mainCheck(s: HS, i: number): boolean {
  if (i === 0) return s.counters.discovered >= 3;
  if (i === 1) return s.relics.length >= 2;
  if (i === 2) return hasRelic(s, 'lantern');
  if (i === 3) return s.counters.shipsSunk >= 8;
  if (i === 4) return s.krakenDefeated;
  return false;
}
export function sideProgress(s: HS, id: string): number {
  if (id === 'trade') return Math.max(0, s.counters.tradeRevenue - s.counters.tradeSpent);
  if (id === 'fish') return s.counters.fishCaught;
  if (id === 'pirate') return s.counters.pirateKills;
  return 0;
}
export function addXp(s: HS, n: number): void {
  if (n <= 0) return;
  s.xp += n;
  unlock(s, 'prog-xp');
  while (s.xp >= xpNeed(s.level)) {
    s.xp -= xpNeed(s.level);
    s.level++;
    s.hp = Math.min(shipMaxHp(s), s.hp + Math.round(shipMaxHp(s) * 0.3));
    unlock(s, 'prog-levelup'); unlock(s, 'prog-title');
    s.events.push({ t: 'levelup', level: s.level });
  }
}
export function refreshQuests(s: HS): void {
  let guard = 0;
  while (s.mainIdx < MAIN_QUESTS.length && guard++ < 8) {
    const i = s.mainIdx;
    if (!mainCheck(s, i)) break;
    const q = MAIN_QUESTS[i];
    if (q.gold > 0) { s.gold += q.gold; s.counters.goldEarned += q.gold; }
    s.mainIdx++;
    s.counters.questsDone++;
    unlock(s, 'quest-main');
    s.events.push({ t: 'quest', text: `Hoàn thành chương ${i + 1}: ${q.title}`, value: q.gold });
    if (q.xp > 0) addXp(s, q.xp);
    if (s.gold >= 500) unlock(s, 'econ-gold');
  }
  for (const sq of s.sideQuests) {
    if (sq.done) continue;
    if (sideProgress(s, sq.id) >= sq.need) {
      sq.done = true;
      s.gold += sq.gold; s.counters.goldEarned += sq.gold;
      s.wood += sq.wood;
      s.counters.questsDone++;
      unlock(s, 'quest-side');
      s.events.push({ t: 'quest', text: `Nhiệm vụ phụ: ${sq.name}`, value: sq.gold });
      addXp(s, sq.xp);
    }
  }
}
export function claimBounty(s: HS, idx: number): boolean {
  const b = s.bounties[idx];
  if (!b || b.prog < b.need) return false;
  s.gold += b.gold; s.counters.goldEarned += b.gold;
  s.counters.questsDone++;
  unlock(s, 'quest-bountyboard');
  s.events.push({ t: 'quest', text: `Treo thưởng: ${b.label}`, value: b.gold });
  addXp(s, b.xp);
  s.bounties[idx] = makeBounty(s);
  return true;
}
export function serializeState(s: HS): string {
  return JSON.stringify({ ...s, events: [] });
}
export function deserializeState(txt: string): HS | null {
  try {
    const o = JSON.parse(txt) as HS;
    if (!o || o.ver !== SAVE_VERSION || (o.phase !== 'playing' && o.phase !== 'win')) return null;
    if (typeof o.x !== 'number' || typeof o.y !== 'number' || !o.upgrades || !o.cargo || !Array.isArray(o.sideQuests)) return null;
    o.events = [];
    return o;
  } catch {
    return null;
  }
}

// ---------- Hàng đợi sự kiện ----------
function pushEvent(s: HS, e: GameEvent): void {
  if (s.events.length > 48) s.events.splice(0, s.events.length - 47);
  s.events.push(e);
}
export function drainEvents(s: HS): GameEvent[] {
  const out = s.events;
  s.events = [];
  return out;
}

// ---------- Khám phá hải đồ ----------
export function revealAround(s: HS, dt: number): void {
  s.revealT = (s.revealT ?? 0) - dt;
  if (s.revealT > 0) return;
  s.revealT = 0.3;
  if (s.mapRevealed) { s.explored.fill(true); return; }
  const rad = 430 * (s.weather === 'fog' || s.weather === 'storm' ? 0.62 : 1);
  const cx = Math.floor(s.x / GRID), cy = Math.floor(s.y / GRID), span = Math.ceil(rad / GRID);
  for (let gy = Math.max(0, cy - span); gy <= Math.min(GRID_N - 1, cy + span); gy++) {
    for (let gx = Math.max(0, cx - span); gx <= Math.min(GRID_N - 1, cx + span); gx++) {
      if (dist(s.x, s.y, gx * GRID + GRID / 2, gy * GRID + GRID / 2) <= rad) s.explored[gy * GRID_N + gx] = true;
    }
  }
}

// ---------- Sinh tàu địch ----------
function spotFree(x: number, y: number, pad = 70): boolean {
  if (x < 90 || y < 90 || x > WORLD - 90 || y > WORLD - 90) return false;
  for (const isl of ISLANDS) if (dist(x, y, isl.x, isl.y) < isl.r + pad) return false;
  for (const r of ROCKS) if (dist(x, y, r.x, r.y) < r.r + 60) return false;
  return true;
}
export function spawnEnemy(s: HS, kind: EnemyKind, x: number, y: number): Enemy {
  const d = ENEMY_DEFS[kind];
  const hpScale = (d.hostile ? diffEnemyHp(s) : 1) * (1 + 0.05 * (s.level - 1) * (d.hostile ? 1 : 0));
  const e: Enemy = {
    id: s.nextId++, kind, x, y, heading: Math.atan2(s.y - y, s.x - x), speed: d.speed,
    hp: Math.round(d.hp * hpScale), maxHp: Math.round(d.hp * hpScale), r: d.r,
    fireCd: 0.8 + nextRng(s) * d.reload, meleeCd: 0, provoked: false,
    patrolT: nextRng(s) * TAU, strafe: nextRng(s) < 0.5 ? -1 : 1, orbit: 0.55 + nextRng(s) * 0.4, age: 0,
  };
  s.enemies.push(e);
  return e;
}
function spawnAround(s: HS, kind: EnemyKind, minD: number, maxD: number): Enemy | null {
  for (let i = 0; i < 14; i++) {
    const a = nextRng(s) * TAU, d = minD + nextRng(s) * (maxD - minD);
    const x = s.x + Math.cos(a) * d, y = s.y + Math.sin(a) * d;
    if (spotFree(x, y, 90)) return spawnEnemy(s, kind, x, y);
  }
  return null;
}
export function hostileCount(s: HS): number {
  let n = 0;
  for (const e of s.enemies) if (ENEMY_DEFS[e.kind].hostile) n++;
  return n;
}
function pickEnemyKind(s: HS): EnemyKind {
  const r = nextRng(s);
  const dark = s.night || s.weather === 'fog' || s.weather === 'storm';
  if (s.bountyStars >= 2 && r < 0.2) return 'hunter';
  if (dark && r < 0.44) return 'ghost';
  const nearPirate = dist(s.x, s.y, ISLAND_BY_ID.hacthach.x, ISLAND_BY_ID.hacthach.y) < 1300;
  if (nearPirate) return r < 0.56 ? 'pirate' : r < 0.84 ? 'frigate' : 'ghost';
  return r < 0.62 ? 'pirate' : r < 0.84 ? 'frigate' : 'ghost';
}

// ---------- Đạn pháo ----------
export function fireAt(s: HS, angle: number): boolean {
  if (s.phase !== 'playing' || s.reload > 0) return false;
  s.reload = reloadTimeOf(s);
  const n = shotsPerSide(s), dmg = cannonDmgOf(s), spd = 560;
  for (let i = 0; i < n; i++) {
    const off = (i - (n - 1) / 2) * 0.075;
    const a = angle + off;
    s.projectiles.push({ x: s.x + Math.cos(a) * 20, y: s.y + Math.sin(a) * 20, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, life: cannonRangeOf(s) / spd, from: 'player', kind: 'ball', r: 5 });
  }
  unlock(s, 'ctrl-mouse'); unlock(s, 'combat-broadside'); unlock(s, 'combat-projectile');
  pushEvent(s, { t: 'fire' });
  return true;
}
export function nearestEnemy(s: HS, range: number, hostileOnly = true, fromX = s.x, fromY = s.y): Enemy | null {
  let best: Enemy | null = null, bd = range;
  for (const e of s.enemies) {
    if (hostileOnly && !ENEMY_DEFS[e.kind].hostile) continue;
    const d = dist(fromX, fromY, e.x, e.y);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
export function fireAuto(s: HS): boolean {
  const e = nearestEnemy(s, cannonRangeOf(s));
  if (!e) return false;
  const d = dist(s.x, s.y, e.x, e.y), lead = d / 560;
  const tx = e.x + Math.cos(e.heading) * e.speed * lead * 0.5, ty = e.y + Math.sin(e.heading) * e.speed * lead * 0.5;
  const ok = fireAt(s, Math.atan2(ty - s.y, tx - s.x));
  if (ok) unlock(s, 'ctrl-autotarget');
  return ok;
}
export function useBarrage(s: HS): boolean {
  if (s.phase !== 'playing' || !hasRelic(s, 'stormdrum') || s.qCd > 0) return false;
  const dmg = cannonDmgOf(s) * 0.95, spd = 500;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + nextRng(s) * 0.2;
    s.projectiles.push({ x: s.x + Math.cos(a) * 16, y: s.y + Math.sin(a) * 16, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, dmg, life: 0.95, from: 'player', kind: 'ball', r: 5 });
  }
  s.qCd = 9;
  unlock(s, 'combat-barrage'); unlock(s, 'combat-skills');
  pushEvent(s, { t: 'skill', name: 'Bão Đạn' });
  return true;
}
export function useWhirl(s: HS): boolean {
  if (s.phase !== 'playing' || !hasRelic(s, 'trident') || s.tCd > 0) return false;
  const target = nearestEnemy(s, 460);
  const wx = target ? target.x : s.x + Math.cos(s.heading) * 150;
  const wy = target ? target.y : s.y + Math.sin(s.heading) * 150;
  s.maelstrom = { x: wx, y: wy, t: 0, max: 4.6 };
  s.tCd = 13;
  unlock(s, 'combat-whirl'); unlock(s, 'combat-skills');
  pushEvent(s, { t: 'skill', name: 'Xoáy Nước' });
  return true;
}
export function useRepair(s: HS): boolean {
  if (s.phase !== 'playing' || s.rCd > 0) return false;
  if (s.wood < 4 || s.gold < 12 || s.hp >= shipMaxHp(s)) { pushEvent(s, { t: 'noMaterial' }); return false; }
  s.wood -= 4; s.gold -= 12;
  const heal = 30 + s.upgrades.hull * 4;
  s.hp = Math.min(shipMaxHp(s), s.hp + heal);
  s.rCd = 14;
  unlock(s, 'combat-repair'); unlock(s, 'combat-skills');
  pushEvent(s, { t: 'repair', value: heal });
  return true;
}

// ---------- Sát thương ----------
export function hurtPlayer(s: HS, dmg: number, kind: 'shot' | 'melee' | 'heat' | 'lightning' | 'rock' = 'shot'): void {
  if (s.phase !== 'playing') return;
  let d = dmg * diffEnemyDmg(s);
  if (kind === 'heat' || kind === 'lightning') { if (hasRelic(s, 'sunstone')) d *= 0.5; unlock(s, 'relic-sunstone'); }
  d = Math.max(1, d - armorOf(s) * 0.7);
  s.hp -= d;
  // Phản hồi rõ cho mọi đòn (kể cả đá ngầm 5 sát thương / sức nóng): floater + rung + âm thanh
  if (dmg >= 4) pushEvent(s, { t: 'hit', value: Math.round(d), kind });
  if (s.hp <= 0) {
    s.hp = 0; s.phase = 'dead';
    pushEvent(s, { t: 'dead' });
  }
}
function addFloat(s: HS, x: number, y: number, kind: FloatItem['kind'], amount: number, good?: GoodId): void {
  s.floats.push({ id: s.nextId++, x, y, kind, amount, good, active: true, respawn: 0, phase: nextRng(s) * TAU });
}
export function damageEnemy(s: HS, e: Enemy, dmg: number, byPlayer = true): void {
  if (e.hp <= 0) return;
  e.hp -= dmg; e.provoked = true;
  if (e.hp <= 0) killEnemy(s, e, byPlayer);
}
export function killEnemy(s: HS, e: Enemy, byPlayer = true): void {
  const idx = s.enemies.indexOf(e);
  if (idx < 0) return;
  s.enemies.splice(idx, 1);
  const def = ENEMY_DEFS[e.kind];
  s.counters.kills++;
  if (e.kind === 'tentacle') {
    if (s.kraken) { s.kraken.hp = Math.max(0, s.kraken.hp - 22); if (s.kraken.hp <= 0) defeatKraken(s); }
    addXp(s, def.xp);
    return;
  }
  if (byPlayer) {
    if (e.kind === 'merchant') { unlock(s, 'combat-plunder'); s.counters.merchantSunk++; }
    else { s.counters.pirateKills++; unlock(s, 'combat-pirates'); }
    if (e.kind === 'frigate') unlock(s, 'combat-frigate');
    if (e.kind === 'ghost') unlock(s, 'combat-ghosts');
    if (e.kind === 'hunter') unlock(s, 'combat-hunters');
    s.counters.shipsSunk++;
  }
  const gold = Math.round(def.gold * diffLoot(s) * (hasRelic(s, 'compass') ? 1.1 : 1));
  s.gold += gold; s.counters.goldEarned += gold;
  if (s.gold >= 500) unlock(s, 'econ-gold');
  addXp(s, def.xp);
  for (const b of s.bounties) if (b.type === 'pirate' && (e.kind === 'pirate' || e.kind === 'frigate' || e.kind === 'ghost')) b.prog = Math.min(b.need, b.prog + 1);
  const good = GOODS[Math.floor(nextRng(s) * GOODS.length)].id;
  addFloat(s, e.x, e.y, 'cargo', 1 + (e.kind === 'merchant' ? 1 : 0), good);
  if (e.kind !== 'shark') addFloat(s, e.x + 14, e.y + 10, 'wood', 2);
  if (e.kind === 'merchant') {
    s.bountyStars = Math.min(5, s.bountyStars + 1);
    unlock(s, 'combat-bounty');
    pushEvent(s, { t: 'wanted', value: s.bountyStars });
  }
  if (e.kind === 'captain') {
    s.captainDead = true;
    unlock(s, 'boss-pirate');
    s.gold += 180; s.counters.goldEarned += 180;
    pushEvent(s, { t: 'bossDown', name: def.name, value: def.gold + 180, x: e.x, y: e.y });
  } else if (byPlayer) {
    pushEvent(s, { t: 'sunk', name: def.name, value: gold, x: e.x, y: e.y });
  }
}
function defeatKraken(s: HS): void {
  if (s.phase !== 'playing') return;
  s.krakenDefeated = true; s.kraken = null;
  s.enemies = s.enemies.filter((e) => e.kind !== 'tentacle');
  s.projectiles = s.projectiles.filter((p) => p.from !== 'enemy');
  s.phase = 'win';
  unlock(s, 'combat-kraken'); unlock(s, 'ending-legend'); unlock(s, 'prog-title');
  refreshQuests(s);
  pushEvent(s, { t: 'krakenDead' });
}

// ---------- Câu cá ----------
export function eligibleFish(s: HS, spot: FishSpot): FishDef[] {
  const night = isNight(s.hour);
  const list = FISH.filter((f) => {
    if (f.biomes && !f.biomes.includes(spot.biome)) return false;
    if (f.night && !night) return false;
    if (f.weather && !f.weather.includes(s.weather)) return false;
    return true;
  });
  return list.length ? list : FISH.filter((f) => !f.biomes && !f.night && !f.weather);
}
export function pickFish(s: HS, spot: FishSpot): FishDef {
  const list = eligibleFish(s, spot);
  let total = 0;
  for (const f of list) total += f.weight;
  let roll = nextRng(s) * total;
  for (const f of list) { roll -= f.weight; if (roll <= 0) return f; }
  return list[list.length - 1];
}
function catchFish(s: HS, f: FishDef): void {
  const w = Math.round((f.minW + nextRng(s) * (f.maxW - f.minW)) * 100) / 100;
  const rec = s.fish[f.id] ?? (s.fish[f.id] = { count: 0, best: 0 });
  rec.count++;
  if (w > rec.best) rec.best = w;
  s.counters.fishCaught++;
  const gold = Math.round(f.gold * diffLoot(s));
  s.gold += gold; s.counters.goldEarned += gold;
  s.food = Math.min(99, s.food + 1);
  for (const b of s.bounties) if (b.type === 'fish') b.prog = Math.min(b.need, b.prog + 1);
  unlock(s, 'fish-minigame'); unlock(s, 'fish-species'); unlock(s, 'fish-record');
  if (f.biomes || f.night || f.weather) unlock(s, 'fish-conditions');
  unlock(s, 'ctrl-touch');
  pushEvent(s, { t: 'fishCatch', name: f.name, icon: f.icon, value: gold, text: `${w} kg` });
  addXp(s, 8 + f.rarity * 6);
  if (s.gold >= 500) unlock(s, 'econ-gold');
}
export function fishSpotNear(s: HS, range: number): FishSpot | null {
  let best: FishSpot | null = null, bd = range;
  for (const sp of FISH_SPOTS) {
    const d = dist(s.x, s.y, sp.x, sp.y);
    if (d < bd) { bd = d; best = sp; }
  }
  return best;
}
function startFishing(s: HS, spot: FishSpot): void {
  const f = pickFish(s, spot);
  s.fishing = { phase: 'wait', t: 0, fishId: f.id, spotX: spot.x, spotY: spot.y, zc: 0, zm: 1.4 + nextRng(s) * 2.8, dir: 1 };
  s.speed *= 0.4;
  unlock(s, 'fish-minigame');
  pushEvent(s, { t: 'fishStart', name: spot.name });
  if (nextRng(s) < 0.4 && !s.enemies.some((e) => e.kind === 'shark' && dist(e.x, e.y, s.x, s.y) < 400)) {
    const a = nextRng(s) * TAU;
    spawnEnemy(s, 'shark', clamp(spot.x + Math.cos(a) * 150, 100, WORLD - 100), clamp(spot.y + Math.sin(a) * 150, 100, WORLD - 100));
    unlock(s, 'combat-sharks');
  }
}
export function fishAction(s: HS): InteractResult {
  const f = s.fishing;
  if (!f) return 'none';
  if (f.phase === 'hook') {
    f.phase = 'reel'; f.t = 0; f.zc = 0; f.dir = 1; f.zm = 0.22 + nextRng(s) * 0.56;
    return 'fishHook';
  }
  if (f.phase === 'reel') {
    const def = FISH_BY_ID[f.fishId];
    if (Math.abs(f.zc - f.zm) <= 0.2) {
      s.fishing = null;
      catchFish(s, def);
      return 'fishCatch';
    }
    s.fishing = null;
    pushEvent(s, { t: 'fishMiss' });
    return 'fishMiss';
  }
  return 'none';
}
function updateFishing(s: HS, dt: number): void {
  const f = s.fishing;
  if (!f) return;
  f.t += dt;
  if (f.phase === 'wait') {
    f.zm -= dt;
    if (f.zm <= 0) { f.phase = 'hook'; f.t = 0; pushEvent(s, { t: 'fishBite' }); }
  } else if (f.phase === 'hook') {
    if (f.t > 1.5) { s.fishing = null; pushEvent(s, { t: 'fishMiss' }); }
  } else {
    f.zc += f.dir * dt * 0.98;
    if (f.zc >= 1) { f.zc = 1; f.dir = -1; }
    if (f.zc <= 0) { f.zc = 0; f.dir = 1; }
    if (f.t > 9) { s.fishing = null; pushEvent(s, { t: 'fishMiss' }); }
  }
}

// ---------- Vòng lặp thế giới ----------
export function update(s: HS, dt: number, input: Input): void {
  if (s.phase !== 'playing') { if (s.events.length > 48) s.events.splice(0, s.events.length - 48); return; }
  dt = clamp(dt, 0, 0.05);
  s.t += dt;
  // Giờ & ngày đêm
  const prevHour = s.hour;
  s.hour = (s.hour + (dt * 24) / HOUR_SEC) % 24;
  const wasNight = isNight(prevHour);
  s.night = isNight(s.hour);
  if (s.night && !wasNight) { pushEvent(s, { t: 'night' }); unlock(s, 'world-daynight'); unlock(s, 'ship-lantern'); }
  if (!s.night && wasNight) {
    const wages = s.crew * 4;
    if (s.gold >= wages) { s.gold -= wages; s.morale = Math.min(100, s.morale + 2); }
    else { s.gold = 0; s.morale = Math.max(0, s.morale - 10); pushEvent(s, { t: 'noWage' }); }
    s.food -= s.crew;
    if (s.food <= 0) { s.food = 0; s.morale = Math.max(0, s.morale - 8); }
    else s.morale = Math.min(100, s.morale + 2);
    unlock(s, 'port-wages'); unlock(s, 'crew-food'); unlock(s, 'crew-morale');
    pushEvent(s, { t: 'dawn', value: wages });
  }
  if (s.night) unlock(s, 'ship-lantern');
  // Thời tiết
  s.weatherT -= dt;
  if (s.weatherT <= 0) {
    const roll = nextRng(s);
    const next: Weather[] = s.weather === 'storm' ? ['rain', 'windy', 'clear', 'fog'] : roll < 0.34 ? ['clear'] : roll < 0.56 ? ['windy'] : roll < 0.74 ? ['rain'] : roll < 0.88 ? ['fog'] : ['storm'];
    s.weather = next[Math.floor(nextRng(s) * next.length)];
    s.weatherT = 55 + nextRng(s) * 55;
    s.windPower = s.weather === 'windy' || s.weather === 'storm' ? 0.95 : s.weather === 'clear' ? 0.5 : 0.65;
    unlock(s, 'world-weather');
    if (s.weather === 'fog' || s.weather === 'storm') unlock(s, 'world-fogvisibility');
    pushEvent(s, { t: 'weather', text: WEATHER_LABEL[s.weather] });
  }
  if (s.weather === 'storm') {
    s.lightningT -= dt;
    if (s.lightningT <= 0) {
      s.lightningT = 1.6 + nextRng(s) * 3.2;
      pushEvent(s, { t: 'lightning', x: s.x + (nextRng(s) - 0.5) * 700, y: s.y + (nextRng(s) - 0.5) * 700 });
      if (nextRng(s) < 0.35) hurtPlayer(s, 9, 'lightning');
    }
  }
  s.windDir = normAngle(s.windDir + Math.sin(s.t * 0.09) * dt * 0.22);
  // Hồi chiêu
  s.reload = Math.max(0, s.reload - dt);
  s.qCd = Math.max(0, s.qCd - dt); s.rCd = Math.max(0, s.rCd - dt); s.tCd = Math.max(0, s.tCd - dt);
  s.ramCd = Math.max(0, s.ramCd - dt); s.boostCd = Math.max(0, s.boostCd - dt);
  s.rockCd = Math.max(0, (s.rockCd ?? 0) - dt);
  if (s.boostT > 0) s.boostT = Math.max(0, s.boostT - dt);
  // Lái tàu
  const turnRate = (2.25 + 0.12 * s.upgrades.sail) * dt;
  if (input.turn) s.heading = normAngle(s.heading + clamp(input.turn, -1, 1) * turnRate);
  let sailMax = (210 + 15 * s.upgrades.sail) * (1 + 0.022 * s.crew);
  const windDot = Math.cos(s.heading - s.windDir);
  sailMax *= 1 + 0.16 * s.windPower * windDot;
  sailMax *= 0.86 + clamp(s.morale, 0, 100) / 500;
  if (s.food <= 0) sailMax *= 0.72;
  let target = clamp(input.throttle, -0.45, 1) * sailMax;
  const shallow = ISLANDS.some((isl) => dist(s.x, s.y, isl.x, isl.y) < isl.r + 85);
  if (shallow) { target *= 0.62; unlock(s, 'world-shallows'); }
  if (input.boost && input.throttle > 0.15 && s.boostCd <= 0 && s.boostT <= 0 && s.food > 0) {
    s.boostT = 2.2; s.boostCd = 6; unlock(s, 'ctrl-boost'); pushEvent(s, { t: 'boost' });
  }
  if (s.boostT > 0) target *= 1.4;
  let anchored = false;
  if (input.anchor && Math.abs(s.speed) > 40) {
    target = 0; anchored = true; s.speed *= Math.pow(0.004, dt);
    unlock(s, 'ctrl-anchor'); unlock(s, 'ship-anchor-visual');
  }
  s.speed += (target - s.speed) * Math.min(1, dt * 2.6);
  if (input.throttle || input.turn) unlock(s, 'ctrl-sail');
  unlock(s, 'ship-wake'); unlock(s, 'ship-flags');
  if (s.upgrades.sail + s.upgrades.cannon + s.upgrades.hull + s.upgrades.cargo > 0) unlock(s, 'ship-visual');
  let nx = s.x + Math.cos(s.heading) * s.speed * dt;
  let ny = s.y + Math.sin(s.heading) * s.speed * dt;
  // Hải lưu
  const flow = currentAt(s.x, s.y);
  if (flow) { nx += flow.vx * dt; ny += flow.vy * dt; unlock(s, 'world-currents'); }
  // Xoáy nước
  for (let i = 0; i < WHIRLPOOLS.length; i++) {
    const w = WHIRLPOOLS[i];
    const d = dist(nx, ny, w.x, w.y);
    if (d < w.r) {
      const pull = (1 - d / w.r) * 130;
      const a = Math.atan2(w.y - ny, w.x - nx);
      nx += Math.cos(a) * pull * dt; ny += Math.sin(a) * pull * dt;
      s.heading = normAngle(s.heading + (1 - d / w.r) * 1.2 * dt);
      unlock(s, 'world-whirlpool');
      if (d < 60 && !s.whirlLoot[i]) {
        s.whirlLoot[i] = true;
        const gold = 85 + i * 15;
        s.gold += gold; s.counters.goldEarned += gold;
        for (const b of s.bounties) if (b.type === 'treasure') b.prog = Math.min(b.need, b.prog + 1);
        unlock(s, 'world-whirlpool');
        pushEvent(s, { t: 'loot', kind: 'whirl', value: gold });
      }
    }
  }
  // Vòng xoáy kỹ năng
  if (s.maelstrom) {
    const m = s.maelstrom;
    m.t += dt;
    for (const e of s.enemies) {
      const d = dist(e.x, e.y, m.x, m.y);
      if (d < 170) {
        const a = Math.atan2(m.y - e.y, m.x - e.x);
        e.x += Math.cos(a) * 95 * dt; e.y += Math.sin(a) * 95 * dt;
        damageEnemy(s, e, 14 * dt);
      }
    }
    s.projectiles = s.projectiles.filter((p) => !(p.from === 'enemy' && dist(p.x, p.y, m.x, m.y) < 150));
    for (let i = s.enemies.length - 1; i >= 0; i--) if (s.enemies[i].hp <= 0) s.enemies.splice(i, 1);
    if (m.t >= m.max) s.maelstrom = null;
  }
  // Va chạm đảo: đẩy ra bờ rồi xoay mũi theo đường tiếp tuyến (trượt dọc bờ, không kẹt cứng)
  for (const isl of ISLANDS) {
    const dx = nx - isl.x, dy = ny - isl.y, d = Math.hypot(dx, dy), minD = isl.r + SHIP_R;
    if (d < minD && d > 0.01) {
      const ux = dx / d, uy = dy / d;
      nx = isl.x + ux * minD; ny = isl.y + uy * minD;
      let tx = -uy, ty = ux;
      if (Math.cos(s.heading) * tx + Math.sin(s.heading) * ty < 0) { tx = -tx; ty = -ty; }
      s.heading = turnToward(s.heading, Math.atan2(ty, tx), dt * 2.6);
      s.speed *= 1 - Math.min(0.25, dt * 0.7);
    }
  }
  // Đá ngầm / băng / dung nham: trượt vòng qua đá; chỉ rách thân khi lao vào đủ nhanh
  for (const r of ROCKS) {
    const dx = nx - r.x, dy = ny - r.y, d = Math.hypot(dx, dy), minD = r.r + SHIP_R;
    if (d < minD && d > 0.01) {
      const ux = dx / d, uy = dy / d;
      // tốc độ lao vào theo pháp tuyến (trước khi bị chặn)
      const inward = -(Math.cos(s.heading) * ux + Math.sin(s.heading) * uy) * s.speed;
      nx = r.x + ux * minD; ny = r.y + uy * minD;
      let tx = -uy, ty = ux;
      if (Math.cos(s.heading) * tx + Math.sin(s.heading) * ty < 0) { tx = -tx; ty = -ty; }
      s.heading = turnToward(s.heading, Math.atan2(ty, tx), dt * 3.4);
      s.speed *= 1 - Math.min(0.3, dt * 1.0);
      if (inward > 60 && (s.rockCd ?? 0) <= 0) {
        s.rockCd = 1.9;
        hurtPlayer(s, r.kind === 'lava' ? 10 : 5, 'rock');
        unlock(s, 'world-shallows');
      }
    }
  }
  // Sức nóng núi lửa
  const volcano = ISLAND_BY_ID.hoason;
  if (dist(nx, ny, volcano.x, volcano.y) < 430) {
    s.heatTick -= dt;
    if (s.heatTick <= 0) { s.heatTick = 1.3; hurtPlayer(s, 5, 'heat'); }
  }
  s.x = clamp(nx, 50, WORLD - 50); s.y = clamp(ny, 50, WORLD - 50);
  // Lửa sát thương húc tàu
  if (s.ramCd > 0) s.ramCd = Math.max(0, s.ramCd - dt);
  if (Math.abs(s.speed) > sailMax * 0.82) {
    for (const e of s.enemies) {
      if (!ENEMY_DEFS[e.kind].hostile) continue;
      if (dist(s.x, s.y, e.x, e.y) < SHIP_R + e.r + 6 && e.meleeCd <= 0) {
        e.meleeCd = 1.2; e.provoked = true;
        damageEnemy(s, e, 18 + s.upgrades.hull * 4);
        s.speed *= 0.55;
        unlock(s, 'combat-ram');
        pushEvent(s, { t: 'ram' });
      }
    }
  }
  // Khám phá đảo
  for (const isl of ISLANDS) {
    if (s.discovered[isl.id]) continue;
    if (dist(s.x, s.y, isl.x, isl.y) < isl.r + 120) {
      s.discovered[isl.id] = true;
      s.counters.discovered++;
      for (const b of s.bounties) if (b.type === 'discover') b.prog = Math.min(b.need, b.prog + 1);
      unlock(s, 'explore-discovery'); unlock(s, 'world-12islands'); unlock(s, 'world-biomes');
      unlock(s, 'ui-toasts'); unlock(s, 'ui-hud'); unlock(s, 'ui-minimap'); unlock(s, 'ui-questtracker'); unlock(s, 'ui-codex');
      unlock(s, 'qa-save'); unlock(s, 'access-settings'); unlock(s, 'audio-sfx'); unlock(s, 'audio-ambient');
      unlock(s, 'world-compass'); unlock(s, 'world-waypoint'); unlock(s, 'ui-bossbar');
      addXp(s, 25);
      pushEvent(s, { t: 'discover', name: isl.name });
      refreshQuests(s);
      if (s.phase !== 'playing') break;
    }
  }
  revealAround(s, dt);
  updateFishing(s, dt);
  updateEnemies(s, dt);
  updateProjectiles(s, dt);
  updateFloats(s, dt);
  refreshQuests(s);
  if (s.events.length > 48) s.events.splice(0, s.events.length - 48);
}

// ---------- Vật trôi nổi ----------
function updateFloats(s: HS, dt: number): void {
  for (const f of s.floats) {
    if (!f.active) {
      f.respawn -= dt;
      if (f.respawn <= 0) { f.active = true; f.phase = nextRng(s) * TAU; }
      continue;
    }
    f.phase += dt;
    if (dist(f.x, f.y, s.x, s.y) > 48) continue;
    if (f.kind === 'gold') {
      const amt = Math.round(f.amount * diffLoot(s));
      s.gold += amt; s.counters.goldEarned += amt;
      pushEvent(s, { t: 'loot', kind: 'gold', value: amt });
    } else if (f.kind === 'wood') {
      s.wood += f.amount; pushEvent(s, { t: 'loot', kind: 'wood', amount: f.amount });
    } else if (f.kind === 'food') {
      s.food = Math.min(99, s.food + f.amount); pushEvent(s, { t: 'loot', kind: 'food', amount: f.amount });
    } else {
      if (cargoUsed(s) >= cargoCapOf(s)) continue;
      s.cargo[f.good ?? 'vai'] += f.amount;
      pushEvent(s, { t: 'loot', kind: 'cargo', good: f.good, amount: f.amount });
    }
    f.active = false; f.respawn = 45 + nextRng(s) * 35;
    unlock(s, 'econ-loot');
    if (s.gold >= 500) unlock(s, 'econ-gold');
  }
}

// ---------- Cập nhật tàu địch ----------
function updateEnemies(s: HS, dt: number): void {
  s.spawnT -= dt;
  if (s.spawnT <= 0) {
    s.spawnT = 3.4 + nextRng(s) * 3.2;
    if (!s.kraken && hostileCount(s) < 8) spawnAround(s, pickEnemyKind(s), 720, 1020);
  }
  s.merchantT -= dt;
  if (s.merchantT <= 0) {
    s.merchantT = 16 + nextRng(s) * 12;
    if (s.enemies.filter((e) => e.kind === 'merchant').length < 2) spawnAround(s, 'merchant', 600, 900);
  }
  const hact = ISLAND_BY_ID.hacthach;
  if (!s.captainSpawned && !s.captainDead && !s.krakenDefeated && dist(s.x, s.y, hact.x, hact.y) < 800 && s.phase === 'playing') {
    s.captainSpawned = true;
    const a = nextRng(s) * TAU;
    spawnEnemy(s, 'captain', hact.x + Math.cos(a) * (hact.r + 130), hact.y + Math.sin(a) * (hact.r + 130));
    pushEvent(s, { t: 'boss', name: ENEMY_DEFS.captain.name });
  }
  if (s.bountyStars >= 2) {
    s.bountyHunterT -= dt;
    if (s.bountyHunterT <= 0) {
      s.bountyHunterT = s.bountyStars >= 4 ? 8 : 12;
      if (!s.enemies.some((e) => e.kind === 'hunter')) {
        spawnAround(s, 'hunter', 640, 820);
        unlock(s, 'combat-hunters');
        pushEvent(s, { t: 'hunter' });
      }
    }
  }
  const lair = ISLAND_BY_ID.longvuong;
  if (!s.krakenDefeated && !s.kraken && dist(s.x, s.y, lair.x, lair.y) < lair.r + 600) {
    if (s.relics.length >= 4) {
      const hp = Math.round(900 * diffEnemyHp(s));
      s.kraken = { hp, maxHp: hp, phase: 1, t: 0, tentT: 1.2, inkT: 2.2 };
      unlock(s, 'combat-kraken'); unlock(s, 'ui-bossbar');
      pushEvent(s, { t: 'boss', name: 'Kraken' });
    } else {
      s.hintT = (s.hintT ?? 0) - dt;
      if (s.hintT <= 0) { s.hintT = 14; pushEvent(s, { t: 'hint', text: `Kraken cần ${4 - s.relics.length} cổ vật nữa mới xuất hiện.` }); }
    }
  }
  if (s.kraken) {
    const k = s.kraken;
    k.t += dt;
    const prevPhase = k.phase;
    k.phase = k.hp <= k.maxHp * 0.5 ? 2 : 1;
    if (k.phase === 2 && prevPhase === 1) pushEvent(s, { t: 'krakenRage' });
    k.tentT -= dt;
    const tents = s.enemies.filter((e) => e.kind === 'tentacle').length;
    if (k.tentT <= 0) {
      k.tentT = k.phase === 2 ? 2.4 : 3.6;
      if (tents < (k.phase === 2 ? 6 : 4)) {
        const a = nextRng(s) * TAU, d = 150 + nextRng(s) * 150;
        const e = spawnEnemy(s, 'tentacle', clamp(s.x + Math.cos(a) * d, 80, WORLD - 80), clamp(s.y + Math.sin(a) * d, 80, WORLD - 80));
        e.provoked = true;
      }
    }
    k.inkT -= dt;
    if (k.inkT <= 0) {
      k.inkT = k.phase === 2 ? 1.5 : 2.4;
      const volley = k.phase === 2 ? 6 : 4;
      const base = Math.atan2(s.y - lair.y, s.x - lair.x);
      for (let i = 0; i < volley; i++) {
        const a = base + (i - (volley - 1) / 2) * 0.22 + (nextRng(s) - 0.5) * 0.1;
        s.projectiles.push({ x: lair.x + Math.cos(a) * 80, y: lair.y + Math.sin(a) * 80, vx: Math.cos(a) * 330, vy: Math.sin(a) * 330, dmg: 11 + (k.phase - 1) * 4, life: 4.5, from: 'enemy', kind: 'ink', r: 8 });
      }
    }
  }
  for (let i = s.enemies.length - 1; i >= 0; i--) {
    const e = s.enemies[i];
    if (e.hp <= 0) { s.enemies.splice(i, 1); continue; }
    const def = ENEMY_DEFS[e.kind];
    e.age += dt;
    e.fireCd = Math.max(0, e.fireCd - dt);
    e.meleeCd = Math.max(0, e.meleeCd - dt);
    const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1;
    const angToPlayer = Math.atan2(dy, dx);
    if (e.kind === 'shark') {
      if (d > 900) { s.enemies.splice(i, 1); continue; }
      if (d < 340) e.provoked = true;
      if (e.provoked && d > e.r + SHIP_R + 2) {
        e.heading = turnToward(e.heading, angToPlayer, 3.6 * dt);
        e.x += Math.cos(e.heading) * e.speed * dt; e.y += Math.sin(e.heading) * e.speed * dt;
      }
      if (d < e.r + SHIP_R + 10 && e.meleeCd <= 0) {
        e.meleeCd = 1.15;
        hurtPlayer(s, def.dmg, 'melee');
      }
      continue;
    }
    if (e.kind === 'tentacle') {
      if (!s.kraken) { s.enemies.splice(i, 1); continue; }
      if (d < def.range && e.fireCd <= 0) {
        e.fireCd = def.reload;
        s.projectiles.push({ x: e.x, y: e.y, vx: Math.cos(angToPlayer) * 310, vy: Math.sin(angToPlayer) * 310, dmg: def.dmg, life: 1.6, from: 'enemy', kind: 'ink', r: 7 });
      }
      continue;
    }
    if (e.kind === 'merchant') {
      if (!e.provoked && d < 430) { e.provoked = true; pushEvent(s, { t: 'merchantFlee' }); }
      if (e.provoked) {
        e.heading = turnToward(e.heading, angToPlayer + Math.PI, 1.5 * dt);
        e.x += Math.cos(e.heading) * e.speed * 1.5 * dt; e.y += Math.sin(e.heading) * e.speed * 1.5 * dt;
      } else {
        e.patrolT += dt * 0.2;
        e.heading = turnToward(e.heading, e.patrolT, 0.5 * dt);
        e.x += Math.cos(e.heading) * e.speed * 0.45 * dt; e.y += Math.sin(e.heading) * e.speed * 0.45 * dt;
      }
      e.x = clamp(e.x, 70, WORLD - 70); e.y = clamp(e.y, 70, WORLD - 70);
      continue;
    }
    // Tàu chiến
    if (!e.provoked && d < def.aggro) e.provoked = true;
    if (!e.provoked) {
      e.patrolT += dt * 0.35;
      e.heading = turnToward(e.heading, e.patrolT, 0.7 * dt);
      e.x += Math.cos(e.heading) * e.speed * 0.35 * dt; e.y += Math.sin(e.heading) * e.speed * 0.35 * dt;
      continue;
    }
    if (d > 1500 && e.kind !== 'captain') { e.provoked = false; continue; }
    const desired = def.range * (e.kind === 'captain' ? 0.9 : 0.78);
    const want = d > desired + 30 ? angToPlayer : d < desired - 60 ? angToPlayer + Math.PI : angToPlayer + (Math.PI / 2) * e.strafe;
    const spd = e.speed * (e.kind === 'hunter' ? 1.05 : 1) * (s.kraken ? 0.75 : 1);
    e.heading = turnToward(e.heading, want, 2.1 * dt);
    e.x += Math.cos(e.heading) * spd * dt; e.y += Math.sin(e.heading) * spd * dt;
    if (d < def.range && e.fireCd <= 0) {
      e.fireCd = def.reload * (s.kraken ? 1.1 : 1);
      const shots = def.shots;
      const lead = d / 400;
      const aim = Math.atan2(s.y + Math.sin(s.heading) * s.speed * lead * 0.3 - e.y, s.x + Math.cos(s.heading) * s.speed * lead * 0.3 - e.x);
      for (let k = 0; k < shots; k++) {
        const a = aim + (k - (shots - 1) / 2) * 0.1;
        s.projectiles.push({ x: e.x + Math.cos(a) * e.r, y: e.y + Math.sin(a) * e.r, vx: Math.cos(a) * 400, vy: Math.sin(a) * 400, dmg: def.dmg, life: def.range / 400 + 0.2, from: 'enemy', kind: 'ball', r: 5 });
      }
    }
    // Đẩy tàu địch ra khỏi đảo
    for (const isl of ISLANDS) {
      const di = dist(e.x, e.y, isl.x, isl.y), minD = isl.r + e.r;
      if (di < minD) {
        const a = Math.atan2(e.y - isl.y, e.x - isl.x);
        e.x = isl.x + Math.cos(a) * minD; e.y = isl.y + Math.sin(a) * minD;
      }
    }
    e.x = clamp(e.x, 60, WORLD - 60); e.y = clamp(e.y, 60, WORLD - 60);
  }
  if (s.projectiles.length > 500) s.projectiles.splice(0, s.projectiles.length - 500);
}

// ---------- Cập nhật đạn ----------
function updateProjectiles(s: HS, dt: number): void {
  const lair = ISLAND_BY_ID.longvuong;
  const keep: Projectile[] = [];
  for (const p of s.projectiles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) continue;
    if (p.from === 'player') {
      let hit = false;
      for (const e of s.enemies) {
        if (dist(p.x, p.y, e.x, e.y) < e.r + p.r + 4) {
          damageEnemy(s, e, p.dmg);
          hit = true;
          break;
        }
      }
      if (!hit && s.kraken && dist(p.x, p.y, lair.x, lair.y) < 95) {
        const dmg = p.dmg * (hasRelic(s, 'pearl') ? 1.3 : 1);
        s.kraken.hp = Math.max(0, s.kraken.hp - dmg);
        hit = true;
        if (s.kraken.hp <= 0) defeatKraken(s);
      }
      if (!hit) keep.push(p);
    } else {
      if (dist(p.x, p.y, s.x, s.y) < SHIP_R + p.r + 2) {
        hurtPlayer(s, p.dmg, p.kind === 'ink' ? 'melee' : 'shot');
        continue;
      }
      keep.push(p);
    }
  }
  s.projectiles = keep;
}

// ---------- Tương tác (phím E / nút chạm) ----------
export function collectRelic(s: HS, id: RelicId): boolean {
  if (hasRelic(s, id)) return false;
  const def = RELIC_BY_ID[id];
  s.relics.push(id);
  unlock(s, def.feature);
  unlock(s, 'relic-six');
  s.gold += 60; s.counters.goldEarned += 60;
  addXp(s, 70);
  if (id === 'lantern') { s.mapRevealed = true; s.explored.fill(true); unlock(s, 'world-landmarks'); unlock(s, 'world-seachart'); }
  if (id === 'pearl') unlock(s, 'night-moon');
  if (id === 'stormdrum') unlock(s, 'combat-barrage');
  if (id === 'trident') unlock(s, 'combat-whirl');
  if (id === 'sunstone') unlock(s, 'explore-discovery');
  if (id === 'compass') unlock(s, 'world-waypoint');
  pushEvent(s, { t: 'relic', name: def.name, icon: def.icon, value: 60 });
  refreshQuests(s);
  return true;
}
export function interact(s: HS): InteractResult {
  if (s.phase !== 'playing') return 'none';
  if (s.fishing) return fishAction(s);
  // Đổ bộ tàu địch suy yếu
  for (const e of s.enemies) {
    if (!ENEMY_DEFS[e.kind].hostile) continue;
    if (dist(s.x, s.y, e.x, e.y) < 100) {
      if (e.hp <= e.maxHp * 0.3) {
        killEnemy(s, e, true);
        unlock(s, 'combat-boarding');
        pushEvent(s, { t: 'board', name: ENEMY_DEFS[e.kind].name });
        return 'board';
      }
      pushEvent(s, { t: 'boardFail' });
      return 'boardFail';
    }
  }
  // Cổ vật trên đảo
  for (const isl of ISLANDS) {
    if (!isl.relic || hasRelic(s, isl.relic)) continue;
    if (dist(s.x, s.y, isl.x, isl.y) > isl.r + 105) continue;
    if (isl.relic === 'pearl' && !isNight(s.hour)) { pushEvent(s, { t: 'relicLocked' }); return 'relicLocked'; }
    if (collectRelic(s, isl.relic)) return 'relic';
  }
  // Kho báu đánh dấu X
  for (const c of s.chests) {
    if (c.opened || dist(s.x, s.y, c.x, c.y) > 72) continue;
    c.opened = true;
    s.counters.treasures++;
    const gold = Math.round(c.gold * diffLoot(s));
    s.gold += gold; s.counters.goldEarned += gold;
    const room = cargoCapOf(s) - cargoUsed(s);
    if (room >= c.qty) s.cargo[c.good] += c.qty;
    else { s.gold += c.qty * 30; s.counters.goldEarned += c.qty * 30; }
    for (const b of s.bounties) if (b.type === 'treasure') b.prog = Math.min(b.need, b.prog + 1);
    unlock(s, 'dig-treasure');
    addXp(s, 45);
    pushEvent(s, { t: 'chest', value: gold, good: c.good, amount: c.qty });
    refreshQuests(s);
    return 'chest';
  }
  // Cập cảng
  for (const isl of ISLANDS) {
    if (!isl.port) continue;
    if (dist(s.x, s.y, isl.x, isl.y) <= isl.r + 115) {
      unlock(s, 'port-dock'); unlock(s, 'port-markets'); unlock(s, 'port-prices'); unlock(s, 'port-trade');
      s.speed *= 0.2;
      pushEvent(s, { t: 'port', id: isl.id, name: isl.name });
      return 'port';
    }
  }
  // Điểm câu cá
  const sp = fishSpotNear(s, 95);
  if (sp) { startFishing(s, sp); return 'fishStart'; }
  return 'none';
}
export function portNear(s: HS): Island | null {
  for (const isl of ISLANDS) if (isl.port && dist(s.x, s.y, isl.x, isl.y) <= isl.r + 115) return isl;
  return null;
}
export function featureUnlocked(s: HS, id: string): boolean { return !!s.codex[id]; }
export function unlockedFeatures(s: HS): number { return Object.keys(s.codex).length; }
export function questText(s: HS): string {
  if (s.mainIdx >= MAIN_QUESTS.length) return 'Huyền thoại đã trọn vẹn!';
  const q = MAIN_QUESTS[s.mainIdx];
  const p = mainProgress(s);
  return `Ch.${s.mainIdx + 1}: ${q.title} (${p.cur}/${p.need}) — ${q.desc}`;
}
export const FISH_TOTAL = FISH.length;
export const FISH_SPOT_COUNT = FISH_SPOTS.length;
export const RELIC_COUNT = RELICS.length;
export const ISLAND_COUNT = ISLANDS.length;
export const CHEST_COUNT = CHESTS.length;
export const FEATURE_COUNT = FEATURES.length;
export const SAIL_BASE_SPEED = 210;



