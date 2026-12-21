/**
 * A minimal structured logger for long-running server processes such as the mail service. Every entry is one line
 * of JSON, so a log pipeline keeps it as one record and can filter on its fields, unlike console.log of an object,
 * which Node prints over many lines.
 *
 * Fields must never carry secrets or personal data. Log identifiers (an event ID, a user ID) and pass caught errors
 * through errorSummary.
 *
 * The level comes from LOG_LEVEL (debug, info, warn or error; info by default). Warnings and errors go to stderr,
 * everything else to stdout.
 *
 * @example
 * logger.info("mail sent", { eventID: "event-123", eventType: "CustomerSignUp" });
 * // {"time":"2026-12-21T10:00:00.000Z","level":"info","msg":"mail sent","eventID":"event-123","eventType":"CustomerSignUp"}
 */
const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };

function threshold() {
  const configured = String(process.env.LOG_LEVEL || "").toLowerCase();
  return LEVELS[configured] ?? LEVELS.info;
}

function write(level, msg, fields) {
  if (LEVELS[level] < threshold()) return;
  const entry = { time: new Date().toISOString(), level, msg, ...fields };
  let line;
  try {
    line = JSON.stringify(entry);
  } catch {
    line = JSON.stringify({ time: entry.time, level, msg, logError: "fields could not be serialized" });
  }
  const stream = LEVELS[level] >= LEVELS.warn ? process.stderr : process.stdout;
  stream.write(line + "\n");
}

const logger = {
  debug: (msg, fields) => write("debug", msg, fields),
  info: (msg, fields) => write("info", msg, fields),
  warn: (msg, fields) => write("warn", msg, fields),
  error: (msg, fields) => write("error", msg, fields),
};

module.exports = { logger };
