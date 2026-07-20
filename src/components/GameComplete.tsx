import { useState } from "react";
import { formatTime, type GameResult } from "../lib/game-logic";
import { submitResultOnChain, runAIReviewOnChain } from "../lib/genlayer-client";
import { useWallet } from "./WalletProvider";

interface GameCompleteProps {
  result: GameResult;
  playerName: string;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export default function GameComplete({
  result,
  playerName: _playerName,
  onPlayAgain,
  onBackToMenu,
}: GameCompleteProps) {
  void _playerName;

  const { client, isConnected, address } = useWallet();

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  const [scanning, setScanning] = useState(false);
  const [scanComplete, setScanComplete] = useState(false);
  const [verdict, setVerdict] = useState<string | null>(null);
  const [verdictDetails, setVerdictDetails] = useState<{
    reason: string;
    confidence: number;
    penalty: string;
  } | null>(null);

  const efficiency =
    result.moves > 0
      ? Math.round((result.pairsFound / result.moves) * 100)
      : 0;
  const isPerfect = result.moves === result.totalPairs;
  const hasSpeedBonus =
    result.timeSeconds <= 30 && result.pairsFound === result.totalPairs;
  const hasOnChainGame = !!(result.onChainGameId && isConnected && client);

  // ══════════════════════════════════════════════
  // Submit result on-chain via connected wallet
  // ══════════════════════════════════════════════
  async function handleSubmitScore() {
    if (!hasOnChainGame || !client) {
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      console.log(
        "[DoubleFlip] Submitting result on-chain for:",
        result.onChainGameId
      );

      const submitResult = await submitResultOnChain(
        client,
        result.onChainGameId!,
        result.timeSeconds
      );

      console.log("[DoubleFlip] ✅ Result submitted:", submitResult);
      setTxHash(result.onChainGameId);
      setSubmitted(true);
    } catch (err) {
      console.error("[DoubleFlip] ❌ Submit error:", err);
      setSubmitError(
        err instanceof Error ? err.message : "Failed to submit on-chain"
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ══════════════════════════════════════════════
  // AI anti-cheat scan
  // ══════════════════════════════════════════════
  async function handleAntiCheatScan() {
    setScanning(true);

    if (hasOnChainGame && client && address) {
      try {
        console.log("[DoubleFlip] Running AI review on-chain for:", address);
        const reviewResult = await runAIReviewOnChain(client, address);

        setScanning(false);
        setScanComplete(true);
        setVerdict(reviewResult.verdict || "clean");
        setVerdictDetails({
          reason: reviewResult.reason || "Analysis complete",
          confidence: reviewResult.confidence ?? 0,
          penalty: reviewResult.penalty || "none",
        });
      } catch (err) {
        console.error("[DoubleFlip] ❌ AI review error:", err);
        runLocalHeuristic();
      }
    } else {
      runLocalHeuristic();
    }
  }

  function runLocalHeuristic() {
    setTimeout(() => {
      setScanning(false);
      setScanComplete(true);
      if (isPerfect && result.timeSeconds < 5) {
        setVerdict("cheating");
        setVerdictDetails({
          reason: "IMPOSSIBLE_SPEED",
          confidence: 98,
          penalty: "ban",
        });
      } else if (isPerfect && result.timeSeconds < 10) {
        setVerdict("suspicious");
        setVerdictDetails({
          reason: "STATISTICAL_ANOMALY",
          confidence: 75,
          penalty: "warning",
        });
      } else {
        setVerdict("clean");
        setVerdictDetails({
          reason: "No suspicious patterns detected",
          confidence: 95,
          penalty: "none",
        });
      }
    }, 2500);
  }

  const getStarRating = () => {
    if (result.score >= 7000) return "⭐⭐⭐";
    if (result.score >= 5000) return "⭐⭐";
    if (result.score >= 2000) return "⭐";
    return "💪";
  };

  const penaltyColor = (p: string) =>
    p === "ban"
      ? "text-red-400"
      : p === "warning"
        ? "text-yellow-400"
        : "text-emerald-400";

  return (
    <div className="w-full max-w-md mx-auto space-y-6 animate-slide-up">
      {/* Header */}
      <div className="text-center">
        <div className="flex justify-center gap-2 mb-3">
          <div className="text-4xl animate-float" style={{ animationDelay: "0s" }}>🎴</div>
          <div className="text-4xl animate-float" style={{ animationDelay: "0.3s" }}>🎴</div>
        </div>
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 mb-2">
          Game Complete!
        </h2>
        <p className="text-2xl">{getStarRating()}</p>
      </div>

      {/* Score Card */}
      <div className="bg-gray-900/80 rounded-2xl p-6 border border-gray-800">
        <div className="text-center mb-4">
          <div className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 animate-gradient">
            {result.score.toLocaleString()}
          </div>
          <div className="text-sm text-gray-400 mt-1">Total Score</div>
        </div>
        {(hasSpeedBonus || isPerfect) && (
          <div className="flex justify-center gap-2 mb-4">
            {hasSpeedBonus && (
              <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-1 rounded-full border border-blue-500/30">
                ⚡ Speed ×1.5
              </span>
            )}
            {isPerfect && (
              <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-1 rounded-full border border-amber-500/30">
                💎 Perfect ×1.25
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex justify-between bg-gray-800/50 rounded-lg px-3 py-2">
            <span className="text-gray-400">Moves</span>
            <span className="text-white font-bold">{result.moves}</span>
          </div>
          <div className="flex justify-between bg-gray-800/50 rounded-lg px-3 py-2">
            <span className="text-gray-400">Time</span>
            <span className="text-white font-bold">{formatTime(result.timeSeconds)}</span>
          </div>
          <div className="flex justify-between bg-gray-800/50 rounded-lg px-3 py-2">
            <span className="text-gray-400">Pairs</span>
            <span className="text-white font-bold">{result.pairsFound}/{result.totalPairs}</span>
          </div>
          <div className="flex justify-between bg-gray-800/50 rounded-lg px-3 py-2">
            <span className="text-gray-400">Efficiency</span>
            <span className="text-white font-bold">{efficiency}%</span>
          </div>
        </div>
      </div>

      {/* On-chain status */}
      {hasOnChainGame ? (
        <div className="bg-emerald-500/10 rounded-xl p-3 border border-emerald-500/20 text-center">
          <span className="text-xs text-emerald-400">
            ⛓️ On-chain game: {result.onChainGameId} • Board from contract • Moves verified
          </span>
        </div>
      ) : (
        <div className="bg-yellow-500/10 rounded-xl p-3 border border-yellow-500/20 text-center">
          <span className="text-xs text-yellow-400">
            ⚠️ Offline mode — wallet not connected or chain unavailable
          </span>
        </div>
      )}

      {/* SUBMIT */}
      <div className="bg-gray-900/80 rounded-2xl p-5 border border-gray-800">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">⛓️</span>
          <span className="font-bold text-white">Submit Score</span>
          <span className="text-[10px] text-gray-500 ml-auto">
            {hasOnChainGame ? `→ on-chain (${result.onChainGameId})` : "→ offline"}
          </span>
        </div>
        {!submitted ? (
          <>
            <button
              onClick={handleSubmitScore}
              disabled={submitting}
              className={`w-full py-3 font-bold rounded-xl transition-all cursor-pointer active:scale-95 ${
                submitting
                  ? "bg-gray-700 text-gray-500 cursor-wait"
                  : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-500 hover:to-purple-500"
              }`}
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin">⛓️</span> Submitting on-chain...
                </span>
              ) : hasOnChainGame ? (
                "📤 Submit Score On-Chain"
              ) : (
                "📤 Save Score"
              )}
            </button>
            {submitError && (
              <p className="text-xs text-red-400 mt-2 text-center">{submitError}</p>
            )}
          </>
        ) : (
          <div className="text-center py-3">
            <div className="text-emerald-400 font-bold text-lg mb-1">
              ✅ Score {hasOnChainGame ? "Submitted On-Chain" : "Saved"}!
            </div>
            {txHash && <p className="text-xs text-gray-500">Game: {txHash}</p>}
            <p className="text-xs text-gray-600 mt-1">
              {hasOnChainGame
                ? "Score calculated by contract from verified moves"
                : "Score saved locally"}
            </p>
          </div>
        )}
      </div>

      {/* AI ADJUDICATOR */}
      <div className="bg-gray-900/80 rounded-2xl p-5 border border-gray-800">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-lg">🤖</span>
          <span className="font-bold text-white">AI Adjudicator</span>
          <span className="text-[10px] text-gray-500 ml-auto">
            {hasOnChainGame ? "LLM consensus" : "heuristic check"}
          </span>
        </div>
        {!scanning && !scanComplete && (
          <div>
            <p className="text-xs text-gray-500 mb-3">
              {hasOnChainGame
                ? "GenLayer validators will run AI analysis via Optimistic Democracy"
                : "Local heuristic anti-cheat check"}
            </p>
            <button
              onClick={handleAntiCheatScan}
              disabled={!submitted}
              className={`w-full py-3 rounded-xl font-bold transition-all cursor-pointer active:scale-95 ${
                submitted
                  ? "bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:from-violet-500 hover:to-fuchsia-500"
                  : "bg-gray-800 text-gray-600 cursor-not-allowed"
              }`}
            >
              🔍 Run Anti-Cheat Scan
            </button>
            {!submitted && (
              <p className="text-[10px] text-gray-600 mt-2 text-center">Submit your score first</p>
            )}
          </div>
        )}
        {scanning && (
          <div className="text-center py-6 scan-overlay">
            <div className="text-5xl mb-3 animate-pulse">🤖</div>
            <p className="text-gray-400 text-sm">
              {hasOnChainGame ? "AI reviewing on-chain…" : "Analyzing game data…"}
            </p>
            <div className="mt-3 h-1 bg-gray-800 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-full animate-gradient w-3/4" />
            </div>
          </div>
        )}
        {scanComplete && verdict && (
          <div className="text-center animate-verdict">
            <div className="text-5xl mb-2">
              {verdict === "clean" ? "✅" : verdict === "suspicious" ? "⚠️" : "🚫"}
            </div>
            <div
              className={`text-xl font-bold mb-2 ${
                verdict === "clean"
                  ? "text-emerald-400"
                  : verdict === "suspicious"
                    ? "text-yellow-400"
                    : "text-red-400"
              }`}
            >
              VERDICT: {verdict.toUpperCase()}
            </div>
            {verdictDetails && (
              <div className="space-y-1 text-sm">
                <p className="text-gray-400">{verdictDetails.reason}</p>
                <div className="flex justify-center gap-3 text-xs">
                  <span className="text-gray-500">Confidence: {verdictDetails.confidence}%</span>
                  <span className="text-gray-600">•</span>
                  <span className={penaltyColor(verdictDetails.penalty)}>
                    Penalty: {verdictDetails.penalty.toUpperCase()}
                  </span>
                </div>
              </div>
            )}
            <p className="text-[10px] text-gray-600 mt-3">Verdict is final • No appeals</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={onPlayAgain}
          className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-green-600 text-white font-bold rounded-xl hover:from-emerald-500 hover:to-green-500 transition-all cursor-pointer active:scale-95"
        >
          🎮 Play Again
        </button>
        <button
          onClick={onBackToMenu}
          className="flex-1 py-3 bg-gray-800 text-gray-300 font-bold rounded-xl hover:bg-gray-700 transition-all cursor-pointer active:scale-95 border border-gray-700"
        >
          🏠 Menu
        </button>
      </div>
    </div>
  );
}
