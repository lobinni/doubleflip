"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { TransactionStatus } from "genlayer-js/types";
import GameCard from "./GameCard";
import { generateLocalBoard, calculateScore, formatTime, type Card } from "@/lib/game-logic";
import { extractResult } from "@/lib/receipt-parser";
import { useWallet } from "./WalletProvider";

interface GameBoardProps {
  gridSize: number;
  playerName: string;
  onGameComplete: (result: GameResult) => void;
  onBack: () => void;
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

export default function GameBoard({ gridSize, playerName, onGameComplete, onBack }: GameBoardProps) {
  const { client, contractAddress, address, isConnected } = useWallet();
  const [cards, setCards] = useState<Card[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [pairsFound, setPairsFound] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [isChecking, setIsChecking] = useState(false);
  const [gameComplete, setGameComplete] = useState(false);
  const [comboCount, setComboCount] = useState(0);
  const [showCombo, setShowCombo] = useState(false);
  const [chainStatus, setChainStatus] = useState<"pending" | "ready" | "failed">("pending");
  const totalPairs = (gridSize * gridSize) / 2;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onChainGameIdRef = useRef<string | null>(null);

  // Generate local cards IMMEDIATELY
  useEffect(() => {
    setCards(generateLocalBoard(gridSize));
    setFlippedIndices([]);
    setMoves(0);
    setPairsFound(0);
    setStartTime(null);
    setElapsedTime(0);
    setIsChecking(false);
    setGameComplete(false);
    setComboCount(0);
    onChainGameIdRef.current = null;
    setChainStatus("pending");
  }, [gridSize]);

  // Call start_game on-chain in BACKGROUND
  useEffect(() => {
    if (!isConnected || !client || !address) {
      setChainStatus("failed");
      return;
    }

    let cancelled = false;

    async function registerOnChain() {
      try {
        console.log("[DoubleFlip] Background: calling start_game...");
        const seed = `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
        const hash = await client!.writeContract({
          address: contractAddress as `0x${string}`,
          functionName: "start_game",
          args: [playerName || "Anonymous", address, gridSize, seed],
          value: BigInt(0),
        });
        console.log("[DoubleFlip] start_game TX:", hash);

        const receipt = await client!.waitForTransactionReceipt({
          hash,
          status: TransactionStatus.ACCEPTED,
          retries: 20,
          interval: 3000,
        });

        if (cancelled) return;

        console.log("[DoubleFlip] Receipt received, extracting result...");
        const raw = extractResult(receipt as Record<string, unknown>);

        if (raw) {
          const gameData = JSON.parse(raw);
          if (gameData.game_id) {
            onChainGameIdRef.current = gameData.game_id;
            setChainStatus("ready");
            console.log("[DoubleFlip] ✅ On-chain game:", gameData.game_id);
            return;
          }
        }

        console.log("[DoubleFlip] ⚠️ Could not parse game_id from receipt");
        setChainStatus("failed");
      } catch (err) {
        if (!cancelled) {
          console.error("[DoubleFlip] ❌ start_game failed:", err);
          setChainStatus("failed");
        }
      }
    }

    registerOnChain();
    return () => { cancelled = true; };
  }, [isConnected, client, address, contractAddress, gridSize, playerName]);

  // Timer
  useEffect(() => {
    if (startTime && !gameComplete) {
      timerRef.current = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [startTime, gameComplete]);

  const handleCardClick = useCallback((index: number) => {
    if (isChecking || gameComplete) return;
    if (cards[index].isFlipped || cards[index].isMatched) return;
    if (flippedIndices.length >= 2) return;

    if (!startTime) setStartTime(Date.now());

    const newCards = [...cards];
    newCards[index] = { ...newCards[index], isFlipped: true };
    setCards(newCards);

    const newFlipped = [...flippedIndices, index];
    setFlippedIndices(newFlipped);

    if (newFlipped.length === 2) {
      setMoves(prev => prev + 1);
      setIsChecking(true);
      const [first, second] = newFlipped;

      if (newCards[first].catId === newCards[second].catId) {
        setTimeout(() => {
          setCards(prev => prev.map((c, i) =>
            i === first || i === second ? { ...c, isMatched: true } : c
          ));
          const newPairs = pairsFound + 1;
          setPairsFound(newPairs);
          setFlippedIndices([]);
          setIsChecking(false);
          setComboCount(prev => prev + 1);
          setShowCombo(true);
          setTimeout(() => setShowCombo(false), 1000);

          if (newPairs === totalPairs) {
            const finalTime = Math.floor((Date.now() - (startTime || Date.now())) / 1000);
            const finalMoves = moves + 1;
            const scoreResult = calculateScore(newPairs, finalMoves, finalTime, gridSize);
            setGameComplete(true);
            if (timerRef.current) clearInterval(timerRef.current);

            const gameId = onChainGameIdRef.current;
            console.log("[DoubleFlip] Game complete! onChainGameId:", gameId);

            onGameComplete({
              moves: finalMoves,
              timeSeconds: finalTime,
              pairsFound: newPairs,
              totalPairs,
              score: scoreResult.score,
              gridSize,
              onChainGameId: gameId,
            });
          }
        }, 500);
      } else {
        setComboCount(0);
        setTimeout(() => {
          setCards(prev => prev.map((c, i) =>
            i === first || i === second ? { ...c, isFlipped: false } : c
          ));
          setFlippedIndices([]);
          setIsChecking(false);
        }, 1000);
      }
    }
  }, [cards, flippedIndices, isChecking, gameComplete, startTime, pairsFound, totalPairs, moves, onGameComplete, gridSize]);

  const currentScore = calculateScore(pairsFound, moves, elapsedTime, gridSize);

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Chain status */}
      <div className="mb-4 flex items-center justify-center gap-2 text-xs">
        {chainStatus === "pending" && (
          <><div className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" /><span className="text-yellow-400">Registering on-chain...</span></>
        )}
        {chainStatus === "ready" && (
          <><div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" /><span className="text-emerald-400">On-Chain: {onChainGameIdRef.current}</span></>
        )}
        {chainStatus === "failed" && (
          <><div className="w-2 h-2 bg-gray-500 rounded-full" /><span className="text-gray-500">Offline mode</span></>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-gray-900/80 backdrop-blur-sm rounded-xl p-3 border border-indigo-500/20 text-center">
          <div className="text-xs text-indigo-300 uppercase tracking-wider mb-1">Moves</div>
          <div className="text-2xl font-bold text-white">{moves}</div>
        </div>
        <div className="bg-gray-900/80 backdrop-blur-sm rounded-xl p-3 border border-cyan-500/20 text-center">
          <div className="text-xs text-cyan-300 uppercase tracking-wider mb-1">Time</div>
          <div className="text-2xl font-bold text-white font-mono">{formatTime(elapsedTime)}</div>
        </div>
        <div className="bg-gray-900/80 backdrop-blur-sm rounded-xl p-3 border border-emerald-500/20 text-center">
          <div className="text-xs text-emerald-300 uppercase tracking-wider mb-1">Pairs</div>
          <div className="text-2xl font-bold text-white">{pairsFound}/{totalPairs}</div>
        </div>
        <div className="bg-gray-900/80 backdrop-blur-sm rounded-xl p-3 border border-amber-500/20 text-center">
          <div className="text-xs text-amber-300 uppercase tracking-wider mb-1">Score</div>
          <div className="text-2xl font-bold text-white">{currentScore.score.toLocaleString()}</div>
        </div>
      </div>

      {showCombo && comboCount > 1 && (
        <div className="text-center mb-4 animate-verdict">
          <span className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-500">🔥 {comboCount}x COMBO! 🔥</span>
        </div>
      )}

      <div className="w-full bg-gray-800 rounded-full h-2 mb-6 overflow-hidden">
        <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 transition-all duration-500 ease-out"
          style={{ width: `${(pairsFound / totalPairs) * 100}%` }} />
      </div>

      <div className={`grid gap-2 sm:gap-3 ${gridSize === 6 ? "card-grid-6" : "card-grid-4"}`}>
        {cards.map((card, index) => (
          <GameCard key={`${card.catId}-${index}`}
            catId={card.catId} isFlipped={card.isFlipped} isMatched={card.isMatched}
            onClick={() => handleCardClick(index)} disabled={isChecking} index={index} />
        ))}
      </div>

      <div className="mt-6 text-center">
        <button onClick={onBack} className="text-sm text-gray-400 hover:text-white transition-colors underline underline-offset-4 cursor-pointer">← Back to Menu</button>
      </div>
    </div>
  );
}
