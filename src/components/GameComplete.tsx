"use client";

import { useState } from "react";
import { TransactionStatus } from "genlayer-js/types";
import { formatTime } from "@/lib/game-logic";
import { extractResult } from "@/lib/receipt-parser";
import { useWallet } from "./WalletProvider";
import type { GameResult } from "./GameBoard";

interface GameCompleteProps {
  result: GameResult;
  playerName: string;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export default function GameComplete({ result, playerName, onPlayAgain, onBackToMenu }: GameCompleteProps) {
  const { client, contractAddress, address, isConnected } = useWallet();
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
  const [scanTxHash, setScanTxHash] = useState<string | null>(null);

  const efficiency = Math.round((result.pairsFound / result.moves) * 100);
  const isPerfect = result.moves === result.totalPairs;
  const hasSpeedBonus = result.timeSeconds <= 30 && result.pairsFound === result.totalPairs;
  const canCallContract = !!(isConnected && contractAddress && client && address);
  const hasOnChainGame = !!(canCallContract && result.onChainGameId);

  // ────── SUBMIT → contract.submit_result(game_id, ...) ──────
  async function handleSubmitScore() {
    setSubmitting(true);
    setSubmitError(null);

    try {
      if (hasOnChainGame) {
        console.log("[DoubleFlip] Calling submit_result:", result.onChainGameId);
        const hash = await client!.writeContract({
          address: contractAddress as `0x${string}`,
          functionName: "submit_result",
          args: [result.onChainGameId, address, result.moves, result.timeSeconds, result.pairsFound],
          value: BigInt(0),
        });
        console.log("[DoubleFlip] submit_result TX:", hash);
        setTxHash(hash);

        await client!.waitForTransactionReceipt({
          hash,
          status: TransactionStatus.ACCEPTED,
          retries: 40,
          interval: 3000,
        });
        console.log("[DoubleFlip] ✅ submit_result confirmed");
        setSubmitted(true);
      } else {
        console.log("[DoubleFlip] ⚠️ No on-chain game, submitting locally");
        await fetch("/api/game", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete",
            gameId: `local_${Date.now()}`,
            moves: result.moves,
            timeSeconds: result.timeSeconds,
            pairsFound: result.pairsFound,
            score: result.score,
            playerAddress: address || "local",
            playerName,
            gridSize: result.gridSize,
          }),
        });
        setSubmitted(true);
      }
    } catch (err) {
      console.error("[DoubleFlip] ❌ Submit error:", err);
      setSubmitError(err instanceof Error ? err.message : "Failed to submit");
    } finally {
      setSubmitting(false);
    }
  }

  // ────── AI CHECK → contract.ai_review_player() ──────
  async function handleAntiCheatScan() {
    setScanning(true);

    if (canCallContract) {
      try {
        console.log("[DoubleFlip] Calling ai_review_player...");
        const hash = await client!.writeContract({
          address: contractAddress as `0x${string}`,
          functionName: "ai_review_player",
          args: [address],
          value: BigInt(0),
        });
        setScanTxHash(hash);

        const receipt = await client!.waitForTransactionReceipt({
          hash,
          status: TransactionStatus.ACCEPTED,
          retries: 60,
          interval: 5000,
        });

        setScanning(false);
        setScanComplete(true);

        const raw = extractResult(receipt as Record<string, unknown>);
        let parsed: { verdict?: string; confidence?: number; reason?: string; penalty?: string };
        if (raw) {
          parsed = JSON.parse(raw);
        } else {
          parsed = {};
        }

        setVerdict(parsed.verdict || "clean");
        setVerdictDetails({
          reason: parsed.reason || "Analysis complete",
          confidence: parsed.confidence ?? 0,
          penalty: parsed.penalty || "none",
        });
      } catch (err) {
        console.error("[DoubleFlip] ❌ AI review error:", err);
        setScanning(false);
        setScanComplete(true);
        setVerdict("error");
        setVerdictDetails({
          reason: err instanceof Error ? err.message : "Review failed",
          confidence: 0, penalty: "none",
        });
      }
    } else {
      setTimeout(() => {
        setScanning(false);
        setScanComplete(true);
        if (isPerfect && result.timeSeconds < 5) {
          setVerdict("cheating");
          setVerdictDetails({ reason: "IMPOSSIBLE_SPEED", confidence: 98, penalty: "ban" });
        } else if (isPerfect && result.timeSeconds < 10) {
          setVerdict("suspicious");
          setVerdictDetails({ reason: "STATISTICAL_ANOMALY", confidence: 75, penalty: "warning" });
        } else {
          setVerdict("clean");
          setVerdictDetails({ reason: "No suspicious patterns", confidence: 95, penalty: "none" });
        }
      }, 2000);
    }
  }

  const getStarRating = () => {
    if (result.score >= 7000) return "⭐⭐⭐";
    if (result.score >= 5000) return "⭐⭐";
    if (result.score >= 2000) return "⭐";
    return "💪";
  };

  const penaltyColor = (p: string) => p === "ban" ? "text-red-400" : p === "warning" ? "text-yellow-400" : "text-emerald-400";

  return (
    <div className="w-full max-w-lg mx-auto">
      <div className="text-center mb-6 animate-verdict">
        <div className="flex justify-center gap-2 mb-3">
          <div className="text-5xl animate-float" style={{ animationDelay: "0s" }}>🎴</div>
          <div className="text-5xl animate-float" style={{ animationDelay: "0.2s" }}>🎴</div>
        </div>
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-500">Game Complete!</h2>
        <div className="text-3xl mt-2">{getStarRating()}</div>
      </div>

      {/* Score Card */}
      <div className="bg-gray-900/90 backdrop-blur-sm rounded-2xl p-6 border border-indigo-500/30 mb-6 animate-pulse-glow">
        <div className="text-center mb-4">
          <div className="text-5xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-400">{result.score.toLocaleString()}</div>
          <div className="text-sm text-gray-400 uppercase tracking-wider mt-1">Total Score</div>
        </div>
        {(hasSpeedBonus || isPerfect) && (
          <div className="flex justify-center gap-2 mb-4">
            {hasSpeedBonus && <span className="px-3 py-1 bg-cyan-500/20 border border-cyan-500/30 rounded-full text-xs text-cyan-400 font-medium">⚡ Speed ×1.5</span>}
            {isPerfect && <span className="px-3 py-1 bg-amber-500/20 border border-amber-500/30 rounded-full text-xs text-amber-400 font-medium">💎 Perfect ×1.25</span>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-800/50 rounded-xl p-3 text-center"><div className="text-xs text-indigo-300 uppercase tracking-wider">Moves</div><div className="text-xl font-bold text-white">{result.moves}</div></div>
          <div className="bg-gray-800/50 rounded-xl p-3 text-center"><div className="text-xs text-cyan-300 uppercase tracking-wider">Time</div><div className="text-xl font-bold text-white font-mono">{formatTime(result.timeSeconds)}</div></div>
          <div className="bg-gray-800/50 rounded-xl p-3 text-center"><div className="text-xs text-green-300 uppercase tracking-wider">Pairs</div><div className="text-xl font-bold text-white">{result.pairsFound}/{result.totalPairs}</div></div>
          <div className="bg-gray-800/50 rounded-xl p-3 text-center"><div className="text-xs text-amber-300 uppercase tracking-wider">Efficiency</div><div className="text-xl font-bold text-white">{efficiency}%</div></div>
        </div>
      </div>

      {/* Not on-chain warning */}
      {canCallContract && !hasOnChainGame && (
        <div className="mb-4 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl flex items-center gap-3">
          <span className="text-yellow-400">⏳</span>
          <div className="text-xs text-yellow-300">On-chain registration still pending. Score will be saved locally.</div>
        </div>
      )}

      {/* SUBMIT */}
      <div className="bg-gray-900/80 backdrop-blur-sm rounded-2xl p-5 border border-gray-700/30 mb-4">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <span>⛓️</span> Submit Score
          {hasOnChainGame ? <span className="text-[9px] text-emerald-400 font-normal ml-auto">→ on-chain ({result.onChainGameId})</span>
          : <span className="text-[9px] text-yellow-400 font-normal ml-auto">→ {canCallContract ? "pending" : "offline"}</span>}
        </h3>

        {!submitted ? (
          <>
            <button onClick={handleSubmitScore} disabled={submitting}
              className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-xl font-bold hover:from-emerald-500 hover:to-teal-500 transition-all disabled:opacity-50 cursor-pointer">
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {hasOnChainGame ? "Writing to blockchain..." : "Submitting..."}
                </span>
              ) : (hasOnChainGame ? "⛓️ Submit to Blockchain" : "📤 Submit Score")}
            </button>
            {submitError && <p className="text-xs text-red-400 text-center mt-2">{submitError}</p>}
          </>
        ) : (
          <div className="w-full py-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl font-bold text-center">
            <div>✅ Score Submitted{hasOnChainGame ? " On-Chain" : ""}!</div>
            {txHash && (
              <a href={`https://explorer-studio.genlayer.com/tx/${txHash}`} target="_blank" rel="noopener noreferrer"
                className="text-[10px] font-mono text-emerald-500/70 mt-1 hover:text-emerald-400 block">TX: {txHash.slice(0, 10)}…{txHash.slice(-8)} ↗</a>
            )}
          </div>
        )}
      </div>

      {/* AI ADJUDICATOR */}
      <div className={`bg-gray-900/80 backdrop-blur-sm rounded-2xl p-5 border mb-6 transition-all ${
        scanning ? "scan-overlay border-indigo-500/50" : scanComplete ? (verdict === "clean" ? "border-emerald-500/30" : verdict === "suspicious" ? "border-yellow-500/30" : "border-red-500/30") : "border-gray-700/30"
      }`}>
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <span>🤖</span> AI Adjudicator
          {canCallContract && <span className="text-[9px] text-indigo-400 font-normal ml-auto">LLM consensus</span>}
        </h3>

        {!scanning && !scanComplete && (
          <div className="text-center">
            <p className="text-xs text-gray-400 mb-3">{canCallContract ? "GenLayer validators will run AI analysis" : "Local heuristic check"}</p>
            <button onClick={handleAntiCheatScan} disabled={!submitted}
              className="px-5 py-2.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl text-sm font-medium hover:from-indigo-500 hover:to-purple-500 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              🔍 Run AI Integrity Check
            </button>
            {!submitted && <p className="text-[10px] text-gray-600 mt-2">Submit your score first</p>}
          </div>
        )}

        {scanning && (
          <div className="text-center py-6">
            <div className="text-4xl mb-3 animate-float">🤖</div>
            <p className="text-indigo-300 text-sm font-medium mb-1">{canCallContract ? "AI reviewing on-chain…" : "Analyzing…"}</p>
            <div className="flex justify-center gap-1.5 mb-3">
              {[0, 1, 2, 3, 4].map(i => (<div key={i} className="w-2 h-10 bg-indigo-500 rounded-full" style={{ animation: `float 1s ease-in-out ${i * 0.15}s infinite`, opacity: 0.3 + i * 0.15 }} />))}
            </div>
            {scanTxHash && <a href={`https://explorer-studio.genlayer.com/tx/${scanTxHash}`} target="_blank" rel="noopener noreferrer" className="text-[10px] font-mono text-indigo-400/60 hover:text-indigo-400">TX: {scanTxHash.slice(0, 10)}…{scanTxHash.slice(-8)} ↗</a>}
          </div>
        )}

        {scanComplete && verdict && (
          <div className="animate-verdict">
            <div className={`text-center p-5 rounded-xl ${verdict === "clean" ? "bg-emerald-500/10 border border-emerald-500/20" : verdict === "suspicious" ? "bg-yellow-500/10 border border-yellow-500/20" : "bg-red-500/10 border border-red-500/20"}`}>
              <div className="text-4xl mb-2">{verdict === "clean" ? "✅" : verdict === "suspicious" ? "⚠️" : "🚫"}</div>
              <p className={`font-bold text-lg ${verdict === "clean" ? "text-emerald-400" : verdict === "suspicious" ? "text-yellow-400" : "text-red-400"}`}>VERDICT: {verdict.toUpperCase()}</p>
              {verdictDetails && (<><p className="text-xs text-gray-400 mt-2">{verdictDetails.reason}</p><div className="mt-3 flex flex-wrap justify-center gap-3 text-[10px]"><span className="text-gray-500">Confidence: {verdictDetails.confidence}%</span><span className="text-gray-600">•</span><span className={penaltyColor(verdictDetails.penalty)}>Penalty: {verdictDetails.penalty.toUpperCase()}</span></div></>)}
              {scanTxHash && <a href={`https://explorer-studio.genlayer.com/tx/${scanTxHash}`} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 text-[10px] font-mono text-indigo-400/60 hover:text-indigo-400">View TX ↗</a>}
              <div className="mt-3 text-[9px] text-gray-600 uppercase tracking-widest">Verdict is final • No appeals</div>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <button onClick={onPlayAgain} className="w-full py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl font-bold hover:from-indigo-500 hover:to-purple-500 transition-all cursor-pointer">🔄 Play Again</button>
        <button onClick={onBackToMenu} className="w-full py-2 text-gray-400 hover:text-white transition-colors text-sm cursor-pointer">← Back to Menu</button>
      </div>
    </div>
  );
}
