// Shared helpers for the Whiteboard Netlify Functions.
// Source of truth for the questions is data/questions.json in the repo.
// The defaults below mirror it, because a deployed function cannot
// reliably read a file outside its own bundle. If you edit
// data/questions.json, copy the change here too.

// Locked first question. Wording is Jason's own, do not reword.
export const QUESTIONS = [
  {
    id: "how-do-you-ai",
    text: "Question of the Week: How do you AI?",
    options: [
      { letter: "A", text: "Every day, it is part of my routine" },
      { letter: "B", text: "Sometimes, when I remember" },
      { letter: "C", text: "Never tried it yet" },
      { letter: "D", text: "Tried it, did not like it" },
      { letter: "E", text: "What's AI?" },
    ],
  },
  {
    id: "what-do-you-want-ai-to-do-first",
    text: "Question of the Week: What do you want AI to do for you first?",
    options: [
      { letter: "A", text: "Write emails and messages" },
      { letter: "B", text: "Help with my business, quotes, posts, flyers" },
      { letter: "C", text: "Help me write my story or family history" },
      { letter: "D", text: "Just explain things in plain English" },
    ],
  },
  {
    id: "biggest-ai-frustration",
    text: "Question of the Week: What is your biggest AI frustration?",
    options: [
      { letter: "A", text: "I do not know where to start" },
      { letter: "B", text: "The answers sound wrong or robotic" },
      { letter: "C", text: "I do not trust it with my info" },
      { letter: "D", text: "It takes too long to get a good answer" },
    ],
  },
];

export const NEXT_TEASER = "What do you want AI to do for you first?";

export function zeroCounts(question) {
  const counts = {};
  for (const opt of question.options) counts[opt.letter] = 0;
  return counts;
}

export function defaultState() {
  const live = QUESTIONS[0];
  return {
    liveQuestionId: live.id,
    counts: { [live.id]: zeroCounts(live) },
    needs: [],
    archive: [],
  };
}

export async function loadState() {
  const { getStore } = await import("@netlify/blobs");
  const store = getStore("whiteboard-vote");
  const saved = await store.get("state.json", { type: "json" });
  return saved || defaultState();
}

export async function saveState(state) {
  const { getStore } = await import("@netlify/blobs");
  const store = getStore("whiteboard-vote");
  await store.setJSON("state.json", state);
}

export function getQuestion(id) {
  return QUESTIONS.find((q) => q.id === id) || null;
}

// What every reader may see: the live question, its counts, the teaser,
// and the archive. Needs are never in the public state.
export function publicState(state) {
  const question = getQuestion(state.liveQuestionId) || QUESTIONS[0];
  return {
    question: {
      id: question.id,
      text: question.text,
      options: question.options,
    },
    counts: state.counts[question.id] || zeroCounts(question),
    nextTeaser: NEXT_TEASER,
    archive: state.archive || [],
  };
}

export function json(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}
