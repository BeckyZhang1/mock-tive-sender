import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  post,
  poll,
  endpoint,
  type Result,
  type Receipt,
  type EventDetail,
} from "./api";
import { generate } from "./generate";
import { payloads } from "../sample-tive-payloads.json";
import "./style.css";

const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const formatError = (err: {
  path: string;
  code: string;
  message: string;
  request_id: string;
}) =>
  [err.code, err.path, err.message, err.request_id].filter(Boolean).join(" · ");

function App() {
  const [key, setKey] = useState("");
  const [sample, setSample] = useState("0");
  const [account, setAccount] = useState("");
  const [body, setBody] = useState(pretty(payloads[0].payload));
  const [last, setLast] = useState<string>();
  const [ack, setAck] = useState<Result<Receipt>>();
  const [detail, setDetail] = useState<EventDetail>();
  const [id, setId] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function choose(index: string) {
    if (
      index === "new" &&
      account &&
      (!/^-?\d+$/.test(account) || !Number.isSafeInteger(Number(account)))
    ) {
      setNotice(
        "Enter a whole, safe integer for Account ID or leave it blank.",
      );
      return;
    }
    setNotice("");
    setSample(index);
    setBody(
      pretty(
        index === "new"
          ? generate(account === "" ? undefined : Number(account))
          : payloads[Number(index)].payload,
      ),
    );
  }

  function reset() {
    active.current?.abort();
    setBusy(false);
    setAck(undefined);
    setLast(undefined);
    setDetail(undefined);
    setNotice("");
    setId("");
  }

  async function run(payload?: string) {
    const requested = id.trim();
    if (
      payload === undefined &&
      !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requested)
    ) {
      setNotice("Enter a complete event UUID.");
      return;
    }
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setBusy(true);
    setNotice("");
    setDetail(undefined);
    let eventId = requested;
    let posting = payload !== undefined;
    try {
      if (payload !== undefined) {
        setLast(payload);
        setAck(undefined);
        setId("");
        const result = await post(payload, key, signal);
        signal.throwIfAborted();
        setAck(result);
        if (!result.ok) return;
        eventId = result.value.event_id;
        setId(eventId);
        posting = false;
      }
      const result = await poll(eventId, key, signal, setDetail);
      signal.throwIfAborted();
      if (!result)
        setNotice(
          "Processing status is still unknown. Refresh this event to check again.",
        );
      else if (!result.ok)
        setNotice("GET " + result.http + " · " + formatError(result.fault));
    } catch {
      if (!signal.aborted)
        setNotice(
          posting
            ? "Receipt unknown. Check the API connection and resend the exact payload."
            : "Status unavailable. Check the API connection and refresh.",
        );
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  const ready = key.length > 0 && !busy;
  const eventState = detail?.status ?? (ack?.ok ? ack.value.status : undefined);
  return (
    <>
      <header>
        <div className="wrap brand">
          <span className="mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          Tive <span className="divider" /> <span>Mock sender</span>
          <a
            href={endpoint.replace("/api/webhook/tive", "/docs")}
            target="_blank"
            rel="noreferrer"
          >
            API docs ↗
          </a>
        </div>
      </header>
      <main className="wrap">
        <section className="intro">
          <div>
            <h1>Webhook console</h1>
            <div className="endpoint">
              <b>POST</b> <code>{endpoint}</code>
            </div>
          </div>
          <label className="key">
            Test API key
            <input
              type="password"
              autoComplete="off"
              spellCheck={false}
              value={key}
              placeholder="Enter key for this session"
              onChange={(e) => {
                reset();
                setKey(e.target.value);
              }}
            />
          </label>
        </section>
        <div className="columns">
          <section className="card">
            <div className="head">
              <h2>Request</h2>
              <button onClick={() => choose("new")}>
                Generate valid payload
              </button>
            </div>
            <div className="controls">
              <label>
                Scenario
                <select value={sample} onChange={(e) => choose(e.target.value)}>
                  {payloads.map((s, i) => (
                    <option value={i} key={s.name}>
                      {i + 1}. {s.name}
                    </option>
                  ))}
                  <option value="new">Generated snapshot</option>
                </select>
              </label>
              <label>
                Account ID
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="From API key"
                  value={account}
                  onChange={(e) => setAccount(e.target.value)}
                />
              </label>
            </div>
            <p className="account-note">
              Leave Account ID blank to use the key’s account. This field only
              affects the next generated payload.
            </p>
            <div className="editor">
              <div className="bar">
                JSON body <span>application/json</span>
              </div>
              <textarea
                aria-label="JSON body"
                spellCheck={false}
                autoCapitalize="none"
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>
            <div className="actions">
              <button
                className="primary"
                disabled={!ready}
                onClick={() => run(body)}
              >
                Send payload ↗
              </button>
              <button
                disabled={!ready || last === undefined}
                onClick={() => run(last)}
              >
                Resend exact payload
              </button>
            </div>
          </section>
          <section className="card result">
            <div className="head">
              <h2>Delivery</h2>
              <span className="method">POST</span>
            </div>
            <div aria-live="polite">
              {ack ? (
                <>
                  <div className="stats">
                    <b className={ack.ok ? "ok" : "bad"}>HTTP {ack.http}</b>{" "}
                    <span>{ack.ms} ms</span>
                    {ack.ok && (
                      <span>
                        {ack.value.duplicate ? "Duplicate" : "New event"} ·{" "}
                        {ack.value.status}
                        {ack.value.account_id !== undefined &&
                          ` · Account ${ack.value.account_id}`}
                      </span>
                    )}
                  </div>
                  {last !== body && (
                    <p>
                      The receipt is for the previous payload. Send the editor
                      contents to test your changes.
                    </p>
                  )}
                  {!ack.ok && (
                    <div className="error">{formatError(ack.fault)}</div>
                  )}
                </>
              ) : (
                <p>
                  {busy && !id
                    ? "Sending…"
                    : "Send a payload to see the HTTP receipt."}
                </p>
              )}
            </div>
            <div className="head sub">
              <h2>Processing</h2>
              <span className="method">GET</span>
            </div>
            <label>
              Event ID
              <div className="lookup">
                <input
                  spellCheck={false}
                  value={id}
                  disabled={busy}
                  placeholder="Paste an event UUID"
                  onChange={(e) => {
                    setAck(undefined);
                    setDetail(undefined);
                    setNotice("");
                    setId(e.target.value);
                  }}
                />
                <button onClick={() => run()} disabled={!ready || !id.trim()}>
                  Refresh
                </button>
              </div>
            </label>
            <div aria-live="polite">
              {notice && <div className="error">{notice}</div>}
              {eventState && (
                <div className="stats">
                  <b className={eventState === "dead_letter" ? "bad" : "ok"}>
                    {eventState.replace("_", " ")}
                  </b>
                  {detail && <span>Attempts · {detail.attempts}</span>}
                  {busy && <span>Polling…</span>}
                </div>
              )}
              {detail?.next_retry_at && (
                <p>
                  Next retry at{" "}
                  {new Date(detail.next_retry_at).toLocaleTimeString()}
                </p>
              )}
              {detail?.last_error_code && (
                <div className="error">
                  {detail.last_error_code} · {detail.last_error}
                </div>
              )}
              {detail?.warnings.map((w) => (
                <div key={w} className="warning">
                  {w}
                </div>
              ))}
            </div>
            {detail?.data ? (
              <div className="outputs">
                {(["sensor", "location"] as const).map((name) => (
                  <div key={name}>
                    <h3>{name}</h3>
                    <pre>{pretty(detail.data?.[name])}</pre>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">
                <strong>Sensor &amp; location</strong>
                <p>Both readings appear here when processing completes.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
