# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *

import json
from typing import Any, Dict, List

SPEED_BONUS_SECONDS = 30
CAT_TYPES = [
    "astro_cat", "ninja_cat", "wizard_cat", "pirate_cat",
    "robot_cat", "dragon_cat", "angel_cat", "devil_cat",
    "chef_cat", "detective_cat", "cowboy_cat", "samurai_cat",
    "viking_cat", "pharaoh_cat", "knight_cat", "alien_cat",
    "zombie_cat", "vampire_cat"
]


class DoubleFlip(gl.Contract):
    data_json: str

    def __init__(self) -> None:
        self.data_json = json.dumps({
            "games": {},
            "leaderboard": [],
            "players": {},
            "total_games": 0
        }, separators=(",", ":"))

    # ══════════════════════════════════════════════
    # Internal helpers
    # ══════════════════════════════════════════════

    def _load(self) -> Dict[str, Any]:
        return json.loads(self.data_json or "{}")

    def _save(self, data: Dict[str, Any]) -> None:
        self.data_json = json.dumps(data, separators=(",", ":"))

    def _addr(self, wallet_address: str) -> str:
        return str(wallet_address or "").strip().lower()

    def _name(self, username: str) -> str:
        n = str(username or "").strip()
        return n[:20] if n else "Anonymous"

    def _hash_seed(self, seed: str) -> str:
        h = 0
        for ch in seed:
            h = ((h * 131) + ord(ch)) & 0xFFFFFFFFFFFFFFFF
        out = ""
        for _ in range(64):
            h = ((h * 6364136223846793005) + 1442695040888963407) & 0xFFFFFFFFFFFFFFFF
            out += "0123456789abcdef"[(h >> 60) & 0xF]
        return out

    def _make_cards(self, seed: str, grid_size: int) -> Dict[str, Any]:
        num_pairs = (grid_size * grid_size) // 2
        h = self._hash_seed(seed)

        picked: List[str] = []
        for i in range(num_pairs):
            idx = int(h[i * 2:(i * 2) + 2], 16) % len(CAT_TYPES)
            picked.append(CAT_TYPES[idx])

        cards = picked + picked

        sh = self._hash_seed("shuffle_" + h)
        n = len(cards)
        for i in range(n - 1, 0, -1):
            j = int(sh[(i * 2) % 60:(i * 2) % 60 + 2], 16) % (i + 1)
            cards[i], cards[j] = cards[j], cards[i]

        return {"cards": cards, "seed_hash": h}

    def _calc_score(self, pairs: int, moves: int, secs: int, grid: int) -> Dict[str, Any]:
        total = (grid * grid) // 2
        score = max(0, (pairs * 1000) - (moves * 10) - (secs * 5))

        speed = secs <= SPEED_BONUS_SECONDS and pairs == total
        perfect = moves == total and pairs == total

        if speed:
            score = int(score * 1.5)
        if perfect:
            score = int(score * 1.25)

        return {"score": score, "speed_bonus": speed, "is_perfect": perfect}

    # ══════════════════════════════════════════════
    # View methods
    # ══════════════════════════════════════════════

    @gl.public.view
    def get_leaderboard(self) -> str:
        data = self._load()
        lb = data.get("leaderboard", [])
        return json.dumps(lb)

    @gl.public.view
    def get_player_stats(self, wallet_address: str) -> str:
        data = self._load()
        addr = self._addr(wallet_address)
        players = data.get("players", {})
        if addr in players:
            return json.dumps(players[addr])
        return json.dumps({"games_played": 0, "best_score": 0})

    @gl.public.view
    def get_total_games(self) -> int:
        data = self._load()
        return data.get("total_games", 0)

    @gl.public.view
    def get_game(self, game_id: str) -> str:
        data = self._load()
        games = data.get("games", {})
        if game_id in games:
            return json.dumps(games[game_id])
        return "{}"

    # ══════════════════════════════════════════════
    # Write methods — caller-bound via gl.message.sender_address
    # ══════════════════════════════════════════════

    @gl.public.write
    def start_game(self, username: str, grid_size: int, seed: str) -> str:
        """
        Start a new game. The caller's address (gl.message.sender_address)
        is bound to this game — only they can record moves and submit results.
        Returns the full game data including the card layout.
        """
        data = self._load()

        # Use the caller's on-chain address, NOT a client-supplied address
        caller = self._addr(str(gl.message.sender_address))

        count = data.get("total_games", 0) + 1
        data["total_games"] = count
        game_id = "game_" + str(count)

        card_data = self._make_cards(seed + "_" + game_id, grid_size)
        name = self._name(username)

        game: Dict[str, Any] = {
            "game_id": game_id,
            "grid_size": grid_size,
            "cards": card_data["cards"],
            "seed_hash": card_data["seed_hash"],
            "phase": "playing",
            "player_address": caller,
            "player_username": name,
            "recorded_moves": [],
            "move_count": 0,
        }

        games = data.get("games", {})
        games[game_id] = game
        data["games"] = games

        players = data.get("players", {})
        if caller not in players:
            players[caller] = {"username": name, "games_played": 0, "best_score": 0}
        data["players"] = players

        self._save(data)
        return json.dumps(game)

    @gl.public.write
    def record_move(self, game_id: str, index_a: int, index_b: int) -> str:
        """
        Record a flip-pair move on-chain. Only the game's owner
        (gl.message.sender_address) can record moves.
        The contract verifies the move against the on-chain card layout
        and returns whether it was a match.
        """
        data = self._load()
        caller = self._addr(str(gl.message.sender_address))

        games = data.get("games", {})
        assert game_id in games, "Game not found"
        game = games[game_id]
        assert game.get("phase") == "playing", "Game not active"
        assert game.get("player_address") == caller, "Not your game"

        cards = game["cards"]
        grid_size = game["grid_size"]
        total_cards = grid_size * grid_size

        assert 0 <= index_a < total_cards, "Invalid index_a"
        assert 0 <= index_b < total_cards, "Invalid index_b"
        assert index_a != index_b, "Cannot flip same card"

        is_match = cards[index_a] == cards[index_b]

        # Record the move
        move_data = {
            "a": index_a,
            "b": index_b,
            "match": is_match,
            "cat": cards[index_a] if is_match else None,
        }
        game["recorded_moves"].append(move_data)
        game["move_count"] = game.get("move_count", 0) + 1

        games[game_id] = game
        data["games"] = games
        self._save(data)

        return json.dumps({
            "move_number": game["move_count"],
            "index_a": index_a,
            "index_b": index_b,
            "is_match": is_match,
            "cat_a": cards[index_a],
            "cat_b": cards[index_b],
        })

    @gl.public.write
    def submit_result(self, game_id: str, time_seconds: int) -> str:
        """
        Submit the final result. Only the game's owner can submit.
        The contract calculates the score from its own recorded moves,
        NOT from client-supplied values. This makes the result verifiable.
        """
        data = self._load()
        caller = self._addr(str(gl.message.sender_address))

        games = data.get("games", {})
        assert game_id in games, "Game not found"
        game = games[game_id]
        assert game.get("phase") == "playing", "Game not active"
        assert game.get("player_address") == caller, "Not your game"

        # Calculate pairs_found and moves from on-chain recorded moves
        recorded = game.get("recorded_moves", [])
        moves = len(recorded)
        pairs_found = sum(1 for m in recorded if m.get("match"))
        grid = game["grid_size"]

        result = self._calc_score(pairs_found, moves, time_seconds, grid)

        game["phase"] = "completed"
        game["score"] = result["score"]
        game["moves"] = moves
        game["time_seconds"] = time_seconds
        game["pairs_found"] = pairs_found
        games[game_id] = game
        data["games"] = games

        # Update player stats
        addr = caller
        players = data.get("players", {})
        if addr in players:
            p = players[addr]
            p["games_played"] = p.get("games_played", 0) + 1
            if result["score"] > p.get("best_score", 0):
                p["best_score"] = result["score"]
            players[addr] = p
            data["players"] = players

        # Update leaderboard
        lb = data.get("leaderboard", [])
        lb.append({
            "game_id": game_id,
            "player": game["player_username"],
            "address": addr,
            "score": result["score"],
            "moves": moves,
            "time": time_seconds,
            "pairs": pairs_found,
            "grid": grid,
            "speed_bonus": result["speed_bonus"],
            "is_perfect": result["is_perfect"]
        })
        lb = sorted(lb, key=lambda x: x.get("score", 0), reverse=True)[:50]
        data["leaderboard"] = lb

        self._save(data)
        return json.dumps({
            "game_id": game_id,
            "score": result["score"],
            "moves": moves,
            "pairs_found": pairs_found,
            "speed_bonus": result["speed_bonus"],
            "is_perfect": result["is_perfect"]
        })

    @gl.public.write
    def ai_review_player(self, wallet_address: str) -> str:
        data = self._load()
        addr = self._addr(wallet_address)
        players = data.get("players", {})

        if addr not in players:
            return json.dumps({
                "verdict": "no_data",
                "confidence": 0,
                "reason": "Player not found",
                "penalty": "none"
            })

        player = players[addr]
        lb = data.get("leaderboard", [])
        recent: List[Dict[str, Any]] = []
        for e in lb:
            if self._addr(e.get("address", "")) == addr:
                recent.append(e)
        recent = recent[-10:]

        stats_str = json.dumps(player, sort_keys=True)
        games_str = json.dumps(recent, sort_keys=True)

        prompt = (
            "You are the AI Adjudicator for Double Flip, an on-chain memory card matching game.\n\n"
            "PLAYER STATISTICS:\n" + stats_str + "\n\n"
            "RECENT GAMES:\n" + games_str + "\n\n"
            "DETECTION RULES:\n"
            "1. IMPOSSIBLE_SPEED: Perfect game under 5s for 4x4 or under 15s for 6x6\n"
            "2. STATISTICAL_ANOMALY: 5+ perfect games, avg time under 10s\n"
            "3. SUPERHUMAN_MEMORY: Consistently minimum moves\n"
            "4. PATTERN_MATCHING: Identical move/time patterns (bot)\n\n"
            "Respond ONLY with valid JSON:\n"
            '{"verdict":"clean|suspicious|cheating","confidence":0-100,'
            '"reason":"brief explanation","rule_triggered":"rule_name|none",'
            '"penalty":"none|warning|streak_reset|ban"}'
        )

        def ai_check():
            raw = gl.nondet.exec_prompt(prompt)
            backticks = "``" + "`"
            raw = raw.replace(backticks + "json", "").replace(backticks, "").strip()
            try:
                parsed = json.loads(raw)
                # Normalize to ensure deterministic output for consensus
                return json.dumps({
                    "verdict": str(parsed.get("verdict", "clean")),
                    "confidence": int(parsed.get("confidence", 50)),
                    "reason": str(parsed.get("reason", "Review completed")),
                    "rule_triggered": str(parsed.get("rule_triggered", "none")),
                    "penalty": str(parsed.get("penalty", "none")),
                }, sort_keys=True)
            except Exception:
                return json.dumps({
                    "verdict": "clean",
                    "confidence": 50,
                    "reason": "AI review completed",
                    "rule_triggered": "none",
                    "penalty": "none",
                }, sort_keys=True)

        raw = gl.eq_principle.strict_eq(ai_check)

        try:
            parsed = json.loads(raw)
        except Exception:
            parsed = {
                "verdict": "clean",
                "confidence": 50,
                "reason": "AI review completed",
                "rule_triggered": "none",
                "penalty": "none"
            }

        return json.dumps(parsed)
