// Cat types for the game - each is a unique GenLayer cat
export const CAT_TYPES = [
  { id: "astro_cat", name: "Astro Cat", emoji: "🚀🐱", color: "#6366f1" },
  { id: "ninja_cat", name: "Ninja Cat", emoji: "🥷🐱", color: "#ec4899" },
  { id: "wizard_cat", name: "Wizard Cat", emoji: "🧙🐱", color: "#8b5cf6" },
  { id: "pirate_cat", name: "Pirate Cat", emoji: "🏴‍☠️🐱", color: "#f59e0b" },
  { id: "robot_cat", name: "Robot Cat", emoji: "🤖🐱", color: "#3b82f6" },
  { id: "dragon_cat", name: "Dragon Cat", emoji: "🐉🐱", color: "#ef4444" },
  { id: "angel_cat", name: "Angel Cat", emoji: "😇🐱", color: "#fbbf24" },
  { id: "devil_cat", name: "Devil Cat", emoji: "😈🐱", color: "#dc2626" },
  { id: "chef_cat", name: "Chef Cat", emoji: "👨‍🍳🐱", color: "#10b981" },
  { id: "detective_cat", name: "Detective Cat", emoji: "🕵️🐱", color: "#6b7280" },
  { id: "cowboy_cat", name: "Cowboy Cat", emoji: "🤠🐱", color: "#92400e" },
  { id: "samurai_cat", name: "Samurai Cat", emoji: "⚔️🐱", color: "#991b1b" },
  { id: "viking_cat", name: "Viking Cat", emoji: "🪓🐱", color: "#1e40af" },
  { id: "pharaoh_cat", name: "Pharaoh Cat", emoji: "👑🐱", color: "#ca8a04" },
  { id: "knight_cat", name: "Knight Cat", emoji: "🛡️🐱", color: "#4b5563" },
  { id: "alien_cat", name: "Alien Cat", emoji: "👽🐱", color: "#22c55e" },
  { id: "zombie_cat", name: "Zombie Cat", emoji: "🧟🐱", color: "#65a30d" },
  { id: "vampire_cat", name: "Vampire Cat", emoji: "🧛🐱", color: "#7c3aed" },
] as const;

export type CatType = (typeof CAT_TYPES)[number];

export function getCatById(id: string): CatType | undefined {
  return CAT_TYPES.find((c) => c.id === id);
}

export interface Card {
  index: number;
  catId: string;
  isFlipped: boolean;
  isMatched: boolean;
}

export interface GameResult {
  moves: number;
  timeSeconds: number;
  pairsFound: number;
  totalPairs: number;
  score: number;
  gridSize: number;
  onChainGameId: string | null;
}

// Constants
export const SPEED_BONUS_THRESHOLD = 30;
export const GRID_SIZES = [4, 6] as const;

// ══════════════════════════════════════════════
// Deterministic board generation — mirrors the contract's _make_cards
// This is used ONLY as a fallback when the contract is unavailable.
// When on-chain, the client MUST use the contract-created board.
// ══════════════════════════════════════════════

function hashSeed(seed: string): string {
  let h = BigInt(0);
  for (const ch of seed) {
    h = (h * BigInt(131) + BigInt(ch.charCodeAt(0))) & BigInt("0xFFFFFFFFFFFFFFFF");
  }
  let out = "";
  for (let i = 0; i < 64; i++) {
    h = (h * BigInt("6364136223846793005") + BigInt("1442695040888963407")) & BigInt("0xFFFFFFFFFFFFFFFF");
    out += "0123456789abcdef"[Number((h >> BigInt(60)) & BigInt(0xF))];
  }
  return out;
}

export function generateContractBoard(seed: string, gameId: string, gridSize: number): string[] {
  const numPairs = (gridSize * gridSize) / 2;
  const h = hashSeed(seed + "_" + gameId);

  const picked: string[] = [];
  for (let i = 0; i < numPairs; i++) {
    const idx = parseInt(h.slice(i * 2, i * 2 + 2), 16) % CAT_TYPES.length;
    picked.push(CAT_TYPES[idx].id);
  }

  const cards = [...picked, ...picked];

  const sh = hashSeed("shuffle_" + h);
  const n = cards.length;
  for (let i = n - 1; i > 0; i--) {
    const j = parseInt(sh.slice((i * 2) % 60, ((i * 2) % 60) + 2), 16) % (i + 1);
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }

  return cards;
}

// Fallback local board for when contract is unavailable
export function generateLocalBoard(gridSize: number): Card[] {
  const numPairs = (gridSize * gridSize) / 2;
  const shuffledCats = [...CAT_TYPES].sort(() => Math.random() - 0.5);
  const selected = shuffledCats.slice(0, numPairs);

  const cardPairs: string[] = [];
  selected.forEach((cat) => {
    cardPairs.push(cat.id);
    cardPairs.push(cat.id);
  });

  for (let i = cardPairs.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cardPairs[i], cardPairs[j]] = [cardPairs[j], cardPairs[i]];
  }

  return cardPairs.map((catId, index) => ({
    index,
    catId,
    isFlipped: false,
    isMatched: false,
  }));
}

// Convert contract card array to Card objects
export function contractCardsToCards(contractCards: string[]): Card[] {
  return contractCards.map((catId, index) => ({
    index,
    catId,
    isFlipped: false,
    isMatched: false,
  }));
}

// Calculate score matching contract formula
export function calculateScore(
  pairsFound: number,
  moves: number,
  timeSeconds: number,
  gridSize: number = 4
): { score: number; speedBonus: boolean; isPerfect: boolean } {
  const totalPairs = (gridSize * gridSize) / 2;
  const baseScore = pairsFound * 1000;
  const movePenalty = moves * 10;
  const timePenalty = timeSeconds * 5;
  let score = Math.max(0, baseScore - movePenalty - timePenalty);

  const speedBonus =
    timeSeconds <= SPEED_BONUS_THRESHOLD && pairsFound === totalPairs;
  if (speedBonus) {
    score = Math.floor(score * 1.5);
  }

  const isPerfect = moves === totalPairs && pairsFound === totalPairs;
  if (isPerfect) {
    score = Math.floor(score * 1.25);
  }

  return { score, speedBonus, isPerfect };
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

// AI Review verdict types
export type Verdict = "clean" | "suspicious" | "cheating" | "no_data";
export type Penalty = "none" | "warning" | "streak_reset" | "ban";

// Leaderboard entry
export interface LeaderboardEntry {
  game_id: string;
  player: string;
  address: string;
  score: number;
  moves: number;
  time: number;
  pairs: number;
  grid: number;
  speed_bonus: boolean;
  is_perfect: boolean;
}
