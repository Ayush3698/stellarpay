import {
  isConnected,
  isAllowed,
  requestAccess,
  getAddress,
  signTransaction as freighterSignTransaction,
} from "@stellar/freighter-api";
import { NETWORK_PASSPHRASE } from "./stellar";

/**
 * Detects whether the Freighter browser extension is installed at all.
 */
export async function isFreighterInstalled() {
  try {
    const res = await isConnected();
    return !res.error;
  } catch {
    return false;
  }
}

/**
 * Checks if this site has already been granted access previously,
 * so we can silently reconnect on page load without a popup.
 */
export async function hasExistingAccess() {
  try {
    const res = await isAllowed();
    return !res.error && res.isAllowed;
  } catch {
    return false;
  }
}

/**
 * Prompts the user (via the Freighter popup) to connect their wallet.
 * Returns the connected public key.
 */
export async function connectWallet() {
  const access = await requestAccess();
  if (access.error) {
    throw new Error(access.error?.message || "Wallet connection was rejected.");
  }
  return access.address;
}

/**
 * Reads the currently authorized address without prompting, useful
 * for restoring a session on reload.
 */
export async function readAddress() {
  const res = await getAddress();
  if (res.error) {
    throw new Error(res.error?.message || "Could not read wallet address.");
  }
  return res.address;
}

/**
 * Signs a transaction XDR with Freighter, scoped to the testnet
 * network passphrase, and returns the signed XDR.
 */
export async function signTransaction(xdr, address) {
  const res = await freighterSignTransaction(xdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address,
  });
  if (res.error) {
    throw new Error(res.error?.message || "Transaction signing was rejected.");
  }
  return res.signedTxXdr;
}
