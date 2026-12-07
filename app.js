// The Whiteboard front end.
// Live mode: shared tally from the Netlify Functions in netlify/functions/.
// Demo mode: if the API is unreachable (for example the page is opened as
// a static file), the tally is stored only in this browser and is clearly
// labeled a demo tally. Demo results are never presented as shared results.

const API = "/.netlify/functions";
const VOTE_KEY_PREFIX = "wb-voted-";
const DEMO_KEY_PREFIX = "wb-demo-counts-";
const NEED_KEY_PREFIX = "wb-need-sent-";

const $ = (id) => document.getElementById(id);

let live = null; // public state from the API, or null in demo mode
let demoCounts = null;
let myPick = null;

function votedKey(qid) { return VOTE_KEY_PREFIX + qid; }
function demoKey(qid) { return DEMO_KEY_PREFIX + qid; }
function needKey(qid) { return NEED_KEY_PREFIX + qid; }

function loadDemoCounts(question) {
  try {
    const saved = JSON.parse(localStorage.getItem(demoKey(question.id)) || "null");
    if (saved) return saved;
  } catch { /* start fresh */ }
  const counts = {};
  for (const opt of question.options) counts[opt.letter] = 0;
  return counts;
}

function saveDemoCounts(question, counts) {
  localStorage.setItem(demoKey(question.id), JSON.stringify(counts));
}

async function fetchState() {
  const res = await fetch(API + "/state");
  if (!res.ok) throw new Error("state " + res.status);
  return res.json();
}

async function postVote(questionId, letter) {
  const res = await fetch(API + "/vote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questionId, option: letter }),
  });
  if (!res.ok) throw new Error("vote " + res.status);
  return res.json();
}

async function postNeed(questionId, text) {
  const res = await fetch(API + "/need", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ questionId, text }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || ("need " + res.status));
  }
  return res.json();
}

function countsFor(question) {
  return live ? live.counts : demoCounts;
}

function totalVotes(counts) {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}

function renderQuestion(question) {
  $("question").textContent = question.text;
  const list = $("options");
  list.innerHTML = "";
  for (const opt of question.options) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";
    const letter = document.createElement("span");
    letter.className = "letter";
    letter.textContent = opt.letter;
    const text = document.createElement("span");
    text.textContent = opt.text;
    btn.append(letter, text);
    btn.addEventListener("click", () => vote(question, opt.letter));
    li.appendChild(btn);
    list.appendChild(li);
  }
}

function renderResults(question, counts) {
  const total = totalVotes(counts);
  const list = $("results");
  list.innerHTML = "";
  let topLetter = null;
  let topCount = -1;
  for (const opt of question.options) {
    if (counts[opt.letter] > topCount) {
      topCount = counts[opt.letter];
      topLetter = opt.letter;
    }
  }
  for (const opt of question.options) {
    const count = counts[opt.letter] || 0;
    const pct = total ? Math.round((count / total) * 100) : 0;
    const li = document.createElement("li");
    const label = document.createElement("div");
    label.className = "result-label";
    const name = document.createElement("span");
    name.textContent = opt.letter + ") " + opt.text;
    if (opt.letter === myPick) {
      name.className = "picked";
      name.textContent += "  (your pick)";
    }
    const num = document.createElement("span");
    num.textContent = count + " vote" + (count === 1 ? "" : "s") + "  " + pct + "%";
    label.append(name, num);
    const bar = document.createElement("div");
    bar.className = "bar";
    const fill = document.createElement("div");
    fill.className = "bar-fill" + (opt.letter === myPick ? " picked" : "");
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    li.append(label, bar);
    list.appendChild(li);
  }
  if (myPick && total) {
    const mine = counts[myPick] || 0;
    const pct = Math.round((mine / total) * 100);
    const line = "You picked " + myPick + ". " + pct + "% picked " + myPick + " with you.";
    const extra = myPick === topLetter
      ? " You are with the majority."
      : " Most readers picked " + topLetter + " so far.";
    $("verdict").textContent = line + extra;
  } else {
    $("verdict").textContent = "";
  }
  $("total").textContent = total + " vote" + (total === 1 ? "" : "s") + " so far.";
  $("vote-section").hidden = true;
  $("results-section").hidden = false;
  $("need-section").hidden = false;
  if (localStorage.getItem(needKey(question.id))) {
    $("need-form").hidden = true;
    $("need-status").textContent = "Got it, thanks. Your sentence is saved.";
  }
}

