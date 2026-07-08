# 🎴 Double Flip — On-Chain Memory Game on GenLayer

Match pairs of GenLayer cats with provably random cards, AI-powered anti-cheat, and immutable leaderboards — fully on-chain.

**🌐 Live App:** [doubleflip.vercel.app](https://doubleflip.vercel.app)

**⛓️ Contract:** [`0x21Cdae1422D8d620e9793ac7048c84B8a94441a1`](https://explorer-studio.genlayer.com/address/0x21Cdae1422D8d620e9793ac7048c84B8a94441a1)

---

## ⛓️ On-Chain Flow

```
1. Start Game → cards generated instantly, start_game() runs in background on GenLayer
2. Play → match pairs of 18 unique GenLayer cats
3. Submit → contract.submit_result(game_id, address, moves, time, pairs) writes to blockchain
4. AI Check → contract.ai_review_player(address) runs LLM via Optimistic Democracy consensus
```

## 🚀 Deploy to Vercel

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "Double Flip — on-chain memory game"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/double-flip.git
git push -u origin main
```

### 2. Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new)
2. Import your GitHub repo
3. Framework: **Next.js** (auto-detected)
4. No environment variables needed — game runs fully on GenLayer
5. Click **Deploy**

The app works without a database — all game logic runs on GenLayer blockchain. The PostgreSQL database is optional (for local leaderboard caching).

### 3. (Optional) Add Database

If you want the local leaderboard API to work, add a PostgreSQL database:
- Vercel Postgres, Neon, Supabase, etc.
- Add `DATABASE_URL` environment variable in Vercel dashboard

---

## 🏗️ Architecture

```
┌─────────────────┐     ┌──────────────────┐     ┌────────────────────────┐
│   Next.js App   │────▶│  GenLayer RPC    │────▶│  Intelligent Contract  │
│   React 19      │     │  Studionet       │     │  Python on GenVM       │
│   genlayer-js   │     │                  │     │                        │
│   Tailwind CSS  │     │  Validators +    │     │  start_game()          │
│                 │     │  LLM Consensus   │     │  submit_result()       │
└─────────────────┘     └──────────────────┘     │  ai_review_player()    │
                                                  └────────────────────────┘
```

## 🐱 18 GenLayer Cats

Astro 🚀 · Ninja 🥷 · Wizard 🧙 · Pirate 🏴‍☠️ · Robot 🤖 · Dragon 🐉 · Angel 😇 · Devil 😈 · Chef 👨‍🍳 · Detective 🕵️ · Cowboy 🤠 · Samurai ⚔️ · Viking 🪓 · Pharaoh 👑 · Knight 🛡️ · Alien 👽 · Zombie 🧟 · Vampire 🧛

## 🤖 AI Anti-Cheat Rules

| Rule | Trigger |
|------|---------|
| IMPOSSIBLE_SPEED | Perfect game under 5s (4×4) or 15s (6×6) |
| STATISTICAL_ANOMALY | 5+ perfect games, avg time under 10s |
| SUPERHUMAN_MEMORY | Consistently minimum moves |
| PATTERN_MATCHING | Identical move/time patterns (bot) |

## 📁 Project Structure

```
contracts/doubleflip_game.py    # GenLayer Intelligent Contract
src/
  components/
    WalletProvider.tsx           # Auto-connect GenLayer wallet
    GameBoard.tsx                # Game board + background on-chain registration
    GameComplete.tsx             # Score submit + AI review (both on-chain)
    GameCard.tsx                 # Card component with animations
    Leaderboard.tsx              # Score rankings
  lib/
    game-logic.ts                # Score calculation, card generation
    receipt-parser.ts            # Parse GenLayer receipt formats
    genlayer-client.ts           # SDK utilities
  app/
    page.tsx                     # Main game page
    layout.tsx                   # Root layout
    globals.css                  # Tailwind + animations
    api/                         # Optional API routes (need DB)
  db/
    schema.ts                    # Drizzle ORM schema (optional)
    index.ts                     # DB connection (graceful when missing)
```

## 🔧 Local Development

```bash
npm install
npm run dev
```

No database required — game works fully with GenLayer blockchain.

## 📜 License

MIT — Built on [GenLayer](https://genlayer.com)
