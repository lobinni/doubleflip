import { getCatById } from "../lib/game-logic";

interface GameCardProps {
  catId: string;
  isFlipped: boolean;
  isMatched: boolean;
  onClick: () => void;
  disabled: boolean;
  index: number;
}

const CAT_VISUALS: Record<
  string,
  { bg: string; icon: string; pattern: string }
> = {
  astro_cat: {
    bg: "from-indigo-500 to-purple-600",
    icon: "🚀",
    pattern: "✨🌟⭐",
  },
  ninja_cat: {
    bg: "from-gray-800 to-gray-900",
    icon: "🥷",
    pattern: "🌙💫⚡",
  },
  wizard_cat: {
    bg: "from-violet-500 to-purple-700",
    icon: "🧙",
    pattern: "✨🔮💎",
  },
  pirate_cat: {
    bg: "from-amber-500 to-orange-600",
    icon: "🏴‍☠️",
    pattern: "💰🗡️🦜",
  },
  robot_cat: {
    bg: "from-blue-500 to-cyan-500",
    icon: "🤖",
    pattern: "⚙️🔧💡",
  },
  dragon_cat: {
    bg: "from-red-500 to-orange-500",
    icon: "🐉",
    pattern: "🔥💥🌋",
  },
  angel_cat: {
    bg: "from-yellow-300 to-amber-400",
    icon: "😇",
    pattern: "☁️🌈💛",
  },
  devil_cat: {
    bg: "from-red-600 to-red-800",
    icon: "😈",
    pattern: "🔥👹💀",
  },
  chef_cat: {
    bg: "from-emerald-400 to-green-600",
    icon: "👨‍🍳",
    pattern: "🍳🧁🍕",
  },
  detective_cat: {
    bg: "from-gray-500 to-gray-700",
    icon: "🕵️",
    pattern: "🔍🗝️📋",
  },
  cowboy_cat: {
    bg: "from-amber-700 to-yellow-800",
    icon: "🤠",
    pattern: "🌵🐴🏜️",
  },
  samurai_cat: {
    bg: "from-red-800 to-red-900",
    icon: "⚔️",
    pattern: "🎌🏯🌸",
  },
  viking_cat: {
    bg: "from-blue-700 to-indigo-900",
    icon: "🪓",
    pattern: "⛵🗡️❄️",
  },
  pharaoh_cat: {
    bg: "from-yellow-500 to-amber-600",
    icon: "👑",
    pattern: "🏛️🐪☀️",
  },
  knight_cat: {
    bg: "from-gray-600 to-slate-800",
    icon: "🛡️",
    pattern: "⚔️🏰🐎",
  },
  alien_cat: {
    bg: "from-green-400 to-emerald-600",
    icon: "👽",
    pattern: "🛸🌍💚",
  },
  zombie_cat: {
    bg: "from-lime-600 to-green-800",
    icon: "🧟",
    pattern: "🧠💀🌿",
  },
  vampire_cat: {
    bg: "from-purple-700 to-violet-900",
    icon: "🧛",
    pattern: "🦇🌙🩸",
  },
};

export default function GameCard({
  catId,
  isFlipped,
  isMatched,
  onClick,
  disabled,
  index,
}: GameCardProps) {
  const cat = getCatById(catId);
  const visual = CAT_VISUALS[catId] || {
    bg: "from-gray-500 to-gray-700",
    icon: "🐱",
    pattern: "✨",
  };

  return (
    <div
      className="perspective-1000"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <button
        onClick={onClick}
        disabled={disabled || isMatched}
        className={`
          relative w-full aspect-square rounded-xl transition-all duration-300 cursor-pointer
          ${isMatched ? "animate-match-pop" : ""}
          ${disabled && !isMatched ? "pointer-events-none" : ""}
          ${!isFlipped && !isMatched ? "hover:scale-105 hover:shadow-lg hover:shadow-purple-500/30" : ""}
        `}
      >
        {/* Card Back */}
        <div
          className={`
            absolute inset-0 rounded-xl transition-all duration-300 preserve-3d
            ${isFlipped || isMatched ? "opacity-0 scale-95" : "opacity-100 scale-100"}
          `}
        >
          <div className="w-full h-full rounded-xl bg-gradient-to-br from-indigo-600 via-purple-600 to-pink-500 flex items-center justify-center border-2 border-purple-400/30 shadow-lg shadow-purple-500/20">
            <div className="text-center">
              <div className="text-3xl sm:text-4xl mb-1 animate-float">🐱</div>
              <div className="text-[9px] sm:text-[10px] font-bold text-white/70 tracking-widest uppercase">
                FlipIt
              </div>
            </div>
            <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-white/10 to-transparent" />
          </div>
        </div>

        {/* Card Front */}
        <div
          className={`
            absolute inset-0 rounded-xl transition-all duration-300 preserve-3d
            ${isFlipped || isMatched ? "opacity-100 scale-100" : "opacity-0 scale-95"}
            ${isMatched ? "ring-2 ring-green-400 shadow-lg shadow-green-400/30" : ""}
          `}
        >
          <div
            className={`w-full h-full rounded-xl bg-gradient-to-br ${visual.bg} flex flex-col items-center justify-center border-2 ${isMatched ? "border-green-400/50" : "border-white/20"} shadow-lg relative overflow-hidden`}
          >
            {/* Pattern overlay */}
            <div className="absolute inset-0 opacity-10 text-4xl flex flex-wrap items-center justify-center gap-2 p-2">
              {visual.pattern
                .split("")
                .filter((c) => c.trim())
                .map((p, i) => (
                  <span key={i} className="block">
                    {p}
                  </span>
                ))}
            </div>

            {/* Cat icon */}
            <div className="text-4xl sm:text-5xl mb-1 relative z-10 drop-shadow-lg">
              {visual.icon}
            </div>
            <div className="text-lg sm:text-xl relative z-10">🐱</div>
            <div className="text-[8px] sm:text-[9px] font-bold text-white/80 mt-1 relative z-10 tracking-wide">
              {cat?.name || catId}
            </div>

            {/* Matched checkmark */}
            {isMatched && (
              <div className="absolute top-1 right-1 w-5 h-5 sm:w-6 sm:h-6 bg-green-500 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-lg z-20">
                ✓
              </div>
            )}

            <div className="absolute inset-0 rounded-xl bg-gradient-to-t from-black/20 to-transparent" />
          </div>
        </div>
      </button>
    </div>
  );
}
