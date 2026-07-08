import { NextResponse } from "next/server";
import { db } from "@/db";
import { leaderboard } from "@/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  if (!db) return NextResponse.json({ leaderboard: [] });
  try {
    const entries = await db.select().from(leaderboard).orderBy(desc(leaderboard.score)).limit(50);
    return NextResponse.json({ leaderboard: entries });
  } catch {
    return NextResponse.json({ leaderboard: [] });
  }
}
