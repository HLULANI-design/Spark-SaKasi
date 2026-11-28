let routes = {};

const PROFILE_KEY = "skillquest-profile-id";
const MAX_HEARTS = 5;
let state = null;
let profile = null;
let activeModule = null;
let selectedAnswer = null;
let timerSeconds = 15 * 60;
let timerEnd = null;
let toastTimeout;
let busy = false;
let boardSnapshot = "";
let boardLoading = false;
let refreshing = false;
let profileVersion = 0;

const $ = selector => document.querySelector(selector);
const modal = $("#modal");
const modalContent = $("#modal-content");
const profileModal = $("#profile-modal");
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
}
async function api(url, data) {
  const options = data === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) };
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Request failed.");
  return result;
}
function setProfile(next) {
  profileVersion += 1;
  profile = next;
  state = next.state;
  try { localStorage.setItem(PROFILE_KEY, next.id); }
  catch (error) { console.error(error); toast("Profile selected, but the browser could not remember your selection."); }
  $("#switch-profile").textContent = `${next.name} · Switch`;
  $("#welcome-heading").textContent = `Welcome back, ${next.name}.`;
  renderRoute();
}
async function mutate(action, data) {
  if (busy) throw new Error("Please wait for the current action to finish.");
  busy = true;
  try {
    const result = await api(`/api/profiles/${profile.id}/${action}`, data);
    setProfile(result.profile);
    return result;
  } finally { busy = false; }
}
async function refreshProfile() {
  if (!profile || busy || refreshing) return;
  refreshing = true;
  const id = profile.id;
  const version = profileVersion;
  try {
    const next = await api(`/api/profiles/${id}`);
    if (profile && profile.id === id && !busy && version === profileVersion) setProfile(next);
  } catch (error) { console.error("Could not refresh profile:", error); toast("Could not refresh progress. Check the local server."); }
  finally { refreshing = false; }
}
function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => element.classList.remove("show"), 3000);
}
function clock(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
function renderHud() {
  const countdown = state.hearts < MAX_HEARTS && state.regenAt ? `+1 in ${clock(Math.max(0, Math.ceil((state.regenAt - Date.now()) / 1000)))}` : "FULL ENERGY";
  $("#hud").innerHTML = `<div class="hud-item" title="Focus Hearts"><span class="hud-icon">♥</span><div><strong>${state.hearts}/${MAX_HEARTS}</strong><small>${countdown}</small></div></div>
    <div class="hud-item" title="Player level and XP"><span class="hud-icon">✦</span><div><strong>LVL ${Math.floor(state.xp / 200) + 1}</strong><small>${state.xp} TOTAL XP</small></div></div>
    <div class="hud-item" title="Skill Coins"><span class="hud-icon">◈</span><div><strong>R ${state.coins}</strong><small>SKILL COINS</small></div></div><div class="hud-avatar" title="Your profile">YOU</div>`;
  document.body.classList.toggle("gold-frame", state.goldFrame);
}
function renderRoute() {
  const route = routes[state.route];
  const done = state.progress[state.route].length;
  $("#overview-route").textContent = route.name;
  $("#overview-progress").textContent = `${done} / 4`;
  $("#overview-pace").textContent = `${state.pace} months`;
  $("#route-select").innerHTML = Object.entries(routes).map(([key, value]) => `<option value="${key}" ${key === state.route ? "selected" : ""}>${value.name}</option>`).join("");
  $("#route-description").textContent = route.description;
  document.querySelectorAll("[data-pace]").forEach(button => {
    const active = Number(button.dataset.pace) === state.pace;
    button.classList.toggle("selected", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const months = state.pace === 6 ? ["MONTH 1", "MONTHS 2–3", "MONTHS 4–5", "MONTH 6"] : ["MONTHS 1–3", "MONTHS 4–6", "MONTHS 7–9", "MONTHS 10–12"];
  $("#route-track").innerHTML = route.modules.map((module, index) => {
    const completed = index < done, current = index === done, locked = index > done;
    return `<button class="checkpoint ${completed ? "complete" : current ? "current" : "locked"}" data-module="${index}" ${locked ? "disabled" : ""} aria-label="Level ${index + 1}: ${module.title}${locked ? ", locked" : completed ? ", completed" : ", start"}"><span class="lesson-icon">${completed ? "✓" : locked ? "⌑" : module.icon}</span><span class="lesson-copy"><span class="checkpoint-time">◷ ${module.time}</span><strong class="checkpoint-label">${module.title}</strong><span class="checkpoint-month">LEVEL ${index + 1} &nbsp; · &nbsp; ${months[index]}</span></span><span class="lesson-status">${completed ? "COMPLETED" : current ? "START LESSON ↗" : "LOCKED"}</span></button>`;
  }).join("") + `<button class="checkpoint finish-checkpoint ${done < 4 ? "locked" : "current"}" id="finish-node" ${done < 4 ? "disabled" : ""} aria-label="CBD and Workplace Finish Gate${done < 4 ? ", locked" : ""}"><span class="lesson-icon">⚑</span><span class="lesson-copy"><span class="checkpoint-time">✦ YOUR FINISH GATE</span><strong class="checkpoint-label">CBD & Workplace</strong><span class="checkpoint-month">YOUR NEXT CHAPTER</span></span><span class="lesson-status">${done < 4 ? "LOCKED" : "VIEW FINISH ↗"}</span></button>`;
  $("#progress-label").textContent = `${done} of 4 levels complete`;
  $("#progress-fill").style.width = `${done * 25}%`;
  $("#continue-button").innerHTML = done === 4 ? "VIEW YOUR FINISH GATE <span>↗</span>" : "CONTINUE LEARNING <span>↗</span>";
  renderHud();
}
function openModal() {
  if (!modal.open) modal.showModal();
}
function closeModal() {
  timerEnd = null;
  modal.close();
}
function openTicket(index) {
  activeModule = index; selectedAnswer = null; timerSeconds = 900; timerEnd = null;
  const module = routes[state.route].modules[index];
  const completed = state.progress[state.route][index];
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><div class="modal-time">◷ ${module.time}</div><div class="modal-kicker">PRACTICE ACTIVITY · LEVEL ${index + 1}</div><h2 id="modal-title">${module.title}</h2><p>Work through the scenario and check your understanding.</p></div><button class="close-btn" data-close aria-label="Close">×</button></div>
    <div class="timer"><div class="timer-clock" id="timer-clock">15:00</div><div class="timer-info"><strong>YOUR FOCUS SPRINT</strong><span>15 minutes, just for you.</span></div><button id="timer-start">Start</button><button id="timer-reset">Reset</button></div>
    <div class="scenario"><div class="block-label">THE 2-MINUTE SCENARIO</div><p>${module.scenario}</p><div class="pro-tip"><strong>✦ PRO TIP</strong> &nbsp; ${module.tip}</div></div>
    <div class="question"><span class="block-label">PRACTICE CHECK · NOT A FORMAL ASSESSMENT</span><br>${module.question}</div>
    <div class="answers">${module.choices.map((choice, i) => `<button class="answer" data-answer="${i}">${String.fromCharCode(65 + i)}. &nbsp; ${choice}</button>`).join("")}</div>
    <p class="feedback ${completed ? "success" : ""}" id="feedback" aria-live="polite">${completed ? `Completed! ${"★".repeat(completed.stars)}${"☆".repeat(3 - completed.stars)} · Rewards already collected.` : "Get it right to earn 100 XP and R25. A wrong answer costs one Focus Heart."}</p>
    <button class="primary-button" id="check-answer" ${completed ? "disabled" : ""}>CHECK MY ANSWER ↗</button></div>`;
  openModal();
}
async function checkAnswer() {
  const feedback = $("#feedback");
  if (selectedAnswer === null) { feedback.textContent = "Choose an answer first."; return; }
  const button = $("#check-answer");
  button.disabled = true;
  try {
    const result = await mutate("ticket", { route: state.route, index: activeModule, answer: selectedAnswer });
    if (!modal.open || $("#feedback") !== feedback) return;
    if (result.correct) {
      feedback.className = "feedback success";
      feedback.textContent = `Big up! ${"★".repeat(result.stars)}${"☆".repeat(3 - result.stars)} · +100 XP and R25. Your next checkpoint is ready.${result.shieldUsed ? " Your streak shield covered yesterday." : ""}`;
      document.querySelectorAll(".answer").forEach(answer => answer.disabled = true);
    } else {
      feedback.className = "feedback";
      feedback.textContent = state.hearts ? "Not quite. One Focus Heart used. Read the pro tip and try again." : "No Focus Hearts left. They regenerate over time, or grab a refill in the Gear Shop.";
      button.disabled = false;
    }
  } catch (error) {
    feedback.textContent = error.message;
    button.disabled = false;
  }
}
function renderSquad(board) {
  const rows = board.map((peer, i) => {
    const initials = peer.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
    return `<div class="board-row"><span class="rank">${String(i + 1).padStart(2, "0")}</span><span class="person-avatar">${escapeHtml(initials)}</span><div class="row-main"><strong>${escapeHtml(peer.name)}${peer.isYou ? " ✦" : ""}</strong><small>🔥 ${peer.streak} day streak · ${peer.received} Big Ups received</small></div><div class="row-score">${peer.xp} XP<small>${peer.isYou ? "YOU" : peer.demo ? "DEMO PROFILE" : "LEARNER"}</small></div>${peer.isYou ? "" : `<button class="cheer" data-cheer="${escapeHtml(peer.id)}" ${peer.cheered ? "disabled" : ""}>${peer.cheered ? "Sent ✓" : "Big Up! +R5"}</button>`}</div>`;
  }).join("");
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><div class="modal-kicker">BETTER TOGETHER ✦</div><h2 id="modal-title">The Squad Board</h2><p>Good energy is contagious. Give your people a Big Up!</p></div><button class="close-btn" data-close aria-label="Close">×</button></div>
    <div class="board-list" id="board-list">${rows}</div><p class="modal-note">Live local learners and clearly labeled demo profiles. One Big Up per person each day. The board refreshes automatically.</p></div>`;
}
async function openSquad() {
  try {
    const board = await api(`/api/profiles/${profile.id}/board`);
    boardSnapshot = JSON.stringify(board);
    renderSquad(board);
    openModal();
  } catch (error) { toast(error.message); }
}
async function refreshBoard() {
  if (!profile || !modal.open || !$("#board-list") || boardLoading || busy) return;
  boardLoading = true;
  const id = profile.id;
  try {
    const board = await api(`/api/profiles/${id}/board`);
    const snapshot = JSON.stringify(board);
    if (profile.id === id && modal.open && $("#board-list") && snapshot !== boardSnapshot) {
      boardSnapshot = snapshot;
      renderSquad(board);
    }
  } catch (error) { console.error("Could not refresh squad board:", error); toast("Squad board could not refresh."); }
  finally { boardLoading = false; }
}
function openShop() {
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><div class="modal-kicker">YOU EARNED IT ✦</div><h2 id="modal-title">Gear & Boost Shop</h2><p>You've got R${state.coins} Skill Coins to spend.</p></div><button class="close-btn" data-close aria-label="Close">×</button></div>
    <div class="shop-list"><div class="shop-row"><span class="shop-icon">♥</span><div class="row-main"><strong>Full Energy & Data Refill</strong><small>Restore all ${MAX_HEARTS} Focus Hearts. No real mobile data is included.</small></div><button class="secondary-button" data-buy="refill">R30</button></div>
    <div class="shop-row"><span class="shop-icon">✧</span><div class="row-main"><strong>Load-Shedding Streak Shield</strong><small>Protect a streak after one missed day. You have ${state.shields}.</small></div><button class="secondary-button" data-buy="shield">R40</button></div>
    <div class="shop-row"><span class="shop-icon">◈</span><div class="row-main"><strong>Kasi Spark Gold Frame</strong><small>A little shine for your profile.</small></div><button class="secondary-button" data-buy="frame" ${state.goldFrame ? "disabled" : ""}>${state.goldFrame ? "OWNED ✓" : "R75"}</button></div></div><p class="modal-note">Skill Coins are in-app points, not real currency. Purchases are stored in the local database.</p></div>`;
  openModal();
}
async function buy(item) {
  try {
    await mutate("shop", { item });
    if (modal.open && modalContent.textContent.includes("Gear & Boost Shop")) openShop();
    toast("Nice choice! Your gear is ready.");
  } catch (error) { toast(error.message); }
}
function openFinish() {
  modalContent.innerHTML = `<div class="modal-inner"><div class="modal-head"><div><div class="modal-kicker">PATHWAY COMPLETE ✦</div><h2 id="modal-title">Well done on your progress.</h2><p>You've completed all four practice activities on the ${routes[state.route].name}.</p></div><button class="close-btn" data-close aria-label="Close">×</button></div><div class="scenario" style="margin-top:20px"><div class="block-label">CBD & WORKPLACE FINISH GATE</div><p>This milestone recognises your progress in the prototype. It is not a formal assessment or accredited qualification.</p><div class="pro-tip">✦ KEEP BUILDING YOUR WORKPLACE SKILLS.</div></div></div>`;
  openModal();
}

async function showProfiles() {
  if (busy) { toast("Please wait for the current action to finish."); return; }
  try {
    const profiles = await api("/api/profiles");
    $("#profile-list").innerHTML = profiles.length ? profiles.map(item => `<button type="button" class="profile-choice" data-profile="${escapeHtml(item.id)}"><strong>${escapeHtml(item.name)}</strong><span>Open ↗</span></button>`).join("") : `<p class="modal-note">No learner profiles yet. Create the first one below.</p>`;
    $("#profile-error").textContent = "";
    $("#cancel-profile").hidden = !profile;
    if (modal.open) closeModal();
    if (!profileModal.open) profileModal.showModal();
  } catch (error) {
    if (profile) toast(`Could not load profiles: ${error.message}`);
    else {
      $("#profile-error").textContent = "Could not load profiles. Check the local server, then retry.";
      $("#profile-list").innerHTML = '<button type="button" class="secondary-button" id="retry-start">Retry connection</button>';
      if (!profileModal.open) profileModal.showModal();
    }
  }
}
async function selectProfile(id) {
  try {
    const next = await api(`/api/profiles/${id}`);
    setProfile(next);
    profileModal.close();
  } catch (error) { $("#profile-error").textContent = error.message; }
}
$("#profile-form").addEventListener("submit", async event => {
  event.preventDefault();
  const button = $("#profile-form button");
  button.disabled = true;
  try {
    const next = await api("/api/profiles", { name: $("#profile-name").value });
    setProfile(next);
    $("#profile-name").value = "";
    profileModal.close();
  } catch (error) { $("#profile-error").textContent = error.message; }
  finally { button.disabled = false; }
});
profileModal.addEventListener("cancel", event => { if (!profile) event.preventDefault(); });
$("#cancel-profile").addEventListener("click", () => profileModal.close());
$("#switch-profile").addEventListener("click", showProfiles);
$("#route-select").addEventListener("change", async event => {
  try { await mutate("preferences", { route: event.target.value }); }
  catch (error) { toast(error.message); renderRoute(); }
});
document.addEventListener("click", async event => {
  const target = event.target.closest("button");
  if (!target) return;
  if (target.dataset.profile) { await selectProfile(target.dataset.profile); return; }
  if (!profile) return;
  if (target.dataset.pace) {
    try { await mutate("preferences", { pace: Number(target.dataset.pace) }); }
    catch (error) { toast(error.message); }
  }
  if (target.dataset.module !== undefined) openTicket(Number(target.dataset.module));
  if (target.id === "finish-node") openFinish();
  if (target.id === "continue-button") { const done = state.progress[state.route].length; done === 4 ? openFinish() : openTicket(done); }
  if (target.dataset.panel === "squad") openSquad();
  if (target.dataset.panel === "shop") openShop();
  if (target.dataset.panel === "route") { if (modal.open) closeModal(); $("#route-map").scrollIntoView({ behavior: "smooth", block: "center" }); }
  if (target.hasAttribute("data-close")) closeModal();
  if (target.dataset.answer !== undefined && !$("#check-answer").disabled) {
    selectedAnswer = Number(target.dataset.answer);
    document.querySelectorAll(".answer").forEach(button => button.classList.toggle("selected", button === target));
  }
  if (target.id === "check-answer") checkAnswer();
  if (target.id === "timer-start") {
    if (timerEnd) { timerSeconds = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000)); timerEnd = null; target.textContent = "Start"; }
    else if (timerSeconds > 0) { timerEnd = Date.now() + timerSeconds * 1000; target.textContent = "Pause"; }
  }
  if (target.id === "timer-reset") { timerEnd = null; timerSeconds = 900; $("#timer-clock").textContent = clock(timerSeconds); $("#timer-start").textContent = "Start"; }
  if (target.dataset.cheer) {
    try {
      await mutate("cheer", { recipient: target.dataset.cheer });
      if (modal.open && $("#board-list")) await openSquad();
      toast("Big Up sent! You earned R5.");
    } catch (error) { toast(error.message); }
  }
  if (target.dataset.buy) buy(target.dataset.buy);
});
modal.addEventListener("close", () => { timerEnd = null; });
setInterval(() => {
  if (state) {
    renderHud();
    if (state.regenAt && Date.now() >= state.regenAt) refreshProfile();
  }
  if (timerEnd && $("#timer-clock")) {
    timerSeconds = Math.max(0, Math.ceil((timerEnd - Date.now()) / 1000));
    $("#timer-clock").textContent = clock(timerSeconds);
    if (!timerSeconds) { timerEnd = null; $("#timer-start").textContent = "Start"; toast("Focus sprint complete. Big up!"); }
  }
}, 1000);
setInterval(refreshBoard, 5000);
async function start() {
  try {
    routes = await api("/api/routes");
    let id = null;
    try { id = localStorage.getItem(PROFILE_KEY); } catch (error) { console.error("Could not read profile selection:", error); }
    if (id) {
      try { setProfile(await api(`/api/profiles/${encodeURIComponent(id)}`)); return; }
      catch (error) { console.error("Could not restore profile:", error); toast("Please choose your profile again."); }
    }
    await showProfiles();
  } catch (error) {
    console.error("Could not start SkillQuest:", error);
    $("#profile-error").textContent = "Could not connect to SkillQuest. Start the local server, then refresh this page.";
    $("#profile-form").hidden = true;
    $("#profile-list").innerHTML = '<button type="button" class="secondary-button" id="retry-start">Retry connection</button>';
    if (!profileModal.open) profileModal.showModal();
  }
}
document.addEventListener("click", event => {
  if (event.target.id === "retry-start") location.reload();
});
start();
