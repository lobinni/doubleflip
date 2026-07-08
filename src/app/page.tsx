"use client";

import { useState, useEffect } from "react";
import { WalletProvider, useWallet } from "@/components/WalletProvider";
import GameBoard from "@/components/GameBoard";
import GameComplete from "@/components/GameComplete";
import Leaderboard from "@/components/Leaderboard";
import type { GameResult } from "@/components/GameBoard";

type Screen = "menu" | "playing" | "complete" | "leaderboard";

function GameApp() {
  const { isConnected, shortAddress, connect, disconnect, isLoading, error: walletError, contractAddress } = useWallet();
  const [screen, setScreen] = useState<Screen>("menu");
  const [gridSize, setGridSize] = useState(4);
  const [playerName, setPlayerName] = useState("");
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [totalGames, setTotalGames] = useState(0);
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; delay: number }>>([]);

  useEffect(() => {
    const newParticles = Array.from({ length: 25 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 5,
    }));
    setParticles(newParticles);

    // Read total games from on-chain
    import("genlayer-js").then(({ createClient }) => {
      import("genlayer-js/chains").then(({ studionet }) => {
        const c = createClient({ chain: studionet, endpoint: "https://studio.genlayer.com/api" });
        c.readContract({
          address: "0x21Cdae1422D8d620e9793ac7048c84B8a94441a1" as `0x${string}`,
          functionName: "get_total_games",
          args: [],
        }).then((r: unknown) => {
          setTotalGames(typeof r === "number" ? r : Number(r) || 0);
        }).catch(() => {});
      });
    }).catch(() => {});
  }, []);

  function handleStartGame() {
    if (!isConnected) {
      connect();
      return;
    }
    setGameKey(prev => prev + 1);
    setScreen("playing");
  }

  function handleGameComplete(result: GameResult) {
    setGameResult(result);
    setScreen("complete");
  }

  function handlePlayAgain() {
    setGameKey(prev => prev + 1);
    setGameResult(null);
    setScreen("playing");
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white relative overflow-hidden">
      {/* Animated Background */}
      <div className="fixed inset-0 z-0">
        <div className="absolute inset-0 bg-gradient-to-br from-gray-950 via-indigo-950/20 to-gray-950" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_80%,rgba(99,102,241,0.1),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(236,72,153,0.08),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(34,211,238,0.05),transparent_50%)]" />

        {particles.map(p => (
          <div
            key={p.id}
            className="absolute w-1 h-1 bg-indigo-400/30 rounded-full animate-float"
            style={{
              left: `${p.x}%`,
              top: `${p.y}%`,
              animationDelay: `${p.delay}s`,
              animationDuration: `${3 + p.delay}s`,
            }}
          />
        ))}

        <div className="absolute inset-0 opacity-[0.02]" style={{
          backgroundImage: `linear-gradient(rgba(99,102,241,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.5) 1px, transparent 1px)`,
          backgroundSize: "50px 50px",
        }} />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="py-4 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <button
              onClick={() => { setScreen("menu"); setGameResult(null); }}
              className="flex items-center gap-2 group cursor-pointer"
            >
              <div className="text-2xl sm:text-3xl animate-float">🎴</div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 group-hover:from-indigo-300 group-hover:to-pink-300 transition-all">
                  Double Flip
                </h1>
                <p className="text-[9px] sm:text-[10px] text-gray-500 -mt-0.5 tracking-widest uppercase">
                  on GenLayer
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Network Status */}
              <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-900/80 rounded-full border border-gray-800">
                <div className={`w-2 h-2 rounded-full animate-pulse ${contractAddress ? "bg-emerald-400" : "bg-yellow-400"}`} />
                <span className="text-[10px] text-gray-400 uppercase tracking-wider">
                  {contractAddress ? "On-Chain" : "Offline"}
                </span>
              </div>

              {/* Wallet Connection */}
              {isConnected ? (
                <button
                  onClick={disconnect}
                  className="flex items-center gap-2 px-3 py-1.5 bg-gray-900/80 rounded-full border border-gray-800 hover:border-gray-600 transition-colors cursor-pointer"
                >
                  <div className="w-2 h-2 bg-emerald-400 rounded-full" />
                  <span className="text-[10px] text-gray-300 font-mono">{shortAddress}</span>
                  <span className="text-[10px]">🦊</span>
                </button>
              ) : (
                <button
                  onClick={connect}
                  disabled={isLoading}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 rounded-full text-[10px] font-medium text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? "..." : "🦊 Connect"}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-6 pb-8 flex items-start justify-center">
          <div className="w-full max-w-5xl pt-2 sm:pt-4">

            {/* ───── Menu Screen ───── */}
            {screen === "menu" && (
              <div className="max-w-2xl mx-auto">
                {/* Hero */}
                <div className="text-center mb-8 sm:mb-10">
                  <div className="relative inline-block mb-4">
                    <div className="flex items-center justify-center gap-1">
                      <div className="text-5xl sm:text-7xl animate-float" style={{ animationDelay: "0s" }}>🎴</div>
                      <div className="text-5xl sm:text-7xl animate-float" style={{ animationDelay: "0.3s" }}>🎴</div>
                    </div>
                    <div className="absolute -top-2 -right-2 text-xl animate-pulse">✨</div>
                    <div className="absolute -bottom-1 -left-2 text-lg" style={{ animationDelay: "1s" }}>⛓️</div>
                  </div>
                  <h2 className="text-4xl sm:text-5xl font-bold mb-3 text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 animate-gradient">
                    Double Flip
                  </h2>
                  <p className="text-gray-400 text-sm sm:text-base max-w-md mx-auto leading-relaxed">
                    Match pairs of GenLayer cats in this on-chain memory game.
                    Provably random • AI anti-cheat • Immutable scores
                  </p>
                </div>

                {/* Player Name */}
                <div className="mb-6">
                  <label className="block text-xs text-gray-400 mb-2 uppercase tracking-wider text-center">
                    Your Name
                  </label>
                  <input
                    type="text"
                    value={playerName}
                    onChange={e => setPlayerName(e.target.value)}
                    placeholder="Enter your name..."
                    className="w-full px-4 py-3 bg-gray-900/80 border border-gray-700 rounded-xl text-center text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-colors"
                    maxLength={20}
                  />
                </div>

                {/* Grid Size Selection */}
                <div className="mb-8">
                  <label className="block text-xs text-gray-400 mb-3 uppercase tracking-wider text-center">
                    Select Difficulty
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setGridSize(4)}
                      className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                        gridSize === 4
                          ? "border-indigo-500 bg-indigo-500/10 shadow-lg shadow-indigo-500/20"
                          : "border-gray-700 bg-gray-900/50 hover:border-gray-600"
                      }`}
                    >
                      <div className="text-2xl mb-1">🟢</div>
                      <div className="font-bold text-white">4×4 Grid</div>
                      <div className="text-xs text-gray-400">8 pairs • Easy</div>
                    </button>
                    <button
                      onClick={() => setGridSize(6)}
                      className={`p-4 rounded-xl border-2 transition-all cursor-pointer ${
                        gridSize === 6
                          ? "border-pink-500 bg-pink-500/10 shadow-lg shadow-pink-500/20"
                          : "border-gray-700 bg-gray-900/50 hover:border-gray-600"
                      }`}
                    >
                      <div className="text-2xl mb-1">🔴</div>
                      <div className="font-bold text-white">6×6 Grid</div>
                      <div className="text-xs text-gray-400">18 pairs • Hard</div>
                    </button>
                  </div>
                </div>

                {/* Start Button */}
                <button
                  onClick={handleStartGame}
                  disabled={isLoading}
                  className="w-full py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white rounded-xl font-bold text-lg hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 transition-all shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:scale-[1.02] active:scale-[0.98] animate-pulse-glow cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? "Connecting MetaMask..." : isConnected ? "🎮 Start Game" : "🦊 Connect MetaMask & Play"}
                </button>
                {walletError && (
                  <p className="text-xs text-red-400 text-center mt-2">{walletError}</p>
                )}

                {/* Leaderboard Button */}
                <button
                  onClick={() => setScreen("leaderboard")}
                  className="w-full mt-4 py-3 bg-gray-900/80 border border-gray-700 rounded-xl text-sm font-medium text-gray-300 hover:text-white hover:border-indigo-500/40 transition-all cursor-pointer"
                >
                  🏆 View Leaderboard
                </button>

                {/* Feature Pills */}
                <div className="grid grid-cols-3 gap-3 mt-8">
                  <div className="bg-gray-900/60 rounded-xl p-3 text-center border border-gray-800/50 hover:border-indigo-500/30 transition-colors">
                    <div className="text-xl mb-1">🎲</div>
                    <div className="text-[10px] text-gray-400 font-medium">Provably<br />Random</div>
                  </div>
                  <div className="bg-gray-900/60 rounded-xl p-3 text-center border border-gray-800/50 hover:border-purple-500/30 transition-colors">
                    <div className="text-xl mb-1">🤖</div>
                    <div className="text-[10px] text-gray-400 font-medium">AI Anti<br />Cheat</div>
                  </div>
                  <div className="bg-gray-900/60 rounded-xl p-3 text-center border border-gray-800/50 hover:border-pink-500/30 transition-colors">
                    <div className="text-xl mb-1">⛓️</div>
                    <div className="text-[10px] text-gray-400 font-medium">On-Chain<br />Scores</div>
                  </div>
                </div>

                {/* Scoring Formula */}
                <div className="mt-6 bg-gradient-to-r from-indigo-500/5 via-purple-500/5 to-pink-500/5 rounded-xl p-4 border border-gray-800/50">
                  <div className="text-center">
                    <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">Scoring Formula</div>
                    <div className="font-mono text-sm text-indigo-300">
                      Score = (Pairs × 1000) − (Moves × 10) − (Time × 5)
                    </div>
                    <div className="flex justify-center gap-4 mt-2 text-[10px] text-gray-500">
                      <span>⚡ Speed: ×1.5</span>
                      <span>💎 Perfect: ×1.25</span>
                    </div>
                  </div>
                </div>

                {/* GenLayer Badge */}
                <div className="mt-8 text-center">
                  <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900/60 rounded-full border border-gray-800/50">
                    <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                    <span className="text-[10px] text-gray-500 uppercase tracking-widest">
                      Powered by GenLayer
                    </span>
                    <span className="text-xs">⛓️</span>
                  </div>
                </div>
              </div>
            )}

            {/* ───── Playing Screen ───── */}
            {screen === "playing" && (
              <GameBoard
                key={gameKey}
                gridSize={gridSize}
                playerName={playerName || "Anonymous"}
                onGameComplete={handleGameComplete}
                onBack={() => setScreen("menu")}
              />
            )}

            {/* ───── Complete Screen ───── */}
            {screen === "complete" && gameResult && (
              <GameComplete
                result={gameResult}
                playerName={playerName || "Anonymous"}
                onPlayAgain={handlePlayAgain}
                onBackToMenu={() => { setScreen("menu"); setGameResult(null); }}
              />
            )}

            {/* ───── Leaderboard Screen ───── */}
            {screen === "leaderboard" && (
              <Leaderboard onBack={() => setScreen("menu")} />
            )}
          </div>
        </main>

        {/* Footer */}
        <footer className="py-4 px-4 text-center">
          <div className="flex items-center justify-center gap-3 text-[10px] text-gray-600">
            <span>Double Flip</span>
            <span>•</span>
            <span>GenLayer Blockchain</span>
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function Home() {
  return (
    <WalletProvider>
      <GameApp />
    </WalletProvider>
  );
}
