import { useState, useEffect } from "react";
import { WalletProvider, useWallet } from "./components/WalletProvider";
import GameBoard from "./components/GameBoard";
import GameComplete from "./components/GameComplete";
import Leaderboard from "./components/Leaderboard";
import { type GameResult } from "./lib/game-logic";
import { getTotalGamesOnChain } from "./lib/genlayer-client";

type Screen = "menu" | "playing" | "complete" | "leaderboard";

function GameApp() {
  const {
    isConnected,
    shortAddress,
    connect,
    disconnect,
    isLoading: walletLoading,
    error: walletError,
    contractAddress,
  } = useWallet();

  const [screen, setScreen] = useState<Screen>("menu");
  const [gridSize, setGridSize] = useState(4);
  const [playerName, setPlayerName] = useState("");
  const [gameResult, setGameResult] = useState<GameResult | null>(null);
  const [gameKey, setGameKey] = useState(0);
  const [totalGames, setTotalGames] = useState(0);
  const [particles, setParticles] = useState<
    Array<{ id: number; x: number; y: number; delay: number }>
  >([]);

  useEffect(() => {
    const newParticles = Array.from({ length: 25 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 5,
    }));
    setParticles(newParticles);

    getTotalGamesOnChain()
      .then((n) => setTotalGames(n))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (screen === "menu") {
      getTotalGamesOnChain()
        .then((n) => setTotalGames(n))
        .catch(() => {});
    }
  }, [screen]);

  function handleStartGame() {
    if (!isConnected) {
      connect();
      return;
    }
    setGameKey((prev) => prev + 1);
    setScreen("playing");
  }

  function handleGameComplete(result: GameResult) {
    setGameResult(result);
    setScreen("complete");
  }

  function handlePlayAgain() {
    setGameKey((prev) => prev + 1);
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

        {particles.map((p) => (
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

        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `linear-gradient(rgba(99,102,241,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(99,102,241,0.5) 1px, transparent 1px)`,
            backgroundSize: "50px 50px",
          }}
        />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col">
        {/* Header */}
        <header className="py-4 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto flex items-center justify-between">
            <button
              onClick={() => {
                setScreen("menu");
                setGameResult(null);
              }}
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
                <div
                  className={`w-2 h-2 rounded-full animate-pulse ${contractAddress ? "bg-emerald-400" : "bg-yellow-400"}`}
                />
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
                  <span className="text-[10px] text-gray-400 font-mono">
                    {shortAddress}
                  </span>
                </button>
              ) : (
                <button
                  onClick={connect}
                  disabled={walletLoading}
                  className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600/80 rounded-full border border-indigo-500/50 hover:bg-indigo-500/80 transition-colors cursor-pointer text-[10px] text-white font-bold uppercase tracking-wider disabled:opacity-50"
                >
                  {walletLoading ? "Connecting…" : "🦊 Connect Wallet"}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex items-center justify-center px-4 pb-8">
          {/* ───── Menu Screen ───── */}
          {screen === "menu" && (
            <div className="w-full max-w-md mx-auto space-y-6 animate-slide-up">
              {/* Hero */}
              <div className="text-center mb-8">
                <div className="flex justify-center items-end gap-1 mb-4">
                  <div className="relative">
                    <div className="text-5xl animate-float" style={{ animationDelay: "0s" }}>🎴</div>
                    <div className="text-5xl animate-float" style={{ animationDelay: "0.5s" }}>🎴</div>
                  </div>
                  <div className="text-lg mb-2">✨</div>
                  <div className="text-sm mb-3 opacity-60">⛓️</div>
                </div>
                <h2 className="text-4xl sm:text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 mb-3">
                  Double Flip
                </h2>
                <p className="text-gray-400 text-sm leading-relaxed">
                  Match pairs of GenLayer cats in this on-chain memory game.
                  <br />
                  <span className="text-gray-500 text-xs">
                    Provably random • AI anti-cheat • Immutable scores
                  </span>
                </p>
                {totalGames > 0 && (
                  <p className="text-gray-600 text-xs mt-2">
                    {totalGames} games played on-chain
                  </p>
                )}
              </div>

              {/* Player Name */}
              <div>
                <label className="block text-xs text-gray-500 mb-2 text-center uppercase tracking-wider">
                  Your Name
                </label>
                <input
                  type="text"
                  value={playerName}
                  onChange={(e) => setPlayerName(e.target.value)}
                  placeholder="Enter your name..."
                  className="w-full px-4 py-3 bg-gray-900/80 border border-gray-700 rounded-xl text-center text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 transition-colors"
                  maxLength={20}
                />
              </div>

              {/* Grid Size Selection */}
              <div>
                <label className="block text-xs text-gray-500 mb-3 text-center uppercase tracking-wider">
                  Select Difficulty
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setGridSize(4)}
                    className={`py-4 rounded-xl border-2 transition-all cursor-pointer ${
                      gridSize === 4
                        ? "border-indigo-500 bg-indigo-500/20 text-white shadow-lg shadow-indigo-500/20"
                        : "border-gray-700 bg-gray-900/50 text-gray-400 hover:border-gray-600"
                    }`}
                  >
                    <div className="text-2xl mb-1">4×4</div>
                    <div className="text-xs opacity-70">8 pairs • Easy</div>
                  </button>
                  <button
                    onClick={() => setGridSize(6)}
                    className={`py-4 rounded-xl border-2 transition-all cursor-pointer ${
                      gridSize === 6
                        ? "border-pink-500 bg-pink-500/20 text-white shadow-lg shadow-pink-500/20"
                        : "border-gray-700 bg-gray-900/50 text-gray-400 hover:border-gray-600"
                    }`}
                  >
                    <div className="text-2xl mb-1">6×6</div>
                    <div className="text-xs opacity-70">18 pairs • Hard</div>
                  </button>
                </div>
              </div>

              {/* Start / Connect Button */}
              <button
                onClick={handleStartGame}
                disabled={walletLoading}
                className="w-full py-4 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 text-white font-bold text-lg rounded-xl hover:from-indigo-500 hover:via-purple-500 hover:to-pink-500 transition-all cursor-pointer active:scale-95 shadow-lg shadow-purple-500/30 animate-pulse-glow disabled:opacity-50"
              >
                {walletLoading
                  ? "⏳ Connecting Wallet..."
                  : isConnected
                    ? "🎮 Start Game"
                    : "🦊 Connect Wallet to Play"}
              </button>

              {/* Wallet Error */}
              {walletError && (
                <div className="bg-red-500/10 rounded-xl p-3 border border-red-500/20 text-center">
                  <span className="text-xs text-red-400">{walletError}</span>
                </div>
              )}

              {/* Connected wallet info */}
              {isConnected && (
                <div className="bg-emerald-500/10 rounded-xl p-3 border border-emerald-500/20 text-center">
                  <span className="text-xs text-emerald-400">
                    ✅ Wallet connected: {shortAddress}
                  </span>
                </div>
              )}

              {/* Leaderboard Button */}
              <button
                onClick={() => setScreen("leaderboard")}
                className="w-full py-3 bg-gray-900/80 border border-gray-700 text-gray-300 font-bold rounded-xl hover:bg-gray-800/80 hover:border-gray-600 transition-all cursor-pointer active:scale-95"
              >
                🏆 Leaderboard
              </button>

              {/* Feature Pills */}
              <div className="flex justify-center gap-3 flex-wrap">
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900/60 rounded-full border border-gray-800 text-xs text-gray-400">
                  <span>🎲</span>
                  <span>Provably<br />Random</span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900/60 rounded-full border border-gray-800 text-xs text-gray-400">
                  <span>🤖</span>
                  <span>AI Anti<br />Cheat</span>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900/60 rounded-full border border-gray-800 text-xs text-gray-400">
                  <span>⛓️</span>
                  <span>On-Chain<br />Scores</span>
                </div>
              </div>

              {/* On-Chain Integrity Info */}
              <div className="bg-emerald-500/5 rounded-xl p-4 border border-emerald-500/20 text-center space-y-2">
                <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider">
                  ⛓️ On-Chain Integrity
                </div>
                <div className="text-[11px] text-gray-400 space-y-1">
                  <p>• Board generated by contract via <code className="text-emerald-400/70">start_game()</code></p>
                  <p>• Every flip pair recorded via <code className="text-emerald-400/70">record_move()</code></p>
                  <p>• Score calculated from on-chain moves by <code className="text-emerald-400/70">submit_result()</code></p>
                  <p>• Games bound to caller via <code className="text-emerald-400/70">gl.message.sender_address</code></p>
                </div>
              </div>

              {/* Scoring Formula */}
              <div className="bg-gray-900/60 rounded-xl p-4 border border-gray-800 text-center">
                <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">
                  Scoring Formula
                </div>
                <div className="text-xs text-gray-300 font-mono mb-2">
                  Score = (Pairs × 1000) − (Moves × 10) − (Time × 5)
                </div>
                <div className="flex justify-center gap-3 text-[10px] text-gray-500">
                  <span>⚡ Speed: ×1.5</span>
                  <span>💎 Perfect: ×1.25</span>
                </div>
              </div>

              {/* GenLayer Badge */}
              <div className="text-center">
                <a
                  href="https://genlayer.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-[10px] text-gray-600 hover:text-gray-400 transition-colors"
                >
                  <span>Powered by GenLayer</span>
                  <span>⛓️</span>
                </a>
              </div>
            </div>
          )}

          {/* ───── Playing Screen ───── */}
          {screen === "playing" && (
            <GameBoard
              key={gameKey}
              gridSize={gridSize}
              playerName={playerName}
              onGameComplete={handleGameComplete}
              onBack={() => setScreen("menu")}
            />
          )}

          {/* ───── Complete Screen ───── */}
          {screen === "complete" && gameResult && (
            <GameComplete
              result={gameResult}
              playerName={playerName}
              onPlayAgain={handlePlayAgain}
              onBackToMenu={() => {
                setScreen("menu");
                setGameResult(null);
              }}
            />
          )}

          {/* ───── Leaderboard Screen ───── */}
          {screen === "leaderboard" && (
            <Leaderboard onBack={() => setScreen("menu")} />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <WalletProvider>
      <GameApp />
    </WalletProvider>
  );
}
