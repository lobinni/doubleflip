import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { TransactionStatus } from "genlayer-js/types";

// ══════════════════════════════════════════════
// Configuration
// ══════════════════════════════════════════════

const CONTRACT_ADDRESS = "0x0Acb4Def01f4a07A4760C97411De4528D55D7B74";
const STUDIONET_RPC = "https://studio.genlayer.com/api";

export function getContractAddress(): `0x${string}` {
  return CONTRACT_ADDRESS as `0x${string}`;
}

// ══════════════════════════════════════════════
// Client Creation (read-only, no wallet needed)
// ══════════════════════════════════════════════

export function createReadClient() {
  return createClient({
    chain: studionet,
    endpoint: STUDIONET_RPC,
  });
}

// ══════════════════════════════════════════════
// Receipt parsing — extract result from GenLayer receipts
// ══════════════════════════════════════════════

interface LeaderReceiptEntry {
  result?: {
    status?: string;
    payload?: {
      readable?: string;
    };
  };
}

interface ReceiptData {
  data?: {
    result?: unknown;
    calldata?: unknown;
  };
  consensus_data?: {
    leader_receipt?: LeaderReceiptEntry[];
  };
  result?: unknown;
  [key: string]: unknown;
}

export function extractResult(receipt: ReceiptData): string | null {
  // Method 1: receipt.data.result (newer SDK)
  const dataResult = receipt.data?.result;
  if (typeof dataResult === "string" && dataResult.length > 2) {
    return dataResult;
  }
  if (dataResult && typeof dataResult === "object") {
    return JSON.stringify(dataResult);
  }

  // Method 2: receipt.consensus_data.leader_receipt[0].result.payload.readable
  const leaderReceipt = receipt.consensus_data?.leader_receipt;
  if (Array.isArray(leaderReceipt) && leaderReceipt.length > 0) {
    const first = leaderReceipt[0];
    const readable = first?.result?.payload?.readable;
    if (typeof readable === "string" && readable.length > 2) {
      try {
        const unwrapped = JSON.parse(readable);
        if (typeof unwrapped === "string") {
          return unwrapped;
        }
        return readable;
      } catch {
        return readable;
      }
    }
  }

  // Method 3: Walk the entire receipt looking for game_id
  const fullStr = JSON.stringify(receipt);
  const gameIdPattern = /\{[^{}]*"game_id":\s*"game_\d+"[^{}]*\}/;
  const jsonMatch = fullStr.match(gameIdPattern);
  if (jsonMatch) {
    try {
      return jsonMatch[0].replace(/\\\\/g, "\\").replace(/\\"/g, '"');
    } catch {
      return jsonMatch[0];
    }
  }

  return null;
}

// ══════════════════════════════════════════════
// Types
// ══════════════════════════════════════════════

type GenLayerClient = ReturnType<typeof createClient>;

export interface OnChainGameData {
  game_id: string;
  grid_size: number;
  cards: string[];
  seed_hash: string;
  phase: string;
  player_address: string;
  player_username: string;
  recorded_moves: Array<{
    a: number;
    b: number;
    match: boolean;
    cat: string | null;
  }>;
  move_count: number;
}

export interface MoveResult {
  move_number: number;
  index_a: number;
  index_b: number;
  is_match: boolean;
  cat_a: string;
  cat_b: string;
}

export interface SubmitResultData {
  game_id: string;
  score: number;
  moves: number;
  pairs_found: number;
  speed_bonus: boolean;
  is_perfect: boolean;
}

// ══════════════════════════════════════════════
// Contract interactions — all require a wallet-connected client
// ══════════════════════════════════════════════

/**
 * Start a game on-chain. The contract uses gl.message.sender_address
 * to bind the game to the caller's wallet. Returns the card layout.
 */
export async function startGameOnChain(
  client: GenLayerClient,
  username: string,
  gridSize: number
): Promise<OnChainGameData> {
  const contractAddr = getContractAddress();
  const seed = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

  console.log("[DoubleFlip] Starting on-chain game...");

  const hash = await client.writeContract({
    address: contractAddr,
    functionName: "start_game",
    args: [username || "Anonymous", gridSize, seed],
    value: BigInt(0),
  });

  console.log("[DoubleFlip] start_game TX:", hash);

  const receipt = await client.waitForTransactionReceipt({
    hash,
    status: TransactionStatus.ACCEPTED,
    retries: 30,
    interval: 3000,
  });

  const raw = extractResult(receipt as Record<string, unknown>);
  if (raw) {
    const gameData = JSON.parse(raw) as OnChainGameData;
    if (gameData.game_id && gameData.cards) {
      console.log("[DoubleFlip] ✅ On-chain game started:", gameData.game_id);
      return gameData;
    }
  }

  throw new Error("Failed to parse game data from start_game receipt");
}

/**
 * Record a move (flip pair) on-chain. The contract verifies the caller
 * is the game owner and checks the move against the on-chain board.
 */
export async function recordMoveOnChain(
  client: GenLayerClient,
  gameId: string,
  indexA: number,
  indexB: number
): Promise<MoveResult> {
  const contractAddr = getContractAddress();

  const hash = await client.writeContract({
    address: contractAddr,
    functionName: "record_move",
    args: [gameId, indexA, indexB],
    value: BigInt(0),
  });

  const receipt = await client.waitForTransactionReceipt({
    hash,
    status: TransactionStatus.ACCEPTED,
    retries: 20,
    interval: 2000,
  });

  const raw = extractResult(receipt as Record<string, unknown>);
  if (raw) {
    return JSON.parse(raw) as MoveResult;
  }

  throw new Error("Failed to parse move result from record_move receipt");
}

/**
 * Submit the final result on-chain. The contract calculates the score
 * from its own recorded moves (not client-supplied), ensuring integrity.
 */
export async function submitResultOnChain(
  client: GenLayerClient,
  gameId: string,
  timeSeconds: number
): Promise<SubmitResultData> {
  const contractAddr = getContractAddress();

  const hash = await client.writeContract({
    address: contractAddr,
    functionName: "submit_result",
    args: [gameId, timeSeconds],
    value: BigInt(0),
  });

  const receipt = await client.waitForTransactionReceipt({
    hash,
    status: TransactionStatus.ACCEPTED,
    retries: 40,
    interval: 3000,
  });

  const raw = extractResult(receipt as Record<string, unknown>);
  if (raw) {
    return JSON.parse(raw) as SubmitResultData;
  }

  throw new Error("Failed to parse submit_result receipt");
}

/**
 * Read the leaderboard from the contract (no wallet needed).
 */
export async function getLeaderboardOnChain(): Promise<unknown[]> {
  const client = createReadClient();
  const contractAddr = getContractAddress();

  try {
    const result = await client.readContract({
      address: contractAddr,
      functionName: "get_leaderboard",
      args: [],
    });

    if (typeof result === "string") {
      const parsed = JSON.parse(result);
      return Array.isArray(parsed) ? parsed : [];
    }
    return [];
  } catch (err) {
    console.error("[DoubleFlip] Leaderboard fetch error:", err);
    return [];
  }
}

/**
 * Read total games count from the contract (no wallet needed).
 */
export async function getTotalGamesOnChain(): Promise<number> {
  const client = createReadClient();
  const contractAddr = getContractAddress();

  try {
    const result = await client.readContract({
      address: contractAddr,
      functionName: "get_total_games",
      args: [],
    });

    return typeof result === "number" ? result : Number(result) || 0;
  } catch {
    return 0;
  }
}

/**
 * Run AI review on-chain via Optimistic Democracy consensus.
 */
export async function runAIReviewOnChain(
  client: GenLayerClient,
  walletAddress: string
): Promise<{
  verdict: string;
  confidence: number;
  reason: string;
  penalty: string;
}> {
  const contractAddr = getContractAddress();

  const hash = await client.writeContract({
    address: contractAddr,
    functionName: "ai_review_player",
    args: [walletAddress],
    value: BigInt(0),
  });

  const receipt = await client.waitForTransactionReceipt({
    hash,
    status: TransactionStatus.ACCEPTED,
    retries: 60,
    interval: 5000,
  });

  const raw = extractResult(receipt as Record<string, unknown>);
  if (raw) {
    return JSON.parse(raw);
  }

  return {
    verdict: "clean",
    confidence: 50,
    reason: "Review completed",
    penalty: "none",
  };
}
