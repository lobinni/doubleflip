import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Double Flip — On-Chain Memory Game | GenLayer",
  description:
    "Match pairs of GenLayer cats in this fully on-chain memory game. Provably random cards, AI anti-cheat via consensus, speed bonuses, and immutable leaderboards — built on GenLayer Studionet.",
  keywords: ["GenLayer", "blockchain game", "memory game", "card matching", "AI anti-cheat", "intelligent contracts", "Double Flip"],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-gray-950 text-white antialiased">{children}</body>
    </html>
  );
}
