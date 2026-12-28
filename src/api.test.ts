import { afterEach, describe, it, expect, vi } from "vitest";
import { poll, post, terminal } from "./api";
import { generate } from "./generate";
import { payloads } from "../sample-tive-payloads.json";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
const reply = (http: number, value: unknown) =>
  new Response(JSON.stringify(value), { status: http });

describe("requests", () => {
  it("sends exactly the inner editable text including malformed JSON", async () => {
    const body = '{"DeviceId": {"bad": 3,}';
    const mock = vi.fn(async () =>
      reply(400, { code: "INVALID_JSON", message: "Bad JSON" }),
    );
    vi.stubGlobal("fetch", mock);
    const answer = await post(body, "test key", new AbortController().signal);
    expect(mock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/webhook\/tive$/),
      expect.objectContaining({
        method: "POST",
        body,
        redirect: "error",
        headers: {
          "X-API-Key": "test key",
          "Content-Type": "application/json",
        },
      }),
    );
    expect(answer).toMatchObject({
      ok: false,
      http: 400,
      fault: { code: "INVALID_JSON" },
    });
  });
  it("preserves the validation hint and request ID for the delivery panel", async () => {
    const fault = {
      code: "INVALID_INPUT",
      path: "Location.Latitude",
      message: "Location.Latitude must be between -90 and 90, inclusive.",
      request_id: "66da3961-17ef-4356-8fa9-aabe27cc428e",
    };
    vi.stubGlobal("fetch", vi.fn(async () => reply(422, fault)));
    const answer = await post(
      JSON.stringify(payloads[1].payload),
      "test key",
      new AbortController().signal,
    );
    expect(answer).toMatchObject({ ok: false, http: 422, fault });
  });
  it("sends every fixture without its wrapper", async () => {
    const mock = vi.fn(async () => reply(202, { status: "pending" }));
    vi.stubGlobal("fetch", mock);
    expect(payloads).toHaveLength(13);
    for (const sample of payloads)
      await post(
        JSON.stringify(sample.payload),
        "key",
        new AbortController().signal,
      );
    expect(mock).toHaveBeenCalledTimes(13);
  });
  it("generates coherent, distinct readings", () => {
    expect(generate()).not.toHaveProperty("AccountId");
    const p = generate(123);
    expect(p.AccountId).toBe(123);
    expect(p.DeviceId).toMatch(/^\d{15}$/);
    expect(Date.parse(p.EntryTimeUtc)).toBe(p.EntryTimeEpoch);
    expect(p.Temperature.Fahrenheit).toBeCloseTo(
      32 + 1.8 * p.Temperature.Celsius,
      3,
    );
    expect(generate(456).DeviceId).not.toBe(p.DeviceId);
  });
});

describe("status", () => {
  it.each(["completed", "dead_letter"])("stops at %s", async (state) => {
    vi.useFakeTimers();
    const mock = vi
      .fn()
      .mockResolvedValueOnce(reply(503, {}))
      .mockResolvedValueOnce(reply(200, { status: "retry" }))
      .mockResolvedValueOnce(reply(200, { status: state }));
    vi.stubGlobal("fetch", mock);
    const update = vi.fn();
    const pending = poll("id", "key", new AbortController().signal, update);
    await vi.runAllTimersAsync();
    expect(await pending).toMatchObject({ ok: true, value: { status: state } });
    expect(update).toHaveBeenCalledTimes(2);
    expect(mock).toHaveBeenCalledTimes(3);
    expect(terminal("retry")).toBe(false);
  });
  it("allows a later refresh after a timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply(200, { status: "pending" })),
    );
    const result = poll("id", "key", new AbortController().signal, vi.fn());
    await vi.runAllTimersAsync();
    expect(await result).toBeNull();
  });
  it("stops on an account error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply(404, { code: "NOT_FOUND" })),
    );
    expect(
      await poll("id", "key", new AbortController().signal, vi.fn()),
    ).toMatchObject({ http: 404, ok: false });
  });
  it("honors cancellation before fetching", async () => {
    const mock = vi.fn();
    vi.stubGlobal("fetch", mock);
    await expect(
      poll("id", "key", AbortSignal.abort(), vi.fn()),
    ).rejects.toThrow();
    expect(mock).not.toHaveBeenCalled();
  });
});
