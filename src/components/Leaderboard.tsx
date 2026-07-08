"use client";

import { useState, useEffect } from "react";
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";
import { formatTime } from "@/lib/game-logic";

const STUDIONET_RPC = "https://studio.genlayer.com/api";
const CONTRACT_ADDRESS = "0x21Cdae1422D8d620e9793ac7048c84B8a94441a1";

interface OnChainEntry {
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

interface LeaderboardProps {
  onBack: () => void;
}

export default function Leaderboard({ onBack }: LeaderboardProps) {
  const [entries, setEntries] = useState<OnChainEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalGames, setTotalGames] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchFromChain();
  }, []);

  async function fetchFromChain() {
    setLoading(true);
    setError(null);

    try {
      const client = createClient({ chain: studionet, endpoint: STUDIONET_RPC });

      // Read leaderboard
      const lbRaw = await client.readContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        functionName: "get_leaderboard",
        args: [],
      });

      if (typeof lbRaw === "string") {
        const parsed = JSON.parse(lbRaw);
        if (Array.isArray(parsed)) {
          setEntries(parsed);
        }
      }

      // Read total games
      const totalRaw = await client.readContract({
        address: CONTRACT_ADDRESS as `0x${string}`,
        functionName: "get_total_games",
        args: [],
      });
      setTotalGames(typeof totalRaw === "number" ? totalRaw : Number(totalRaw) || 0);
    } catch (err) {
      console.error("[DoubleFlip] Leaderboard fetch error:", err);
      setError("Could not load leaderboard from blockchain");
    } finally {
      setLoading(false);
    }
  }

  const getMedalEmoji = (rank: number) => {
    switch (rank) {
      case 0: return "🥇";
      case 1: return "🥈";
      case 2: return "🥉";
      default: return `#${rank + 1}`;
    }
  };

  const getRankStyle = (rank: number) => {
    switch (rank) {
      case 0: return "from-yellow-500/20 to-amber-500/10 border-yellow-500/30";
      case 1: return "from-gray-300/20 to-gray-400/10 border-gray-400/30";
      case 2: return "from-amber-600/20 to-orange-500/10 border-amber-600/30";
      default: return "from-gray-800/40 to-gray-900/40 border-gray-700/20";
    }
  };

  const shortAddr = (addr: string) =>
    addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : "";

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-500 mb-2">
          🏆 Leaderboard
        </h2>
        <p className="text-gray-400 text-sm">Top Double Flip players on GenLayer</p>
        {totalGames > 0 && (
          <p className="text-gray-500 text-xs mt-1">{totalGames} games played on-chain</p>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="flex justify-center gap-2 mb-4">
            <div className="text-3xl animate-float" style={{ animationDelay: "0s" }}>🎴</div>
            <div className="text-3xl animate-float" style={{ animationDelay: "0.2s" }}>🎴</div>
          </div>
          <p className="text-gray-400">Reading from blockchain...</p>
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <div className="text-5xl mb-4">⚠️</div>
          <p className="text-gray-300 text-lg mb-2">{error}</p>
          <button onClick={fetchFromChain} className="mt-3 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm hover:bg-indigo-500 cursor-pointer">
            Retry
          </button>
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-6xl mb-4">🎮</div>
          <p className="text-gray-300 text-lg mb-2">No scores yet!</p>
          <p className="text-gray-500 text-sm">Be the first to play and claim the throne.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, index) => (
            <div
              key={`${entry.game_id}-${index}`}
              className={`bg-gradient-to-r ${getRankStyle(index)} backdrop-blur-sm rounded-xl p-4 border transition-all hover:scale-[1.02] hover:shadow-lg`}
            >
              <div className="flex items-center gap-4">
                {/* Rank */}
                <div className="text-2xl font-bold min-w-[2.5rem] text-center">
                  {index < 3 ? getMedalEmoji(index) : <span className="text-gray-500 text-lg">{getMedalEmoji(index)}</span>}
                </div>

                {/* Player info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white truncate">{entry.player || "Anonymous"}</span>
                    {entry.is_perfect && (
                      <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded-full border border-amber-500/30">💎</span>
                    )}
                    {entry.speed_bonus && (
                      <span className="text-[10px] bg-cyan-500/20 text-cyan-400 px-1.5 py-0.5 rounded-full border border-cyan-500/30">⚡</span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400 mt-1">
                    <span>🎯 {entry.pairs} pairs</span>
                    <span>👆 {entry.moves} moves</span>
                    <span>⏱️ {formatTime(entry.time)}</span>
                    <span className="hidden sm:inline">📐 {entry.grid}×{entry.grid}</span>
                    {entry.address && (
                      <span className="hidden sm:inline font-mono text-gray-600">{shortAddr(entry.address)}</span>
                    )}
                  </div>
                </div>

                {/* Score */}
                <div className="text-right">
                  <div className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-400">
                    {entry.score.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-gray-500 uppercase tracking-wider">points</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* On-chain badge */}
      {!loading && entries.length > 0 && (
        <div className="mt-6 text-center">
          <a
            href={`https://explorer-studio.genlayer.com/address/${CONTRACT_ADDRESS}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-[10px] text-gray-500 hover:text-indigo-400 transition-colors"
          >
            <div className="w-1.5 h-1.5 bg-emerald-400 rounded-full" />
            Data from GenLayer blockchain ↗
          </a>
        </div>
      )}

      <div className="mt-6 text-center">
        <button
          onClick={onBack}
          className="px-6 py-2 bg-gray-900/80 border border-gray-700 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:border-indigo-500/40 transition-all cursor-pointer"
        >
          ← Back to Menu
        </button>
      </div>
    </div>
  );
}
