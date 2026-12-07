// The Whiteboard admin view.
// Talks to /.netlify/functions/admin with the ADMIN_KEY the reader types
// in. The key is kept in memory only, never saved in the browser.

const API = "/.netlify/functions/admin";
const $ = (id) => document.getElementById(id);
let adminKey = "";

function totalVotes(counts) {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}

function render(data) {
  $("admin-view").hidden = false;
  $("live-question").textContent = data.question.text;

  const total = totalVotes(data.counts);
  const body = $("counts-body");
  body.innerHTML = "";
  for (const opt of data.question.options) {
    const count = data.counts[opt.letter] || 0;
    const pct = total ? Math.round((count / total) * 100) : 0;
    const tr = document.createElement("tr");
    const a = document.createElement("td");
    a.textContent = opt.letter + ") " + opt.text;
    const b = document.createElement("td");
    b.textContent = String(count);
    const c = document.createElement("td");
    c.textContent = pct + "%";
    tr.append(a, b, c);
    body.appendChild(tr);
  }
  $("total").textContent = total + " vote" + (total === 1 ? "" : "s") + " so far.";

  const list = $("needs-list");
  list.innerHTML = "";
  $("needs-empty").hidden = (data.needs || []).length > 0;
  for (const need of data.needs || []) {
    const li = document.createElement("li");
    li.textContent = need.text;
    const when = document.createElement("span");
    when.className = "when";
    when.textContent = new Date(need.at).toLocaleString() + "  (" + need.questionId + ")";
    li.appendChild(when);
    list.appendChild(li);
  }

  const select = $("next-question");
  select.innerHTML = "";
  for (const q of data.questions || []) {
    if (q.id === data.liveQuestionId) continue;
    const opt = document.createElement("option");
    opt.value = q.id;
    opt.textContent = q.text;
    select.appendChild(opt);
  }

  const archive = $("archive");
  archive.innerHTML = "";
  $("archive-empty").hidden = (data.archive || []).length > 0;
  for (const item of data.archive || []) {
    const div = document.createElement("div");
    div.className = "archive-item";
    const h = document.createElement("h3");
    h.textContent = item.text;
    div.appendChild(h);
    const itemTotal = totalVotes(item.counts);
    for (const opt of item.options) {
      const count = item.counts[opt.letter] || 0;
      const pct = itemTotal ? Math.round((count / itemTotal) * 100) : 0;
      const p = document.createElement("p");
      p.textContent = opt.letter + ") " + opt.text + ": " + count + " votes, " + pct + "%";
      div.appendChild(p);
    }
    archive.appendChild(div);
  }
}

async function loadAdmin() {
  adminKey = $("admin-key").value.trim();
  const status = $("admin-status");
  if (!adminKey) {
    status.textContent = "Enter your admin key first.";
    return;
  }
  status.textContent = "Loading...";
  try {
    const res = await fetch(API + "?key=" + encodeURIComponent(adminKey));
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || ("admin " + res.status));
    status.textContent = "";
    render(data);
  } catch (err) {
    status.textContent = "Could not load admin: " + err.message;
  }
}

async function switchQuestion() {
  const status = $("admin-status");
  const questionId = $("next-question").value;
  if (!questionId) {
    status.textContent = "Pick a next question first.";
    return;
  }
  status.textContent = "Switching...";
  try {
    const res = await fetch(API, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: adminKey, action: "set-live", questionId }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || ("admin " + res.status));
    status.textContent = "Live question switched.";
    render(data);
  } catch (err) {
    status.textContent = "Could not switch: " + err.message;
  }
}

$("load-admin").addEventListener("click", loadAdmin);
$("admin-key").addEventListener("keydown", (e) => {
  if (e.key === "Enter") loadAdmin();
});
$("switch-question").addEventListener("click", switchQuestion);
