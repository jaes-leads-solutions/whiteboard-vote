import { getQuestion, json, loadState, publicState, readBody, saveState, zeroCounts } from "./_lib.js";

// POST /.netlify/functions/vote  { questionId, option }
// Adds one vote to the shared tally and returns the updated public state.
// One vote per browser is enforced in the front end with localStorage.
// The server cannot prove a browser is new, so a determined reader could
// vote twice. That is accepted for v1: this is a friendly newsletter
// tally, not an election.
export default async (request) => {
  if (request.method !== "POST") return json(405, { error: "POST only" });
  const { questionId, option } = await readBody(request);
  const question = getQuestion(questionId);
  if (!question) return json(400, { error: "Unknown question" });
  if (!question.options.some((o) => o.letter === option)) {
    return json(400, { error: "Unknown option" });
  }
  const state = await loadState();
  if (state.liveQuestionId !== questionId) {
    return json(400, { error: "That question is not live" });
  }
  if (!state.counts[questionId]) state.counts[questionId] = zeroCounts(question);
  state.counts[questionId][option] += 1;
  await saveState(state);
  return json(200, publicState(state));
};

export const config = { path: "/.netlify/functions/vote" };
