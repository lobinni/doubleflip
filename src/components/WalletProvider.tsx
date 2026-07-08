"use client";

import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const STUDIONET_RPC = "https://studio.genlayer.com/api";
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
});

export function useWallet() {
  return useContext(WalletContext);
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [client, setClient] = useState<ReturnType<typeof createClient> | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const connect = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const ethereum = (window as Window & {
        ethereum?: {
          request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
          on: (event: string, handler: (...args: unknown[]) => void) => void;
        };
      }).ethereum;

      if (!ethereum) {
        throw new Error("MetaMask not found. Please install MetaMask extension.");
      }

      const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as string[];
      if (!accounts || accounts.length === 0) {
        throw new Error("No accounts found. Please unlock MetaMask.");
      }

      const addr = accounts[0] as `0x${string}`;
      const newClient = createClient({
        chain: studionet,
        endpoint: STUDIONET_RPC,
        account: addr,
      });

      setClient(newClient);
      setAddress(addr);
      setIsConnected(true);
      console.log("[DoubleFlip] MetaMask connected:", addr);

      ethereum.on("accountsChanged", (newAccounts: unknown) => {
        const accs = newAccounts as string[];
        if (!accs || accs.length === 0) {
          setClient(null);
          setAddress(null);
          setIsConnected(false);
        } else {
          const newAddr = accs[0] as `0x${string}`;
          setAddress(newAddr);
          setClient(
            createClient({ chain: studionet, endpoint: STUDIONET_RPC, account: newAddr })
          );
        }
      });
    } catch (err) {
      console.error("[DoubleFlip] Connect error:", err);
      setError(err instanceof Error ? err.message : "Failed to connect");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    setClient(null);
    setAddress(null);
    setIsConnected(false);
    setError(null);
  }, []);

  const shortAddress = address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "";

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
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}
