import { getQuestion, json, loadState, publicState, readBody, saveState, zeroCounts, QUESTIONS, NEXT_TEASER } from "./_lib.js";

// Admin endpoint. Protected by the ADMIN_KEY environment variable.
// Set ADMIN_KEY in Netlify under Site settings, Environment variables.
// Never put a real key in the repo.
//
// GET  /.netlify/functions/admin?key=...        full state: counts, needs, archive
// POST /.netlify/functions/admin                { key, action: "set-live", questionId }
export default async (request) => {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) {
    return json(503, { error: "ADMIN_KEY is not set on this site yet" });
  }

  const url = new URL(request.url);
  let key = url.searchParams.get("key") || "";
  let body = {};
  if (request.method === "POST") {
    body = await readBody(request);
    key = body.key || key;
  }
  if (key !== adminKey) return json(401, { error: "Wrong admin key" });

  const state = await loadState();

  if (request.method === "GET") {
    return json(200, {
      ...publicState(state),
      needs: state.needs || [],
      liveQuestionId: state.liveQuestionId,
      questions: QUESTIONS.map((q) => ({ id: q.id, text: q.text })),
      nextTeaser: NEXT_TEASER,
    });
  }

  if (request.method === "POST" && body.action === "set-live") {
    const next = getQuestion(body.questionId);
    if (!next) return json(400, { error: "Unknown question" });
    if (next.id === state.liveQuestionId) {
      return json(400, { error: "That question is already live" });
    }
    // Archive the outgoing question with its final tally.
    const current = getQuestion(state.liveQuestionId);
    if (current) {
      state.archive.push({
        id: current.id,
        text: current.text,
        options: current.options,
        counts: state.counts[current.id] || zeroCounts(current),
        closedAt: new Date().toISOString(),
      });
    }
    state.liveQuestionId = next.id;
    if (!state.counts[next.id]) state.counts[next.id] = zeroCounts(next);
    await saveState(state);
    return json(200, {
      ...publicState(state),
      needs: state.needs || [],
      liveQuestionId: state.liveQuestionId,
      questions: QUESTIONS.map((q) => ({ id: q.id, text: q.text })),
      nextTeaser: NEXT_TEASER,
    });
  }

  return json(405, { error: "GET or POST with action set-live only" });
};

export const config = { path: "/.netlify/functions/admin" };
