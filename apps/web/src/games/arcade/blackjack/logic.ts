// Xì Dách — logic thuần: người chơi đấu nhà cái, rút bài/đứng, nhà cái rút đến 17.
export type Suit = '♠' | '♥' | '♦' | '♣';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';
export interface Card { suit: Suit; rank: Rank; }
export interface Hand { cards: Card[]; }
export interface BlackjackState {
  deck: Card[];
  player: Hand;
  dealer: Hand;
  phase: 'bet' | 'play' | 'dealer' | 'over';
  result: 'win' | 'lose' | 'push' | null;
  playerScore: number;
  dealerScore: number;
}

const SUITS: Suit[] = ['♠', '♥', '♦', '♣'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

export function newDeck(seed = 1): Card[] {
  const deck: Card[] = [];
  for (const s of SUITS) for (const r of RANKS) deck.push({ suit: s, rank: r });
  // deterministic shuffle
  let x = seed >>> 0;
  for (let i = deck.length - 1; i > 0; i--) {
    x = (x * 1664525 + 1013904223) >>> 0;
    const j = x % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardValue(c: Card): number {
  if (c.rank === 'A') return 11;
  if (['J', 'Q', 'K'].includes(c.rank)) return 10;
  return parseInt(c.rank, 10);
}

export function handValue(h: Hand): number {
  let total = 0, aces = 0;
  for (const c of h.cards) {
    total += cardValue(c);
    if (c.rank === 'A') aces++;
  }
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

export function isBust(h: Hand): boolean { return handValue(h) > 21; }

export function newState(seed = 1): BlackjackState {
  const deck = newDeck(seed);
  const player: Hand = { cards: [deck.pop()!, deck.pop()!] };
  const dealer: Hand = { cards: [deck.pop()!, deck.pop()!] };
  return { deck, player, dealer, phase: 'play', result: null, playerScore: 0, dealerScore: 0 };
}

export function hit(s: BlackjackState): void {
  if (s.phase !== 'play') return;
  s.player.cards.push(s.deck.pop()!);
  if (isBust(s.player)) { s.phase = 'over'; s.result = 'lose'; }
}

export function stand(s: BlackjackState): void {
  if (s.phase !== 'play') return;
  s.phase = 'dealer';
  while (handValue(s.dealer) < 17 && s.deck.length > 0) s.dealer.cards.push(s.deck.pop()!);
  const pv = handValue(s.player), dv = handValue(s.dealer);
  if (isBust(s.dealer) || pv > dv) s.result = 'win';
  else if (pv < dv) s.result = 'lose';
  else s.result = 'push';
  s.phase = 'over';
}
