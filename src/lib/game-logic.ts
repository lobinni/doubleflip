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

export type CatType = typeof CAT_TYPES[number];

export function getCatById(id: string): CatType | undefined {
  return CAT_TYPES.find(c => c.id === id);
}

export interface Card {
  index: number;
  catId: string;
  isFlipped: boolean;
  isMatched: boolean;
}

export interface GameState {
  gameId: string;
  cards: Card[];
  gridSize: number;
  moves: number;
  pairsFound: number;
  totalPairs: number;
  startTime: number;
  elapsedTime: number;
  status: "waiting" | "playing" | "completed";
  seedHash: string;
  txHash?: string;
}

// Constants matching contract
export const SPEED_BONUS_THRESHOLD = 30; // seconds
export const GRID_SIZES = [4, 6] as const;

// Generate cards locally (client-side preview)
export function generateLocalBoard(gridSize: number): Card[] {
  const numPairs = (gridSize * gridSize) / 2;
  const seed = Date.now().toString() + Math.random().toString();

  // Select random cats
  const shuffledCats = [...CAT_TYPES].sort(() => Math.random() - 0.5);
  const selected = shuffledCats.slice(0, numPairs);

  // Create pairs
  const cardPairs: string[] = [];
  selected.forEach(cat => {
    cardPairs.push(cat.id);
    cardPairs.push(cat.id);
  });

  // Shuffle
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

  // Speed bonus: ×1.5 if completed in under 30 seconds
  const speedBonus = timeSeconds <= SPEED_BONUS_THRESHOLD && pairsFound === totalPairs;
  if (speedBonus) {
    score = Math.floor(score * 1.5);
  }

  // Perfect game bonus: ×1.25 if minimum moves
  const isPerfect = moves === totalPairs && pairsFound === totalPairs;
  if (isPerfect) {
    score = Math.floor(score * 1.25);
  }

  return { score, speedBonus, isPerfect };
}

// Legacy function for backward compatibility
export function calculateScoreSimple(pairsFound: number, moves: number, timeSeconds: number): number {
  return calculateScore(pairsFound, moves, timeSeconds).score;
}

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

// AI Review verdict types (matching contract)
export type Verdict = "clean" | "suspicious" | "cheating" | "no_data";
export type Penalty = "none" | "warning" | "streak_reset" | "ban";

export interface AIReview {
  verdict: Verdict;
  confidence: number;
  reason: string;
  rule_triggered: string;
  evidence: string[];
  penalty: Penalty;
  reviewed_at?: number;
}

export function getDefaultAIReview(): AIReview {
  return {
    verdict: "clean",
    confidence: 0,
    reason: "",
    rule_triggered: "",
    evidence: [],
    penalty: "none",
  };
}
