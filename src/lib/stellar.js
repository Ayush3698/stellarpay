import {
  Horizon,
  TransactionBuilder,
  Networks,
  Operation,
  Asset,
  BASE_FEE,
} from "@stellar/stellar-sdk";

export const HORIZON_URL = "https://horizon-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;
export const FRIENDBOT_URL = "https://friendbot.stellar.org";

const server = new Horizon.Server(HORIZON_URL);

/**
 * Fetch the native XLM balance for a given public key.
 * Returns null if the account does not exist on the network yet
 * (i.e. it has never been funded / created).
 */
export async function fetchXlmBalance(publicKey) {
  try {
    const account = await server.loadAccount(publicKey);
    const native = account.balances.find((b) => b.asset_type === "native");
    return native ? native.balance : "0";
  } catch (err) {
    if (err?.response?.status === 404) {
      return null; // account not found / unfunded
    }
    throw err;
  }
}

/**
 * Ask Friendbot to fund a testnet account. Only works on testnet.
 */
export async function fundWithFriendbot(publicKey) {
  const res = await fetch(`${FRIENDBOT_URL}?addr=${encodeURIComponent(publicKey)}`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Friendbot funding failed: ${body || res.statusText}`);
  }
  return res.json();
}

/**
 * Build an unsigned XDR for a native XLM payment from `sourcePublicKey`
 * to `destination` for the given `amount` (as a decimal string, e.g. "10.5").
 */
export async function buildPaymentTransaction({ sourcePublicKey, destination, amount, memo }) {
  const sourceAccount = await server.loadAccount(sourcePublicKey);

  const builder = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      Operation.payment({
        destination,
        asset: Asset.native(),
        amount: String(amount),
      })
    )
    .setTimeout(180);

  const transaction = builder.build();
  return transaction.toXDR();
}

/**
 * Submit a signed transaction XDR to the Stellar testnet via Horizon.
 */
export async function submitSignedTransaction(signedXdr) {
  const tx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);
  return server.submitTransaction(tx);
}

/**
 * Basic shape validation for a Stellar public key (G... , 56 chars).
 */
export function isValidPublicKey(key) {
  return typeof key === "string" && /^G[A-Z2-7]{55}$/.test(key.trim());
}