function renderArchive(archive) {
  const section = $("archive-section");
  const box = $("archive");
  box.innerHTML = "";
  if (!archive || archive.length === 0) {
    section.hidden = true;
    return;
  }
  section.hidden = false;
  for (const item of archive) {
    const div = document.createElement("div");
    div.className = "archive-item";
    const h = document.createElement("h3");
    h.textContent = item.text;
    div.appendChild(h);
    const total = totalVotes(item.counts);
    for (const opt of item.options) {
      const count = item.counts[opt.letter] || 0;
      const pct = total ? Math.round((count / total) * 100) : 0;
      const p = document.createElement("p");
      p.textContent = opt.letter + ") " + opt.text + ": " + count + " votes, " + pct + "%";
      div.appendChild(p);
    }
    box.appendChild(div);
  }
}

async function vote(question, letter) {
  myPick = letter;
  localStorage.setItem(votedKey(question.id), letter);
  if (live) {
    try {
      live = await postVote(question.id, letter);
    } catch {
      // The vote did not reach the server. Keep the local pick so the
      // reader is not asked twice, but show the last known tally.
      live.counts[letter] = (live.counts[letter] || 0) + 1;
    }
    renderResults(question, live.counts);
  } else {
    demoCounts[letter] = (demoCounts[letter] || 0) + 1;
    saveDemoCounts(question, demoCounts);
    renderResults(question, demoCounts);
  }
}

async function init() {
  // Demo fallback question, used only when the API cannot be reached.
  // Same locked wording as the live question.
  const demoQuestion = {
    id: "how-do-you-ai",
    text: "Question of the Week: How do you AI?",
    options: [
      { letter: "A", text: "Every day, it is part of my routine" },
      { letter: "B", text: "Sometimes, when I remember" },
      { letter: "C", text: "Never tried it yet" },
      { letter: "D", text: "Tried it, did not like it" },
      { letter: "E", text: "What's AI?" },
    ],
  };
  let question = demoQuestion;
  let teaser = "What do you want AI to do for you first?";
  let archive = [];
  try {
    live = await fetchState();
    question = live.question;
    teaser = live.nextTeaser;
    archive = live.archive;
  } catch {
    live = null;
    $("demo-note").hidden = false;
    $("demo-note").textContent = "Demo tally. Shared tally needs the live site.";
    demoCounts = loadDemoCounts(demoQuestion);
  }

  $("teaser").hidden = false;
  $("teaser").textContent = "Next week's question: " + teaser + " It lands in the next issue.";
  renderArchive(archive);

  const savedPick = localStorage.getItem(votedKey(question.id));
  if (savedPick) {
    myPick = savedPick;
    renderResults(question, countsFor(question));
  } else {
    renderQuestion(question);
  }

  $("need-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const text = $("need-text").value.trim();
    const status = $("need-status");
    if (!text) {
      status.textContent = "Write one sentence first.";
      return;
    }
    status.textContent = "Sending...";
    try {
      if (live) {
        await postNeed(question.id, text);
      } else {
        // Demo mode: keep it in this browser only, and say so.
        const key = "wb-demo-needs";
        const saved = JSON.parse(localStorage.getItem(key) || "[]");
        saved.push({ text, questionId: question.id, at: new Date().toISOString() });
        localStorage.setItem(key, JSON.stringify(saved));
      }
      localStorage.setItem(needKey(question.id), "1");
      $("need-form").hidden = true;
      status.textContent = live
        ? "Got it, thanks. Your sentence is saved."
        : "Saved in this browser only, demo mode. It will reach Jay once the live site is up.";
    } catch (err) {
      status.textContent = "That did not send: " + err.message + " Please try again.";
    }
  });
}

init();
