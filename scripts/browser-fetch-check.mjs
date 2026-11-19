import assert from "node:assert/strict";
import { browserFetch } from "../src/lib/browser-fetch.ts";

const originalFetch = globalThis.fetch;
const timeout = AbortSignal.timeout, any = AbortSignal.any;
try {
  // Safari 15 has AbortController, but not these newer static helpers.
  AbortSignal.timeout = undefined;
  AbortSignal.any = undefined;
  let responseSignal;
  globalThis.fetch = async (_input, init) => {
    assert.ok(init.signal instanceof AbortSignal);
    responseSignal = init.signal;
    return new Response("ok");
  };
  assert.equal(await (await browserFetch("https://wordly.test", {}, 20)).text(), "ok");
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(responseSignal.aborted, true, "Deadline stays active after headers, protecting the response body");
  const bodyController = new AbortController();
  await browserFetch("https://wordly.test", { signal: bodyController.signal });
  bodyController.abort();
  assert.equal(responseSignal.aborted, true, "Caller can cancel the body after headers");

  globalThis.fetch = (_input, { signal }) => new Promise((_resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
  });
  await assert.rejects(browserFetch("https://wordly.test", {}, 10), { name: "TimeoutError" });
  const controller = new AbortController();
  const pending = browserFetch("https://wordly.test", { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  await assert.rejects(browserFetch(new Request("https://wordly.test", { signal: controller.signal })), { name: "AbortError" });
  globalThis.fetch = async () => { throw new TypeError("Network unavailable"); };
  await assert.rejects(browserFetch("https://wordly.test"), /Network unavailable/);
  console.log("PASS: browser fetch without AbortSignal helpers; success, timeout, caller cancellation, Request cancellation, network failure.");
} finally {
  globalThis.fetch = originalFetch;
  AbortSignal.timeout = timeout;
  AbortSignal.any = any;
}
