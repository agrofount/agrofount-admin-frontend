import assert from "node:assert/strict";
import test, { after, beforeEach } from "node:test";
import axios, { AxiosError } from "axios";
import { createServer } from "vite";

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};
globalThis.window = new EventTarget();
window.location = { origin: "http://localhost" };

const server = await createServer({
  configFile: false,
  logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
const { apiClient } = await server.ssrLoadModule("/src/lib/apiClient.js");
const { setAuthTokens } = await server.ssrLoadModule("/src/lib/authStorage.js");
after(() => server.close());

const jwt = (exp) =>
  `x.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.x`;
const expired = jwt(1);
const fresh = jwt(4102444800);

let refreshCalls;
let loggedOut;
let refreshStatus;
window.addEventListener("agrofount:unauthorized", () => (loggedOut = true));

const reply = (config, status, data = {}) => {
  const response = { config, status, data, headers: {} };
  if (status < 400) return Promise.resolve(response);
  return Promise.reject(
    new AxiosError("failed", "ERR", config, {}, response)
  );
};

const adapter = async (config) => {
  if (config.url.endsWith("/auth/refresh")) {
    refreshCalls += 1;
    if (!refreshStatus) throw new AxiosError("timeout", "ECONNABORTED", config);
    return reply(config, refreshStatus, { token: fresh, refreshToken: "s.2" });
  }
  return reply(config, 200, { ok: true });
};
axios.defaults.adapter = adapter;
apiClient.defaults.adapter = adapter;

beforeEach(() => {
  refreshCalls = 0;
  loggedOut = false;
  refreshStatus = 201;
  setAuthTokens({ token: expired, refreshToken: "s.1" });
});

test("an expired token is renewed once for concurrent requests", async () => {
  await Promise.all([apiClient.get("/a"), apiClient.get("/b")]);
  assert.equal(refreshCalls, 1);
  assert.equal(store.get("refreshToken"), "s.2");
});

for (const status of [0, 429, 500]) {
  test(`a refresh failing with ${status || "a timeout"} keeps the session`, async () => {
    refreshStatus = status;
    await assert.rejects(apiClient.get("/a"), { status });
    assert.equal(loggedOut, false);
    assert.equal(store.get("refreshToken"), "s.1");
  });
}

test("a rejected refresh token ends the session", async () => {
  refreshStatus = 401;
  await assert.rejects(apiClient.get("/a"), { status: 401 });
  assert.equal(loggedOut, true);
  assert.equal(store.has("refreshToken"), false);
});

test("tokens renewed by another tab are reused", async (t) => {
  const original = globalThis.navigator.locks;
  Object.defineProperty(globalThis.navigator, "locks", {
    configurable: true,
    value: {
      request: (_name, task) => {
        setAuthTokens({ token: fresh, refreshToken: "s.other" });
        return task();
      },
    },
  });
  t.after(() =>
    Object.defineProperty(globalThis.navigator, "locks", {
      configurable: true,
      value: original,
    })
  );

  await apiClient.get("/a");
  assert.equal(refreshCalls, 0);
  assert.equal(store.get("refreshToken"), "s.other");
});
