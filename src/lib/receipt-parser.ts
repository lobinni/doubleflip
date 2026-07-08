// Parse GenLayer transaction receipt to extract the return value
// The SDK returns different receipt shapes depending on version/network
// This function handles all known formats

interface LeaderReceiptEntry {
  result?: {
    status?: string;
    payload?: {
      readable?: string;
    };
  };
}

interface ReceiptData {
  data?: {
    result?: unknown;
    calldata?: unknown;
  };
  consensus_data?: {
    leader_receipt?: LeaderReceiptEntry[];
  };
  result?: unknown;
  [key: string]: unknown;
}

export function extractResult(receipt: ReceiptData): string | null {
  // Method 1: receipt.data.result (newer SDK)
  const dataResult = receipt.data?.result;
  if (typeof dataResult === "string" && dataResult.length > 2) {
    console.log("[DoubleFlip] Result from receipt.data.result");
    return dataResult;
  }
  if (dataResult && typeof dataResult === "object") {
    console.log("[DoubleFlip] Result from receipt.data.result (object)");
    return JSON.stringify(dataResult);
  }

  // Method 2: receipt.consensus_data.leader_receipt[0].result.payload.readable
  const leaderReceipt = receipt.consensus_data?.leader_receipt;
  if (Array.isArray(leaderReceipt) && leaderReceipt.length > 0) {
    const first = leaderReceipt[0];
    const readable = first?.result?.payload?.readable;
    if (typeof readable === "string" && readable.length > 2) {
      console.log("[DoubleFlip] Result from leader_receipt.payload.readable");
      // The readable field is double-escaped JSON string, need to parse once to unwrap
      try {
        const unwrapped = JSON.parse(readable);
        if (typeof unwrapped === "string") {
          return unwrapped; // was double-wrapped
        }
        return readable;
      } catch {
        return readable;
      }
    }
  }

  // Method 3: Walk the entire receipt looking for game_id
  const fullStr = JSON.stringify(receipt);
  const match = fullStr.match(/"game_id":\s*"(game_\d+)"/);
  if (match) {
    // Try to extract the full JSON blob containing game_id
    const gameIdPattern = /\{[^{}]*"game_id":\s*"game_\d+"[^{}]*\}/;
    const jsonMatch = fullStr.match(gameIdPattern);
    if (jsonMatch) {
      console.log("[DoubleFlip] Result from regex extraction");
      try {
        // Unescape
        return jsonMatch[0].replace(/\\\\/g, "\\").replace(/\\"/g, '"');
      } catch {
        return jsonMatch[0];
      }
    }
  }

  console.log("[DoubleFlip] Could not extract result from receipt");
  return null;
}
