// Local test server for The Whiteboard.
// Serves the static files AND implements the same API endpoints as the
// Netlify Functions (/.netlify/functions/state, /vote, /need, /admin),
// using a local JSON file instead of Netlify Blobs. Test only, do not
// deploy this file. The real site uses netlify/functions/ on Netlify.
//
// Usage:  node test-server.js [port]
// Default port 8137. Admin key for testing: set TEST_ADMIN_KEY, or it
// defaults to "test-key". That default is test-only and is not a real
// secret. The deployed site uses the ADMIN_KEY env var in Netlify.

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || 8137);
const STATE_FILE = path.join(ROOT, ".test-state.json");
const ADMIN_KEY = process.env.TEST_ADMIN_KEY || "test-key";

const QUESTIONS = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8")
).questions;
const NEXT_TEASER = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data", "questions.json"), "utf8")
).nextTeaser;

function getQuestion(id) {
  return QUESTIONS.find((q) => q.id === id) || null;
}
function zeroCounts(q) {
  const c = {};
  for (const o of q.options) c[o.letter] = 0;
  return c;
}
function defaultState() {
  const live = QUESTIONS[0];
  return {
    liveQuestionId: live.id,
    counts: { [live.id]: zeroCounts(live) },
    needs: [],
    archive: [],
  };
}
function loadState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
  } catch {
    return defaultState();
  }
}
function saveState(s) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(s, null, 2));
}
function publicState(s) {
  const q = getQuestion(s.liveQuestionId) || QUESTIONS[0];
  return {
    question: { id: q.id, text: q.text, options: q.options },
    counts: s.counts[q.id] || zeroCounts(q),
    nextTeaser: NEXT_TEASER,
    archive: s.archive || [],
  };
}

const MIME = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
};

function send(res, status, body, type = "application/json") {
  res.writeHead(status, { "Content-Type": type });
  res.end(body);
}
function sendJson(res, status, obj) {
  send(res, status, JSON.stringify(obj));
}

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    return JSON.parse(Buffer.concat(chunks).toString() || "{}");
  } catch {
    return {};
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const p = url.pathname;

  // --- API endpoints, same paths and shapes as the Netlify Functions ---
  if (p === "/.netlify/functions/state" && req.method === "GET") {
    return sendJson(res, 200, publicState(loadState()));
  }
  if (p === "/.netlify/functions/vote" && req.method === "POST") {
    const { questionId, option } = await readBody(req);
    const q = getQuestion(questionId);
    if (!q) return sendJson(res, 400, { error: "Unknown question" });
    if (!q.options.some((o) => o.letter === option)) {
      return sendJson(res, 400, { error: "Unknown option" });
    }
    const s = loadState();
    if (s.liveQuestionId !== questionId) {
      return sendJson(res, 400, { error: "That question is not live" });
    }
    if (!s.counts[questionId]) s.counts[questionId] = zeroCounts(q);
    s.counts[questionId][option] += 1;
    saveState(s);
    return sendJson(res, 200, publicState(s));
  }
  if (p === "/.netlify/functions/need" && req.method === "POST") {
    const { questionId, text } = await readBody(req);
    const q = getQuestion(questionId);
    if (!q) return sendJson(res, 400, { error: "Unknown question" });
    const clean = typeof text === "string" ? text.trim() : "";
    if (!clean) return sendJson(res, 400, { error: "Write one sentence first" });
    if (clean.length > 280) {
      return sendJson(res, 400, { error: "Keep it to one sentence" });
    }
    const s = loadState();
    s.needs.push({ text: clean, questionId, at: new Date().toISOString() });
    saveState(s);
    return sendJson(res, 200, { ok: true });
  }
  if (p === "/.netlify/functions/admin") {
    let key = url.searchParams.get("key") || "";
    let body = {};
    if (req.method === "POST") {
      body = await readBody(req);
      key = body.key || key;
    }
    if (key !== ADMIN_KEY) return sendJson(res, 401, { error: "Wrong admin key" });
    const s = loadState();
    if (req.method === "GET") {
      return sendJson(res, 200, {
        ...publicState(s),
        needs: s.needs || [],
        liveQuestionId: s.liveQuestionId,
        questions: QUESTIONS.map((q) => ({ id: q.id, text: q.text })),
        nextTeaser: NEXT_TEASER,
      });
    }
    if (req.method === "POST" && body.action === "set-live") {
      const next = getQuestion(body.questionId);
      if (!next) return sendJson(res, 400, { error: "Unknown question" });
      if (next.id === s.liveQuestionId) {
        return sendJson(res, 400, { error: "That question is already live" });
      }
      const current = getQuestion(s.liveQuestionId);
      if (current) {
        s.archive.push({
          id: current.id,
          text: current.text,
          options: current.options,
          counts: s.counts[current.id] || zeroCounts(current),
          closedAt: new Date().toISOString(),
        });
      }
      s.liveQuestionId = next.id;
      if (!s.counts[next.id]) s.counts[next.id] = zeroCounts(next);
      saveState(s);
      return sendJson(res, 200, {
        ...publicState(s),
        needs: s.needs || [],
        liveQuestionId: s.liveQuestionId,
        questions: QUESTIONS.map((q) => ({ id: q.id, text: q.text })),
        nextTeaser: NEXT_TEASER,
      });
    }
    return sendJson(res, 405, { error: "GET or POST with action set-live only" });
  }

  // --- Static files ---
  let file = p === "/" ? "/index.html" : p;
  const filePath = path.join(ROOT, decodeURIComponent(file));
  if (!filePath.startsWith(ROOT)) return send(res, 403, "Forbidden", "text/plain");
  try {
    const data = fs.readFileSync(filePath);
    const ext = path.extname(filePath);
    return send(res, 200, data, MIME[ext] || "application/octet-stream");
  } catch {
    return send(res, 404, "Not found", "text/plain");
  }
});

server.listen(PORT, () => {
  console.log(`Whiteboard test server at http://localhost:${PORT}/`);
  console.log(`Admin key for testing: ${ADMIN_KEY} (test only)`);
  console.log(`State file: ${STATE_FILE}`);
});
