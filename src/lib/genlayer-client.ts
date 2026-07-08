// GenLayer client configuration for Studionet
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import type { TransactionStatus } from "genlayer-js/types";

// Studionet RPC endpoint
const STUDIONET_RPC = "https://studio.genlayer.com/api";

// Contract address - will be set after deployment
let CONTRACT_ADDRESS: string | null = null;

export function setContractAddress(address: string) {
  CONTRACT_ADDRESS = address;
  if (typeof window !== "undefined") {
    localStorage.setItem("doubleflip_contract", address);
  }
}

export function getContractAddress(): string | null {
  if (CONTRACT_ADDRESS) return CONTRACT_ADDRESS;
  if (typeof window !== "undefined") {
    const saved = localStorage.getItem("doubleflip_contract");
    if (saved) {
      CONTRACT_ADDRESS = saved;
      return saved;
    }
  }
  return null;
}

// Create client for read-only operations
export function createReadClient() {
  return createClient({
    chain: studionet,
    endpoint: STUDIONET_RPC,
  });
}

// Create client with account for write operations
export function createWriteClient(privateKey: `0x${string}`) {
  const account = createAccount(privateKey);
  return {
    client: createClient({
      chain: studionet,
      endpoint: STUDIONET_RPC,
      account,
    }),
    account,
  };
}

// Create client with address only (for MetaMask signing)
export function createMetaMaskClient(address: `0x${string}`) {
  return createClient({
    chain: studionet,
    endpoint: STUDIONET_RPC,
    account: address,
  });
}

// Generate a new private key
export function generatePrivateKey(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("")}` as `0x${string}`;
}

// Get or create a local wallet
export function getLocalWallet(): { privateKey: `0x${string}`; address: string } {
  if (typeof window === "undefined") {
    const pk = generatePrivateKey();
    const account = createAccount(pk);
    return { privateKey: pk, address: account.address };
  }
  
  let privateKey = localStorage.getItem("doubleflip_pk") as `0x${string}` | null;
  if (!privateKey) {
    privateKey = generatePrivateKey();
    localStorage.setItem("doubleflip_pk", privateKey);
  }
  
  const account = createAccount(privateKey);
  return { privateKey, address: account.address };
}

// Contract interaction types
export interface GameData {
  game_id: string;
  cards: string[];
  grid_size: number;
  seed_hash: string;
  phase: string;
  player_address: string;
  player_username: string;
}

export interface LeaderboardEntry {
  game_id: string;
  player_address: string;
  player_username: string;
  score: number;
  moves: number;
  time_seconds: number;
  pairs_found: number;
  grid_size: number;
  speed_bonus: boolean;
  is_perfect: boolean;
}

export interface PlayerStats {
  username: string;
  wallet_address: string;
  games_played: number;
  best_score: number;
  current_streak: number;
  best_streak: number;
  status: string;
}

// Type helper for contract address
type ContractAddress = `0x${string}`;

// Contract methods
export async function startGameOnChain(
  client: ReturnType<typeof createClient>,
  contractAddress: ContractAddress,
  username: string,
  walletAddress: string,
  gridSize: number
): Promise<GameData> {
  const seed = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  
  const txHash = await client.writeContract({
    address: contractAddress,
    functionName: "start_game",
    args: [username, walletAddress, gridSize, seed],
    value: BigInt(0),
  });

  const receipt = await client.waitForTransactionReceipt({
    hash: txHash,
    status: "ACCEPTED" as TransactionStatus,
    retries: 50,
    interval: 3000,
  });

  // Parse result from receipt
  const resultData = receipt.data?.result;
  if (typeof resultData === "string") {
    return JSON.parse(resultData);
  }
  throw new Error("Failed to start game on-chain");
}

export async function submitResultOnChain(
  client: ReturnType<typeof createClient>,
  contractAddress: ContractAddress,
  gameId: string,
  walletAddress: string,
  moves: number,
  timeSeconds: number,
  pairsFound: number
): Promise<{ score: number; speed_bonus: boolean; is_perfect: boolean }> {
  const txHash = await client.writeContract({
    address: contractAddress,
    functionName: "submit_result",
    args: [gameId, walletAddress, moves, timeSeconds, pairsFound],
    value: BigInt(0),
  });

  const receipt = await client.waitForTransactionReceipt({
    hash: txHash,
    status: "ACCEPTED" as TransactionStatus,
    retries: 50,
    interval: 3000,
  });

  const resultData = receipt.data?.result;
  if (typeof resultData === "string") {
    return JSON.parse(resultData);
  }
  throw new Error("Failed to submit result on-chain");
}

export async function getLeaderboardOnChain(
  client: ReturnType<typeof createClient>,
  contractAddress: ContractAddress
): Promise<LeaderboardEntry[]> {
  const result = await client.readContract({
    address: contractAddress,
    functionName: "get_leaderboard",
    args: [50],
  });

  if (typeof result === "string") {
    const parsed = JSON.parse(result);
    return Array.isArray(parsed) ? parsed.map((entry: string) => 
      typeof entry === "string" ? JSON.parse(entry) : entry
    ) : [];
  }
  return [];
}

export async function getPlayerStatsOnChain(
  client: ReturnType<typeof createClient>,
  contractAddress: ContractAddress,
  walletAddress: string
): Promise<PlayerStats> {
  const result = await client.readContract({
    address: contractAddress,
    functionName: "get_player_stats",
    args: [walletAddress],
  });

  if (typeof result === "string") {
    return JSON.parse(result);
  }
  throw new Error("Failed to get player stats");
}

export async function runAIReviewOnChain(
  client: ReturnType<typeof createClient>,
  contractAddress: ContractAddress,
  walletAddress: string
): Promise<{
  verdict: string;
  confidence: number;
  reason: string;
  penalty: string;
}> {
  const txHash = await client.writeContract({
    address: contractAddress,
    functionName: "ai_review_player",
    args: [walletAddress],
    value: BigInt(0),
  });

  const receipt = await client.waitForTransactionReceipt({
    hash: txHash,
    status: "ACCEPTED" as TransactionStatus,
    retries: 100,
    interval: 5000,
  });

  const resultData = receipt.data?.result;
  if (typeof resultData === "string") {
    return JSON.parse(resultData);
  }
  throw new Error("Failed to run AI review");
}
