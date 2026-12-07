import { getQuestion, json, loadState, readBody, saveState } from "./_lib.js";

// POST /.netlify/functions/need  { questionId, text }
// Saves one sentence about what the reader needs AI to do first.
// No email is collected. Needs are only visible in the admin view.
export default async (request) => {
  if (request.method !== "POST") return json(405, { error: "POST only" });
  const { questionId, text } = await readBody(request);
  const question = getQuestion(questionId);
  if (!question) return json(400, { error: "Unknown question" });
  const clean = typeof text === "string" ? text.trim() : "";
  if (!clean) return json(400, { error: "Write one sentence first" });
  if (clean.length > 280) return json(400, { error: "Keep it to one sentence" });
  const state = await loadState();
  state.needs.push({
    text: clean,
    questionId,
    at: new Date().toISOString(),
  });
  await saveState(state);
  return json(200, { ok: true });
};

export const config = { path: "/.netlify/functions/need" };
