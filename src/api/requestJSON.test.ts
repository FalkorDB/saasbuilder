import assert from "node:assert/strict";
import { after, afterEach, beforeEach, test } from "node:test";

import { logoutBroadcastChannel } from "src/broadcastChannel";

import { getInstanceUsers, uploadFile } from "./falkordb";
import { ApiRequestError, getApiErrorMessage, requestJSONWithAuth } from "./requestJSON";

type Reply = { status: number; body?: string };

const originalFetch = global.fetch;
let replies: Record<string, Reply[]> = {};
let requests: string[] = [];
let redirects: string[] = [];

const reply = (status: number, body = "{}"): Reply => ({ status, body });
const isStatus = (status: number) => (error: unknown) => error instanceof ApiRequestError && error.status === status;

// An open channel keeps the test process running
after(() => logoutBroadcastChannel?.close());

beforeEach(() => {
  replies = {};
  requests = [];
  redirects = [];
  global.fetch = (async (path: string, init?: { method?: string }) => {
    requests.push(`${init?.method ?? "GET"} ${path}`);
    const next = replies[path]?.shift();
    assert.ok(next, `unexpected request to ${path}`);
    return new Response(next.body, { status: next.status });
  }) as typeof fetch;
  Object.assign(global, { window: { location: { replace: (url: string) => redirects.push(url) } } });
});

afterEach(() => {
  global.fetch = originalFetch;
  Reflect.deleteProperty(global, "window");
  Reflect.deleteProperty(global, "XMLHttpRequest");
});

test("refreshes an expired session and retries once", async () => {
  const path = "/api/falkordb-ldap/instances/i/users?subscriptionId=s";
  replies = { [path]: [reply(401), reply(200, '{"users":[]}')], "/api/refresh-token": [reply(200)] };

  assert.deepEqual(await getInstanceUsers("i", "s"), { users: [] });
  assert.deepEqual(requests, [`GET ${path}`, "POST /api/refresh-token", `GET ${path}`]);
  assert.deepEqual(redirects, []);
});

test("signs out when the session can't be refreshed", async () => {
  replies = { "/api/x": [reply(401)], "/api/refresh-token": [reply(401)], "/api/logout": [reply(200)] };

  await assert.rejects(requestJSONWithAuth("/api/x"), isStatus(401));
  assert.deepEqual(redirects, ["/signin"]);
});

test("signs out once when parallel requests can't refresh the session", async () => {
  replies = {
    "/api/x": [reply(401)],
    "/api/y": [reply(401)],
    "/api/refresh-token": [reply(401)],
    "/api/logout": [reply(200)],
  };

  const results = await Promise.allSettled([requestJSONWithAuth("/api/x"), requestJSONWithAuth("/api/y")]);

  assert.ok(results.every((result) => result.status === "rejected" && isStatus(401)(result.reason)));
  assert.equal(requests.filter((request) => request === "POST /api/logout").length, 1);
  assert.deepEqual(redirects, ["/signin"]);
});

test("stays signed in when only the retry fails", async () => {
  replies = { "/api/x": [reply(401), reply(401)], "/api/refresh-token": [reply(200)] };

  await assert.rejects(requestJSONWithAuth("/api/x"), isStatus(401));
  assert.deepEqual(redirects, []);
});

test("doesn't refresh on other errors", async () => {
  replies = { "/api/x": [reply(403, '{"message":"Forbidden"}')] };

  await assert.rejects(
    requestJSONWithAuth("/api/x"),
    (error) => isStatus(403)(error) && getApiErrorMessage(error) === "Forbidden"
  );
  assert.deepEqual(requests, ["GET /api/x"]);
});

const stubUpload = (status: number, responseText: string) => {
  class UploadStub {
    upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
    status = status;
    responseText = responseText;
    onload?: () => void;
    open() {}
    setRequestHeader() {}
    send() {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
      this.onload?.();
    }
  }
  Object.assign(global, { XMLHttpRequest: UploadStub });
};

test("reports upload progress", async () => {
  stubUpload(200, "");
  const progress: number[] = [];

  await uploadFile("https://storage.example.com", new ArrayBuffer(4), (fraction) => progress.push(fraction));
  assert.deepEqual(progress, [0.25]);
});

test("keeps the message of a rejected upload", async () => {
  stubUpload(403, '{"message":"Upload permission denied"}');

  await assert.rejects(
    uploadFile("https://storage.example.com", new ArrayBuffer(4)),
    (error) => isStatus(403)(error) && getApiErrorMessage(error) === "Upload permission denied"
  );
});
