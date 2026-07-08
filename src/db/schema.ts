import { pgTable, serial, text, integer, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";

export const games = pgTable("games", {
  id: serial("id").primaryKey(),
  gameId: text("game_id").notNull().unique(),
  playerAddress: text("player_address").notNull(),
  playerName: text("player_name").default("Anonymous"),
  gridSize: integer("grid_size").notNull().default(4),
  cards: jsonb("cards").$type<string[]>(),
  moves: integer("moves").default(0),
  timeSeconds: integer("time_seconds").default(0),
  pairsFound: integer("pairs_found").default(0),
  score: integer("score").default(0),
  status: text("status").notNull().default("active"),
  txHash: text("tx_hash"),
  seedHash: text("seed_hash"),
  flagged: boolean("flagged").default(false),
  verdict: text("verdict").default("clean"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const leaderboard = pgTable("leaderboard", {
  id: serial("id").primaryKey(),
  playerAddress: text("player_address").notNull(),
  playerName: text("player_name").default("Anonymous"),
  score: integer("score").notNull(),
  moves: integer("moves").notNull(),
  timeSeconds: integer("time_seconds").notNull(),
  pairsFound: integer("pairs_found").notNull(),
  gridSize: integer("grid_size").notNull().default(4),
  gameId: text("game_id"),
  txHash: text("tx_hash"),
  flagged: boolean("flagged").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const contractState = pgTable("contract_state", {
  id: serial("id").primaryKey(),
  contractAddress: text("contract_address"),
  deployTxHash: text("deploy_tx_hash"),
  network: text("network").default("studionet"),
  status: text("status").default("pending"),
  deployedAt: timestamp("deployed_at").defaultNow(),
});
