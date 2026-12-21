import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const require = createRequire(import.meta.url);
const { logger } = require("../src/server/utils/logger.js");
const { eventSummary } = require("../src/server/mail-service/eventSummary.js");

function capture(fn) {
  const lines = { stdout: [], stderr: [] };
  const originals = { stdout: process.stdout.write, stderr: process.stderr.write };
  process.stdout.write = (chunk) => lines.stdout.push(String(chunk)) && true;
  process.stderr.write = (chunk) => lines.stderr.push(String(chunk)) && true;
  try {
    fn();
  } finally {
    process.stdout.write = originals.stdout;
    process.stderr.write = originals.stderr;
  }
  return lines;
}

function withLogLevel(level, fn) {
  const previous = process.env.LOG_LEVEL;
  if (level === undefined) delete process.env.LOG_LEVEL;
  else process.env.LOG_LEVEL = level;
  try {
    return fn();
  } finally {
    if (previous === undefined) delete process.env.LOG_LEVEL;
    else process.env.LOG_LEVEL = previous;
  }
}

test("writes each entry as one line of JSON with time, level and message", () => {
  const { stdout } = withLogLevel(undefined, () =>
    capture(() => logger.info("mail sent", { eventID: "event-1", nested: { a: [1, 2] } }))
  );
  assert.equal(stdout.length, 1);
  assert.ok(stdout[0].endsWith("\n"));
  assert.equal(stdout[0].trimEnd().split("\n").length, 1);
  const entry = JSON.parse(stdout[0]);
  assert.equal(entry.level, "info");
  assert.equal(entry.msg, "mail sent");
  assert.equal(entry.eventID, "event-1");
  assert.deepEqual(entry.nested, { a: [1, 2] });
  assert.ok(!Number.isNaN(Date.parse(entry.time)));
});

test("keeps a multi-line error stack on one line", () => {
  const { stderr } = capture(() => logger.error("failed", { error: { stack: "at a\nat b" } }));
  assert.equal(stderr.length, 1);
  assert.equal(stderr[0].trimEnd().split("\n").length, 1);
  assert.equal(JSON.parse(stderr[0]).error.stack, "at a\nat b");
});

test("sends warnings and errors to stderr, the rest to stdout", () => {
  const lines = withLogLevel("debug", () =>
    capture(() => {
      logger.debug("d");
      logger.info("i");
      logger.warn("w");
      logger.error("e");
    })
  );
  assert.deepEqual(
    lines.stdout.map((line) => JSON.parse(line).level),
    ["debug", "info"]
  );
  assert.deepEqual(
    lines.stderr.map((line) => JSON.parse(line).level),
    ["warn", "error"]
  );
});

test("drops debug entries unless LOG_LEVEL asks for them", () => {
  assert.equal(withLogLevel(undefined, () => capture(() => logger.debug("d"))).stdout.length, 0);
  assert.equal(withLogLevel("DEBUG", () => capture(() => logger.debug("d"))).stdout.length, 1);
  assert.equal(withLogLevel("error", () => capture(() => logger.warn("w"))).stderr.length, 0);
  assert.equal(withLogLevel("nonsense", () => capture(() => logger.info("i"))).stdout.length, 1);
});

test("still writes a line when the fields cannot be serialized", () => {
  const circular = {};
  circular.self = circular;
  const { stdout } = capture(() => logger.info("cycle", { circular }));
  const entry = JSON.parse(stdout[0]);
  assert.equal(entry.msg, "cycle");
  assert.equal(entry.circular, undefined);
});

test("eventSummary keeps identifiers and drops names, email addresses and tokens", () => {
  const event = {
    eventID: "event-1",
    eventType: "ResetPassword",
    orgID: "org-1",
    orgName: "Provider",
    userID: "user-1",
    userName: "Jane Doe",
    userEmail: "jane@example.com",
    eventPayload: { token: "single-use-secret", user_email: "jane@example.com" },
  };
  const summary = eventSummary(event);
  assert.deepEqual(summary, { eventID: "event-1", eventType: "ResetPassword", orgID: "org-1", userID: "user-1" });
  const serialized = JSON.stringify(summary);
  for (const secret of ["single-use-secret", "jane@example.com", "Jane Doe"]) {
    assert.ok(!serialized.includes(secret), `summary leaks ${secret}`);
  }
});

test("eventSummary tolerates a missing event", () => {
  assert.deepEqual(eventSummary(undefined), {
    eventID: undefined,
    eventType: undefined,
    orgID: undefined,
    userID: undefined,
  });
});
