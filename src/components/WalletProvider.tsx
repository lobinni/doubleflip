"use client";

import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const STUDIONET_RPC = "https://studio.genlayer.com/api";

// Hardcoded deployed contract — always use this
const CONTRACT_ADDRESS = "0x21Cdae1422D8d620e9793ac7048c84B8a94441a1";

interface WalletContextType {
  isConnected: boolean;
  address: string | null;
  shortAddress: string;
  connect: () => Promise<void>;
  disconnect: () => void;
  client: ReturnType<typeof createClient> | null;
  isLoading: boolean;
  error: string | null;
  contractAddress: string;
  walletType: "metamask" | "local" | null;
}

const WalletContext = createContext<WalletContextType>({
  isConnected: false,
  address: null,
  shortAddress: "",
  connect: async () => {},
  disconnect: () => {},
  client: null,
  isLoading: false,
  error: null,
  contractAddress: CONTRACT_ADDRESS,
  walletType: null,
});

export function useWallet() {
  return useContext(WalletContext);
}

function generatePrivateKey(): `0x${string}` {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return `0x${Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("")}` as `0x${string}`;
}

function connectLocalWallet(): { client: ReturnType<typeof createClient>; address: string; privateKey: `0x${string}` } {
  let privateKey = (typeof window !== "undefined" ? localStorage.getItem("doubleflip_pk") : null) as `0x${string}` | null;
  if (!privateKey) {
    privateKey = generatePrivateKey();
    if (typeof window !== "undefined") localStorage.setItem("doubleflip_pk", privateKey);
  }
  const account = createAccount(privateKey);
  const client = createClient({
    chain: studionet,
    endpoint: STUDIONET_RPC,
    account,
  });
  return { client, address: account.address, privateKey };
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [client, setClient] = useState<ReturnType<typeof createClient> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [walletType, setWalletType] = useState<"metamask" | "local" | null>(null);

  // Auto-connect on mount
  useEffect(() => {
    try {
      const { client: c, address: a } = connectLocalWallet();
      setClient(c);
      setAddress(a);
      setIsConnected(true);
      setWalletType("local");
      console.log("[DoubleFlip] Auto-connected wallet:", a);
      console.log("[DoubleFlip] Contract:", CONTRACT_ADDRESS);
    } catch (err) {
      console.error("[DoubleFlip] Auto-connect failed:", err);
    }
  }, []);

  const connect = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Try MetaMask
      const ethereum = (window as Window & { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown>; on: (event: string, handler: (accounts: string[]) => void) => void } }).ethereum;

      if (ethereum) {
        try {
          const accounts = await ethereum.request({ method: "eth_requestAccounts" }) as string[];
          if (accounts && accounts.length > 0) {
            const addr = accounts[0] as `0x${string}`;
            const newClient = createClient({
              chain: studionet,
              endpoint: STUDIONET_RPC,
              account: addr,
            });
            setClient(newClient);
            setAddress(addr);
            setIsConnected(true);
            setWalletType("metamask");
            console.log("[DoubleFlip] MetaMask connected:", addr);

            ethereum.on("accountsChanged", (newAccounts: string[]) => {
              if (newAccounts.length === 0) {
                disconnect();
              } else {
                setAddress(newAccounts[0]);
              }
            });
            return;
          }
        } catch (mmErr) {
          console.log("[DoubleFlip] MetaMask failed, using local:", mmErr);
        }
      }

      // Fallback: local wallet
      const { client: c, address: a } = connectLocalWallet();
      setClient(c);
      setAddress(a);
      setIsConnected(true);
      setWalletType("local");
      console.log("[DoubleFlip] Local wallet connected:", a);
    } catch (err) {
      console.error("[DoubleFlip] Connect error:", err);
      setError(err instanceof Error ? err.message : "Failed to connect wallet");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setClient(null);
    setAddress(null);
    setIsConnected(false);
    setWalletType(null);
  }, []);

  const shortAddress = address
    ? `${address.slice(0, 6)}...${address.slice(-4)}`
    : "";

  return (
    <WalletContext.Provider
      value={{
        isConnected,
        address,
        shortAddress,
        connect,
        disconnect,
        client,
        isLoading,
        error,
        contractAddress: CONTRACT_ADDRESS,
        walletType,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}
