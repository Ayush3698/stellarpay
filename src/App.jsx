import { useCallback, useEffect, useRef, useState } from "react";
import {
  isFreighterInstalled,
  hasExistingAccess,
  connectWallet,
  readAddress,
  signTransaction,
} from "./lib/freighter";
import {
  fetchXlmBalance,
  buildPaymentTransaction,
  submitSignedTransaction,
  isValidPublicKey,
} from "./lib/stellar";

function shortenAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

function timestamp() {
  return new Date().toLocaleTimeString([], { hour12: false });
}

let entryId = 0;

export default function App() {
  const [freighterPresent, setFreighterPresent] = useState(null); // null = checking
  const [publicKey, setPublicKey] = useState(null);
  const [balance, setBalance] = useState(null); // null = unknown, "unfunded" handled separately
  const [accountUnfunded, setAccountUnfunded] = useState(false);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState("");

  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);

  const [entries, setEntries] = useState([]);
  const logEndRef = useRef(null);

  const pushEntry = useCallback((entry) => {
    entryId += 1;
    setEntries((prev) => [...prev, { id: entryId, time: timestamp(), ...entry }]);
    return entryId;
  }, []);

  const updateEntry = useCallback((id, patch) => {
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);

  const loadBalance = useCallback(async (key) => {
    setBalanceLoading(true);
    try {
      const bal = await fetchXlmBalance(key);
      if (bal === null) {
        setAccountUnfunded(true);
        setBalance(null);
      } else {
        setAccountUnfunded(false);
        setBalance(bal);
      }
    } catch (err) {
      pushEntry({ status: "error", label: "BALANCE FETCH", detail: err.message });
    } finally {
      setBalanceLoading(false);
    }
  }, [pushEntry]);

  // Detect Freighter and silently restore a prior session on load.
  useEffect(() => {
    (async () => {
      const installed = await isFreighterInstalled();
      setFreighterPresent(installed);
      if (!installed) return;

      const allowed = await hasExistingAccess();
      if (allowed) {
        try {
          const address = await readAddress();
          setPublicKey(address);
          loadBalance(address);
        } catch {
          // No existing session; user will need to click Connect.
        }
      }
    })();
  }, [loadBalance]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [entries]);

  async function handleConnect() {
    setConnectError("");
    setConnecting(true);
    try {
      const address = await connectWallet();
      setPublicKey(address);
      await loadBalance(address);
    } catch (err) {
      setConnectError(err.message || "Could not connect to Freighter.");
    } finally {
      setConnecting(false);
    }
  }

  function handleDisconnect() {
    setPublicKey(null);
    setBalance(null);
    setAccountUnfunded(false);
    setConnectError("");
  }

  function validateForm() {
    if (!destination.trim()) return "Enter a destination address.";
    if (!isValidPublicKey(destination.trim())) return "That doesn't look like a valid Stellar address.";
    if (destination.trim() === publicKey) return "You can't send a payment to your own address.";
    const numeric = Number(amount);
    if (!amount || Number.isNaN(numeric) || numeric <= 0) return "Enter an amount greater than 0.";
    if (balance !== null && numeric > Number(balance)) return "Amount exceeds your available balance.";
    return "";
  }

  async function handleSend(e) {
    e.preventDefault();
    const error = validateForm();
    setFormError(error);
    if (error) return;

    setSending(true);
    const dest = destination.trim();
    const amt = amount.trim();
    const id = pushEntry({
      status: "pending",
      label: "PAYMENT",
      detail: `${amt} XLM → ${shortenAddress(dest)}`,
    });

    try {
      const xdr = await buildPaymentTransaction({
        sourcePublicKey: publicKey,
        destination: dest,
        amount: amt,
      });
      const signedXdr = await signTransaction(xdr, publicKey);
      const result = await submitSignedTransaction(signedXdr);

      updateEntry(id, {
        status: "success",
        detail: `${amt} XLM → ${shortenAddress(dest)}`,
        hash: result.hash,
      });
      setDestination("");
      setAmount("");
      await loadBalance(publicKey);
    } catch (err) {
      const message =
        err?.response?.data?.extras?.result_codes?.operations?.join(", ") ||
        err?.response?.data?.extras?.result_codes?.transaction ||
        err.message ||
        "Transaction failed.";
      updateEntry(id, { status: "error", detail: message });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="page">
      <div className="console">
        <div className="console-titlebar">
          <span className="dot" />
          <span className="dot" />
          <span className="dot" />
          <span className="label">stellar · payment · console</span>
        </div>

        {freighterPresent === false && (
          <div className="banner banner-error">
            Freighter extension not detected. Install it from{" "}
            <a href="https://www.freighter.app/" target="_blank" rel="noreferrer" style={{ color: "inherit" }}>
              freighter.app
            </a>{" "}
            and refresh this page.
          </div>
        )}

        {connectError && <div className="banner banner-error">{connectError}</div>}

        <div className="panel">
          <p className="eyebrow">Wallet</p>
          {publicKey ? (
            <div className="row">
              <span className="address-chip">{shortenAddress(publicKey)}</span>
              <button className="btn btn-ghost" onClick={handleDisconnect}>
                Disconnect
              </button>
            </div>
          ) : (
            <button
              className="btn btn-primary"
              onClick={handleConnect}
              disabled={connecting || freighterPresent !== true}
            >
              {connecting ? "Connecting…" : "Connect Freighter"}
            </button>
          )}
        </div>

        {publicKey && (
          <div className="panel">
            <p className="eyebrow">Balance</p>
            {accountUnfunded ? (
              <>
                <p className="empty-state">Account not yet funded on testnet.</p>
                <p className="helper-text">
                  Fund it via{" "}
                  <a
                    href={`https://friendbot.stellar.org?addr=${publicKey}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{ color: "var(--accent)" }}
                  >
                    Friendbot
                  </a>{" "}
                  then reconnect to refresh.
                </p>
              </>
            ) : (
              <div className="balance-figure">
                {balanceLoading ? "…" : Number(balance ?? 0).toFixed(4)}
                <span className="unit">XLM</span>
              </div>
            )}
          </div>
        )}

        {publicKey && !accountUnfunded && (
          <div className="panel">
            <p className="eyebrow">Send payment</p>
            <form onSubmit={handleSend}>
              <div className="field">
                <label htmlFor="destination">Destination address</label>
                <input
                  id="destination"
                  type="text"
                  placeholder="G..."
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  autoComplete="off"
                  spellCheck="false"
                />
              </div>
              <div className="field">
                <label htmlFor="amount">Amount (XLM)</label>
                <input
                  id="amount"
                  type="number"
                  step="0.0000001"
                  min="0"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              {formError && <div className="field-error">{formError}</div>}
              <button className="btn btn-primary" type="submit" disabled={sending}>
                {sending ? "Sending…" : "Send XLM"}
              </button>
            </form>
          </div>
        )}

        <div className="panel">
          <p className="eyebrow">Ledger tape</p>
          {entries.length === 0 ? (
            <p className="empty-state">No transactions yet in this session.</p>
          ) : (
            <div className="log">
              {entries.map((entry, i) => (
                <div key={entry.id} className={`log-entry status-${entry.status}`}>
                  <div className="line1">
                    <span>[{entry.time}]</span>
                    <span className={`status-tag status-${entry.status}`}>
                      {entry.status === "pending" && "PENDING"}
                      {entry.status === "success" && "SUCCESS"}
                      {entry.status === "error" && "FAILED"}
                    </span>
                    <span>{entry.label}</span>
                  </div>
                  <div className="detail">
                    {entry.detail}
                    {entry.hash && (
                      <>
                        {" "}
                        <a
                          href={`https://stellar.expert/explorer/testnet/tx/${entry.hash}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {shortenAddress(entry.hash)}
                        </a>
                        <button
                          className="copy-btn"
                          onClick={() => navigator.clipboard.writeText(entry.hash)}
                        >
                          copy hash
                        </button>
                      </>
                    )}
                    {i === entries.length - 1 && entry.status === "pending" && <span className="cursor" />}
                  </div>
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
