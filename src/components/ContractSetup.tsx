"use client";

import { useWallet } from "./WalletProvider";

interface ContractSetupProps {
  onComplete: () => void;
}

export default function ContractSetup({ onComplete }: ContractSetupProps) {
  const { contractAddress } = useWallet();

  return (
    <div className="max-w-2xl mx-auto text-center py-12">
      <p className="text-gray-400 text-sm">Contract: {contractAddress}</p>
      <button onClick={onComplete} className="mt-4 text-gray-500 hover:text-gray-300 text-sm cursor-pointer">
        Back
      </button>
    </div>
  );
}
