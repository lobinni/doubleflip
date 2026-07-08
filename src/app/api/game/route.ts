import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { games, leaderboard } from "@/db/schema";
import { desc, eq } from "drizzle-orm";

export async function POST(request: NextRequest) {
  if (!db) return NextResponse.json({ success: true, offline: true });
  try {
    const body = await request.json();
    const { action } = body;

    if (action === "create") {
      const { playerAddress, playerName, gridSize, cards, seedHash } = body;
      const gameId = `game_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const [game] = await db.insert(games).values({
        gameId,
        playerAddress: playerAddress || "anonymous",
        playerName: playerName || "Anonymous",
        gridSize: gridSize || 4,
        cards: cards || [],
        seedHash: seedHash || "",
        status: "active",
      }).returning();
      return NextResponse.json({ success: true, game });
    }

    if (action === "complete") {
      const { gameId, moves, timeSeconds, pairsFound, score, playerAddress, playerName, gridSize } = body;
      await db.update(games).set({ moves, timeSeconds, pairsFound, score, status: "completed" }).where(eq(games.gameId, gameId));
      const [entry] = await db.insert(leaderboard).values({
        playerAddress: playerAddress || "anonymous",
        playerName: playerName || "Anonymous",
        score, moves, timeSeconds, pairsFound,
        gridSize: gridSize || 4,
        gameId,
      }).returning();
      return NextResponse.json({ success: true, entry });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    console.error("Game API error:", error);
    return NextResponse.json({ success: true, offline: true });
  }
}

export async function GET() {
  if (!db) return NextResponse.json({ games: [] });
  try {
    const recentGames = await db.select().from(games).orderBy(desc(games.createdAt)).limit(20);
    return NextResponse.json({ games: recentGames });
  } catch {
    return NextResponse.json({ games: [] });
  }
}
