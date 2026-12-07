import { json, loadState, publicState } from "./_lib.js";

// GET /.netlify/functions/state
// Returns the live question, its shared counts, the next-question
// teaser, and the archive. No admin key needed, needs are not included.
export default async () => {
  const state = await loadState();
  return json(200, publicState(state));
};

export const config = { path: "/.netlify/functions/state" };
