import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { createClient } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

const STUDIONET_RPC = "https://studio.genlayer.com/api";
const CONTRACT_ADDRESS = "0x0Acb4Def01f4a07A4760C97411De4528D55D7B74";

// GenLayer Studionet chain params for MetaMask
const GENLAYER_CHAIN_ID = studionet.id; // 61999
const GENLAYER_CHAIN_ID_HEX = `0x${GENLAYER_CHAIN_ID.toString(16)}`;
const GENLAYER_CHAIN_PARAMS = {
  chainId: GENLAYER_CHAIN_ID_HEX,
  chainName: studionet.name || "Genlayer Studio Network",
  rpcUrls: [STUDIONET_RPC],
  nativeCurrency: studionet.nativeCurrency || {
    name: "GEN",
    symbol: "GEN",
    decimals: 18,
  },
  blockExplorerUrls: studionet.blockExplorers?.default?.url
    ? [studionet.blockExplorers.default.url]
    : [],
};

// MetaMask provider type
interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener: (
    event: string,
    handler: (...args: unknown[]) => void
  ) => void;
  isMetaMask?: boolean;
}

type GenLayerClient = ReturnType<typeof createClient>;

interface WalletContextType {
  isConnected: boolean;
  address: string | null;
  shortAddress: string;
  connect: () => Promise<void>;
  disconnect: () => void;
  client: GenLayerClient | null;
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

function getEthereum(): EthereumProvider | null {
  const w = window as Window & { ethereum?: EthereumProvider };
  return w.ethereum || null;
}

/**
 * Add GenLayer Studionet to MetaMask and switch to it.
 */
async function switchToGenLayerNetwork(ethereum: EthereumProvider) {
  const currentChainId = (await ethereum.request({
    method: "eth_chainId",
  })) as string;

  if (currentChainId === GENLAYER_CHAIN_ID_HEX) {
    return; // Already on GenLayer
  }

  try {
    // Try switching first
    await ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: GENLAYER_CHAIN_ID_HEX }],
    });
  } catch (switchError: unknown) {
    // If chain not added yet (error 4902), add it
    const err = switchError as { code?: number };
    if (err.code === 4902) {
      await ethereum.request({
        method: "wallet_addEthereumChain",
        params: [GENLAYER_CHAIN_PARAMS],
      });
      // Switch after adding
      await ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: GENLAYER_CHAIN_ID_HEX }],
      });
    } else {
      // If not 4902, try adding anyway (some wallets behave differently)
      try {
        await ethereum.request({
          method: "wallet_addEthereumChain",
          params: [GENLAYER_CHAIN_PARAMS],
        });
      } catch {
        throw switchError;
      }
    }
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [isConnected, setIsConnected] = useState(false);
  const [address, setAddress] = useState<string | null>(null);
  const [client, setClient] = useState<GenLayerClient | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Build a genlayer-js client from an address
  // MetaMask handles signing via window.ethereum provider
  const buildClient = useCallback((addr: `0x${string}`) => {
    return createClient({
      chain: studionet,
      endpoint: STUDIONET_RPC,
      account: addr, // SDK uses window.ethereum for signing
    });
  }, []);

  // Try to reconnect silently if previously connected
  useEffect(() => {
    const ethereum = getEthereum();
    if (!ethereum) return;

    const wasConnected = localStorage.getItem("doubleflip_wallet_connected");
    if (wasConnected !== "true") return;

    (async () => {
      try {
        const accounts = (await ethereum.request({
          method: "eth_accounts",
        })) as string[];
        if (accounts && accounts.length > 0) {
          // Ensure we're on GenLayer network
          await switchToGenLayerNetwork(ethereum);
          const addr = accounts[0] as `0x${string}`;
          setClient(buildClient(addr));
          setAddress(addr);
          setIsConnected(true);
        }
      } catch {
        // Silent — user will reconnect manually
      }
    })();
  }, [buildClient]);

  // Listen for account/chain changes
  useEffect(() => {
    const ethereum = getEthereum();
    if (!ethereum) return;

    const handleAccountsChanged = (newAccounts: unknown) => {
      const accs = newAccounts as string[];
      if (!accs || accs.length === 0) {
        setClient(null);
        setAddress(null);
        setIsConnected(false);
        localStorage.removeItem("doubleflip_wallet_connected");
      } else {
        const newAddr = accs[0] as `0x${string}`;
        setAddress(newAddr);
        setClient(buildClient(newAddr));
      }
    };

    const handleChainChanged = () => {
      // Reload to ensure everything is in sync
      window.location.reload();
    };

    ethereum.on("accountsChanged", handleAccountsChanged);
    ethereum.on("chainChanged", handleChainChanged);
    return () => {
      ethereum.removeListener("accountsChanged", handleAccountsChanged);
      ethereum.removeListener("chainChanged", handleChainChanged);
    };
  }, [buildClient]);

  const connect = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const ethereum = getEthereum();
      if (!ethereum) {
        throw new Error(
          "MetaMask not found. Please install the MetaMask browser extension."
        );
      }

      // 1. Request accounts from MetaMask
      const accounts = (await ethereum.request({
        method: "eth_requestAccounts",
      })) as string[];

      if (!accounts || accounts.length === 0) {
        throw new Error("No accounts found. Please unlock MetaMask.");
      }

      // 2. Switch MetaMask to GenLayer Studionet network
      await switchToGenLayerNetwork(ethereum);

      // 3. Build genlayer-js client with the connected address
      const addr = accounts[0] as `0x${string}`;
      const newClient = buildClient(addr);

      setClient(newClient);
      setAddress(addr);
      setIsConnected(true);
      localStorage.setItem("doubleflip_wallet_connected", "true");

      console.log(
        "[DoubleFlip] MetaMask connected on GenLayer Studionet:",
        addr
      );
    } catch (err) {
      console.error("[DoubleFlip] Connect error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to connect wallet"
      );
    } finally {
      setIsLoading(false);
    }
  }, [buildClient]);

  const disconnect = useCallback(() => {
    setClient(null);
    setAddress(null);
    setIsConnected(false);
    setError(null);
    localStorage.removeItem("doubleflip_wallet_connected");
    console.log("[DoubleFlip] Wallet disconnected");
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
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}
