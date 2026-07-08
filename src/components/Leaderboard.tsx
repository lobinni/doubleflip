"use client";

import { useState, useEffect } from "react";
import { formatTime } from "@/lib/game-logic";

interface LeaderboardEntry {
  id: number;
  playerName: string;
  playerAddress: string;
  score: number;
  moves: number;
  timeSeconds: number;
  pairsFound: number;
  gridSize: number;
  flagged: boolean;
  createdAt: string;
}

interface LeaderboardProps {
  onBack: () => void;
}

export default function Leaderboard({ onBack }: LeaderboardProps) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeaderboard();
  }, []);

  async function fetchLeaderboard() {
    try {
      const res = await fetch("/api/leaderboard");
      const data = await res.json();
      setEntries(data.leaderboard || []);
    } catch {
      console.error("Failed to fetch leaderboard");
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

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-orange-400 to-pink-500 mb-2">
          🏆 Leaderboard
        </h2>
        <p className="text-gray-400 text-sm">Top Double Flip players on GenLayer</p>
      </div>

      {loading ? (
        <div className="text-center py-12">
          <div className="flex justify-center gap-2 mb-4">
            <div className="text-3xl animate-float" style={{ animationDelay: "0s" }}>🎴</div>
            <div className="text-3xl animate-float" style={{ animationDelay: "0.2s" }}>🎴</div>
          </div>
          <p className="text-gray-400">Loading rankings...</p>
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
              key={entry.id}
              className={`bg-gradient-to-r ${getRankStyle(index)} backdrop-blur-sm rounded-xl p-4 border transition-all hover:scale-[1.02] hover:shadow-lg`}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="flex items-center gap-4">
                {/* Rank */}
                <div className="text-2xl font-bold min-w-[2.5rem] text-center">
                  {typeof getMedalEmoji(index) === "string" && index < 3
                    ? getMedalEmoji(index)
                    : <span className="text-gray-500 text-lg">{getMedalEmoji(index)}</span>
                  }
                </div>

                {/* Player info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white truncate">
                      {entry.playerName || "Anonymous"}
                    </span>
                    {entry.flagged && (
                      <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full border border-red-500/30">
                        ⚠️ Flagged
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-gray-400 mt-1">
                    <span>🎯 {entry.pairsFound} pairs</span>
                    <span>👆 {entry.moves} moves</span>
                    <span>⏱️ {formatTime(entry.timeSeconds)}</span>
                    <span className="hidden sm:inline">📐 {entry.gridSize}×{entry.gridSize}</span>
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

      <div className="mt-8 text-center">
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
