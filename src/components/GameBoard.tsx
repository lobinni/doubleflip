import { useState, useEffect, useCallback, useRef } from "react";
import GameCard from "./GameCard";
import {
  generateLocalBoard,
  contractCardsToCards,
  calculateScore,
  formatTime,
  type Card,
  type GameResult,
} from "../lib/game-logic";
import {
  startGameOnChain,
  recordMoveOnChain,
  type OnChainGameData,
} from "../lib/genlayer-client";
import { useWallet } from "./WalletProvider";

interface GameBoardProps {
  gridSize: number;
  playerName: string;
  onGameComplete: (result: GameResult) => void;
  onBack: () => void;
}

export default function GameBoard({
  gridSize,
  playerName,
  onGameComplete,
  onBack,
}: GameBoardProps) {
  const { client, isConnected } = useWallet();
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
  const [chainStatus, setChainStatus] = useState<
    "loading" | "ready" | "failed"
  >("loading");
  const [recordingMove, setRecordingMove] = useState(false);

  const totalPairs = (gridSize * gridSize) / 2;
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onChainGameRef = useRef<OnChainGameData | null>(null);
  const moveQueueRef = useRef<Array<{ indexA: number; indexB: number }>>([]);
  const processingQueueRef = useRef(false);

  // ══════════════════════════════════════════════
  // Initialize: start game on-chain using connected wallet
  // ══════════════════════════════════════════════
  useEffect(() => {
    let cancelled = false;

    async function initGame() {
      setChainStatus("loading");
      setCards([]);
      setFlippedIndices([]);
      setMoves(0);
      setPairsFound(0);
      setStartTime(null);
      setElapsedTime(0);
      setIsChecking(false);
      setGameComplete(false);
      setComboCount(0);
      onChainGameRef.current = null;
      moveQueueRef.current = [];
      processingQueueRef.current = false;

      if (!isConnected || !client) {
        // No wallet connected — fall back to local board
        setCards(generateLocalBoard(gridSize));
        setChainStatus("failed");
        return;
      }

      try {
        // Start game on-chain — contract generates the board
        // and binds it to gl.message.sender_address (the connected wallet)
        const gameData = await startGameOnChain(
          client,
          playerName || "Anonymous",
          gridSize
        );

        if (cancelled) return;

        // Use the CONTRACT-CREATED board
        onChainGameRef.current = gameData;
        const contractCards = contractCardsToCards(gameData.cards);
        setCards(contractCards);
        setChainStatus("ready");
        console.log(
          "[DoubleFlip] Using on-chain board:",
          gameData.game_id,
          "with",
          gameData.cards.length,
          "cards"
        );
      } catch (err) {
        if (cancelled) return;
        console.error(
          "[DoubleFlip] On-chain start failed, using local board:",
          err
        );
        setCards(generateLocalBoard(gridSize));
        setChainStatus("failed");
      }
    }

    initGame();
    return () => {
      cancelled = true;
    };
  }, [gridSize, playerName, isConnected, client]);

  // Timer
  useEffect(() => {
    if (startTime && !gameComplete) {
      timerRef.current = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [startTime, gameComplete]);

  // ══════════════════════════════════════════════
  // Process move queue — record moves on-chain asynchronously
  // ══════════════════════════════════════════════
  const processMoveQueue = useCallback(async () => {
    if (processingQueueRef.current || !client) return;
    processingQueueRef.current = true;

    while (moveQueueRef.current.length > 0) {
      const move = moveQueueRef.current.shift();
      if (!move || !onChainGameRef.current) continue;

      try {
        setRecordingMove(true);
        await recordMoveOnChain(
          client,
          onChainGameRef.current.game_id,
          move.indexA,
          move.indexB
        );
        console.log(
          "[DoubleFlip] Move recorded on-chain:",
          move.indexA,
          move.indexB
        );
      } catch (err) {
        console.error("[DoubleFlip] Failed to record move on-chain:", err);
      } finally {
        setRecordingMove(false);
      }
    }

    processingQueueRef.current = false;
  }, [client]);

  // ══════════════════════════════════════════════
  // Handle card click
  // ══════════════════════════════════════════════
  const handleCardClick = useCallback(
    (index: number) => {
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
        setMoves((prev) => prev + 1);
        setIsChecking(true);
        const [first, second] = newFlipped;

        // Queue this move for on-chain recording
        if (onChainGameRef.current) {
          moveQueueRef.current.push({ indexA: first, indexB: second });
          processMoveQueue();
        }

        if (newCards[first].catId === newCards[second].catId) {
          setTimeout(() => {
            setCards((prev) =>
              prev.map((c, i) =>
                i === first || i === second ? { ...c, isMatched: true } : c
              )
            );
            const newPairs = pairsFound + 1;
            setPairsFound(newPairs);
            setFlippedIndices([]);
            setIsChecking(false);
            setComboCount((prev) => prev + 1);
            setShowCombo(true);
            setTimeout(() => setShowCombo(false), 1000);

            if (newPairs === totalPairs) {
              const finalTime = Math.floor(
                (Date.now() - (startTime || Date.now())) / 1000
              );
              const finalMoves = moves + 1;
              const { score } = calculateScore(
                newPairs,
                finalMoves,
                finalTime,
                gridSize
              );
              setGameComplete(true);
              if (timerRef.current) clearInterval(timerRef.current);

              setTimeout(() => {
                onGameComplete({
                  moves: finalMoves,
                  timeSeconds: finalTime,
                  pairsFound: newPairs,
                  totalPairs,
                  score,
                  gridSize,
                  onChainGameId: onChainGameRef.current?.game_id || null,
                });
              }, 800);
            }
          }, 400);
        } else {
          setComboCount(0);
          setTimeout(() => {
            setCards((prev) =>
              prev.map((c, i) =>
                i === first || i === second ? { ...c, isFlipped: false } : c
              )
            );
            setFlippedIndices([]);
            setIsChecking(false);
          }, 800);
        }
      }
    },
    [
      cards,
      flippedIndices,
      isChecking,
      gameComplete,
      startTime,
      pairsFound,
      totalPairs,
      moves,
      gridSize,
      onGameComplete,
      processMoveQueue,
    ]
  );

  const currentScore = calculateScore(pairsFound, moves, elapsedTime, gridSize);

  // Loading state
  if (chainStatus === "loading" && cards.length === 0) {
    return (
      <div className="w-full max-w-2xl mx-auto text-center py-16 animate-slide-up">
        <div className="flex justify-center gap-2 mb-6">
          <div
            className="text-5xl animate-float"
            style={{ animationDelay: "0s" }}
          >
            🎴
          </div>
          <div
            className="text-5xl animate-float"
            style={{ animationDelay: "0.3s" }}
          >
            🎴
          </div>
        </div>
        <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 mb-2">
          Starting On-Chain Game...
        </h3>
        <p className="text-sm text-gray-500 mb-4">
          Creating board on GenLayer blockchain via your wallet
        </p>
        <div className="h-1 bg-gray-800 rounded-full overflow-hidden max-w-xs mx-auto">
          <div className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full animate-gradient w-3/4" />
        </div>
        <p className="text-xs text-gray-600 mt-4">
          The contract binds this game to your wallet address
        </p>
        <button
          onClick={onBack}
          className="mt-6 px-4 py-2 text-sm text-gray-500 hover:text-gray-300 transition-colors cursor-pointer"
        >
          ← Cancel
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto animate-slide-up">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-3 py-1.5 bg-gray-900/80 rounded-full border border-gray-700 hover:border-gray-500 transition-colors text-sm text-gray-300 cursor-pointer"
        >
          ← Back
        </button>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <span className="text-sm text-gray-400">
            {playerName || "Anonymous"}
          </span>
          <span className="text-[10px] bg-gray-800 text-gray-500 px-2 py-0.5 rounded-full">
            {gridSize}×{gridSize}
          </span>
          {chainStatus === "ready" && onChainGameRef.current && (
            <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/30 flex items-center gap-1">
              <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
              {onChainGameRef.current.game_id}
            </span>
          )}
          {chainStatus === "failed" && (
            <span className="text-[10px] bg-yellow-500/20 text-yellow-400 px-2 py-0.5 rounded-full border border-yellow-500/30">
              Offline
            </span>
          )}
          {recordingMove && (
            <span className="text-[10px] bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full border border-blue-500/30 animate-pulse">
              ⛓️ Recording…
            </span>
          )}
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-4 gap-2 mb-4">
        <div className="bg-gray-900/80 rounded-xl p-3 text-center border border-gray-800">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
            Moves
          </div>
          <div className="text-xl font-bold text-white">{moves}</div>
        </div>
        <div className="bg-gray-900/80 rounded-xl p-3 text-center border border-gray-800">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
            Time
          </div>
          <div className="text-xl font-bold text-white">
            {formatTime(elapsedTime)}
          </div>
        </div>
        <div className="bg-gray-900/80 rounded-xl p-3 text-center border border-gray-800">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
            Pairs
          </div>
          <div className="text-xl font-bold text-white">
            {pairsFound}/{totalPairs}
          </div>
        </div>
        <div className="bg-gray-900/80 rounded-xl p-3 text-center border border-gray-800">
          <div className="text-[10px] text-gray-500 uppercase tracking-wider mb-1">
            Score
          </div>
          <div className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-pink-400">
            {currentScore.score.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Combo */}
      {showCombo && comboCount > 1 && (
        <div className="text-center mb-3 animate-combo-pop">
          <span className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 via-red-400 to-pink-400">
            🔥 {comboCount}x COMBO! 🔥
          </span>
        </div>
      )}

      {/* Card Grid */}
      <div
        className={`grid gap-2 sm:gap-3 ${gridSize === 6 ? "card-grid-6" : "card-grid-4"}`}
      >
        {cards.map((card, index) => (
          <GameCard
            key={`${card.catId}-${index}`}
            catId={card.catId}
            isFlipped={card.isFlipped}
            isMatched={card.isMatched}
            onClick={() => handleCardClick(index)}
            disabled={isChecking}
            index={index}
          />
        ))}
      </div>

      {/* Footer */}
      {chainStatus === "ready" && onChainGameRef.current && (
        <div className="mt-4 text-center">
          <span className="text-[10px] text-gray-600 bg-gray-900/60 px-3 py-1 rounded-full border border-gray-800">
            ⛓️ Board from contract • Moves recorded on-chain • Bound to your
            wallet
          </span>
        </div>
      )}
    </div>
  );
}
