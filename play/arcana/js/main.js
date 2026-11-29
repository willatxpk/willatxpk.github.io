// Arcana: shuffle, cut, draw and read a full 78-card tarot deck.
(function () {
  "use strict";
  const DECK = window.TAROT.slice().sort((a, b) => order(a) - order(b));
  const BY_ID = Object.fromEntries(DECK.map(c => [c.id, c]));
  function order(c) { return c.arcana === "major" ? c.rank : 100 * (["wands", "cups", "swords", "pentacles"].indexOf(c.suit) + 1) + c.rank; }

  // ---------------------------------------------------------------- spreads
  // x, y are card-centre positions in units of card width; one card is 1 wide and 1.7 tall.
  const SPREADS = [
    { id: "one", name: "Single card", blurb: "One card for the day, or a direct question. Gives a yes / no lean too.",
      pos: [{ name: "The card", desc: "The heart of the matter: the energy surrounding your question right now.", x: 0, y: 0 }] },
    { id: "ppf", name: "Past · Present · Future", blurb: "The classic three-card line: where this came from and where it is heading.",
      pos: [{ name: "Past", desc: "What has led here: influences and events already in motion.", x: -1.25, y: 0 },
            { name: "Present", desc: "The situation as it stands now.", x: 0, y: 0 },
            { name: "Future", desc: "Where things are heading if the present course holds.", x: 1.25, y: 0 }] },
    { id: "soa", name: "Situation · Obstacle · Advice", blurb: "A practical three-card spread for a problem you are working on.",
      pos: [{ name: "Situation", desc: "What is actually going on.", x: -1.25, y: 0 },
            { name: "Obstacle", desc: "What stands in the way, or what you are not seeing.", x: 0, y: 0 },
            { name: "Advice", desc: "How to approach it.", x: 1.25, y: 0, advice: true }] },
    { id: "mbs", name: "Mind · Body · Spirit", blurb: "A check-in on three parts of yourself.",
      pos: [{ name: "Mind", desc: "Your thoughts, plans and mental state.", x: -1.25, y: 0 },
            { name: "Body", desc: "Your health, energy, work and material life.", x: 0, y: 0 },
            { name: "Spirit", desc: "Your sense of meaning, purpose and inner life.", x: 1.25, y: 0 }] },
    { id: "horse", name: "Horseshoe", blurb: "Seven cards for a situation with many moving parts.",
      pos: [{ name: "Past", desc: "Background influences.", x: -3.6, y: -1.4 },
            { name: "Present", desc: "The current state of affairs.", x: -2.4, y: -.2 },
            { name: "Hidden influences", desc: "What is at work beneath the surface.", x: -1.2, y: .8 },
            { name: "Obstacles", desc: "What you need to get past.", x: 0, y: 1.2 },
            { name: "Others", desc: "The attitudes of the people around you.", x: 1.2, y: .8 },
            { name: "Advice", desc: "The best course of action.", x: 2.4, y: -.2, advice: true },
            { name: "Outcome", desc: "The likely result.", x: 3.6, y: -1.4 }] },
    { id: "celtic", name: "Celtic Cross", blurb: "The traditional ten-card reading for a full picture of one question.",
      pos: [{ name: "Present", desc: "The heart of the matter: you and your situation now.", x: 0, y: 0 },
            { name: "Challenge", desc: "What crosses you: the immediate obstacle or tension. Laid across the first card.", x: 0, y: 0, cross: true },
            { name: "Foundation", desc: "The root of the matter: the basis of the situation, often unconscious.", x: 0, y: 2.05 },
            { name: "Recent past", desc: "What is passing out of your life.", x: -1.45, y: 0 },
            { name: "Crown", desc: "Your conscious goal, or the best that can be achieved.", x: 0, y: -2.05 },
            { name: "Near future", desc: "What is coming in over the next weeks.", x: 1.45, y: 0 },
            { name: "Yourself", desc: "Your attitude and how you place yourself in this.", x: 3.1, y: 3.15 },
            { name: "Environment", desc: "Other people and outside influences.", x: 3.1, y: 1.05 },
            { name: "Hopes and fears", desc: "What you hope for, or dread (often both at once).", x: 3.1, y: -1.05 },
            { name: "Outcome", desc: "Where it all leads if nothing changes.", x: 3.1, y: -3.15 }] },
  ];

  const SUIT = {
    wands: { el: "Fire", theme: "drive, ambition, creativity and will", icon: "Wands" },
    cups: { el: "Water", theme: "emotion, relationships and intuition", icon: "Cups" },
    swords: { el: "Air", theme: "thought, conflict, communication and decisions", icon: "Swords" },
    pentacles: { el: "Earth", theme: "money, work, health and material security", icon: "Pentacles" },
  };
  const NUM = {
    1: "new beginnings and raw potential", 2: "balance, partnership and choices", 3: "growth, creation and collaboration",
    4: "stability, structure and consolidation", 5: "conflict, loss and forced change", 6: "harmony, generosity and recovery",
    7: "reflection, assessment and testing", 8: "movement, effort and mastery", 9: "culmination and nearing the end of a cycle",
    10: "completion, and the turn into the next cycle", 11: "messages, curiosity and learning", 12: "action, pursuit and momentum",
    13: "emotional maturity and inner mastery", 14: "authority, control and outer mastery",
  };

  // ---------------------------------------------------------------- helpers
  const $ = s => document.querySelector(s);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function rnd(n) { // unbiased integer in [0, n)
    const a = new Uint32Array(1), lim = Math.floor(0x100000000 / n) * n;
    do crypto.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  }
  function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = rnd(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
  function load(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch (e) { return d; } }
  function store(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  const firstSentence = t => (t.match(/^.*?[.!?](\s|$)/) || [t])[0].trim();
  // The opening of a meaning, long enough to say something on its own (two sentences when the first is short).
  const gist = t => { const a = firstSentence(t); if (a.length >= 70) return a; const rest = t.slice(a.length).trim(); return rest ? (a + " " + firstSentence(rest)).trim() : a; };
  const cardHTML = (c, rev, faceUp = true) =>
    `<div class="card${rev ? " rev" : ""}${faceUp ? " up" : ""}"><div class="inner"><div class="side front"><div class="facewrap">${ART.face(c)}</div></div><div class="side backside">${ART.BACK}</div></div></div>`;

  // ---------------------------------------------------------------- tabs
  const VIEWS = ["read", "library", "study", "journal"];
  function show(v) {
    VIEWS.forEach(x => { $("#view-" + x).hidden = x !== v; document.querySelector(`[data-view="${x}"]`).classList.toggle("on", x === v); });
    if (v === "library") drawLibrary();
    if (v === "journal") drawJournal();
    if (v === "study" && !quiz) startQuiz();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll("[data-view]").forEach(b => b.onclick = () => show(b.dataset.view));

  // ================================================================= READING
  const opts = load("arcana_opts", { spread: "ppf", topic: "general", reversals: true, majorsOnly: false });
  let R = null; // current reading

  function drawSetup() {
    const box = $("#spreadList"); box.innerHTML = "";
    SPREADS.forEach(s => {
      const b = el("button", "spreadopt" + (s.id === opts.spread ? " on" : ""), `<b>${s.name}</b><span>${s.pos.length} card${s.pos.length > 1 ? "s" : ""} · ${s.blurb}</span>`);
      b.onclick = () => { opts.spread = s.id; store("arcana_opts", opts); drawSetup(); };
      box.append(b);
    });
    document.querySelectorAll("[name=topic]").forEach(r => { r.checked = r.value === opts.topic; r.onchange = () => { opts.topic = r.value; store("arcana_opts", opts); }; });
    $("#optRev").checked = opts.reversals; $("#optRev").onchange = e => { opts.reversals = e.target.checked; store("arcana_opts", opts); };
    $("#optMaj").checked = opts.majorsOnly; $("#optMaj").onchange = e => { opts.majorsOnly = e.target.checked; store("arcana_opts", opts); };
  }

  $("#begin").onclick = () => {
    const spread = SPREADS.find(s => s.id === opts.spread);
    const pool = (opts.majorsOnly ? DECK.filter(c => c.arcana === "major") : DECK).map(c => ({ id: c.id, rev: false }));
    R = { spread, topic: opts.topic, question: $("#question").value.trim(), deck: pool, shuffles: 0, cut: false, picks: [], revealed: [], saved: false, reversals: opts.reversals, majorsOnly: opts.majorsOnly, date: new Date().toISOString() };
    $("#setup").hidden = true; $("#table").hidden = false; $("#summary").hidden = true; $("#detail").hidden = true; $("#tablegrid").classList.remove("has-detail");
    $("#qline").textContent = R.question ? "“" + R.question + "”" : "";
    $("#spreadName").textContent = spread.name + (R.majorsOnly ? " · Major Arcana only" : "");
    setPhase("shuffle");
    drawStage();
  };
  $("#newReading").onclick = () => { R = null; $("#setup").hidden = false; $("#table").hidden = true; drawSetup(); window.scrollTo(0, 0); };

  function setPhase(ph) {
    R.phase = ph;
    $("#shufflePane").hidden = ph !== "shuffle";
    $("#fanPane").hidden = ph !== "pick";
    $("#revealBar").hidden = ph !== "reveal";
    if (ph === "shuffle") drawDeckPane();
    if (ph === "pick") drawFan();
    if (ph === "reveal") updateRevealBar();
  }

  // ---- shuffle & cut
  function drawDeckPane() {
    $("#shuffleCount").textContent = R.shuffles ? `Shuffled ${R.shuffles} time${R.shuffles > 1 ? "s" : ""}${R.cut ? ", cut" : ""}.` : "Hold your question in mind and shuffle as many times as feels right.";
    $("#doSpread").disabled = !R.shuffles;
    $("#doCut").disabled = !R.shuffles;
    $("#cutPiles").hidden = true; $("#deckStack").hidden = false;
  }
  $("#doShuffle").onclick = () => {
    shuffle(R.deck);
    // Turning a random portion of the deck end-over-end is how reversals arise with a real deck.
    if (R.reversals) R.deck.forEach(c => { if (rnd(2)) c.rev = !c.rev; });
    R.shuffles++;
    const st = $("#deckStack"); st.classList.remove("riffle"); void st.offsetWidth; st.classList.add("riffle");
    drawDeckPane();
  };
  $("#doCut").onclick = () => {
    $("#deckStack").hidden = true;
    const box = $("#cutPiles"); box.hidden = false; box.innerHTML = "";
    const n = R.deck.length, a = Math.floor(n / 3) + rnd(7) - 3, b = Math.floor(2 * n / 3) + rnd(7) - 3;
    const piles = [R.deck.slice(0, a), R.deck.slice(a, b), R.deck.slice(b)];
    piles.forEach((p, i) => {
      const d = el("button", "pile", `<div class="stack small">${ART.BACK}</div><span>${["Left", "Middle", "Right"][i]}</span>`);
      d.onclick = () => { R.deck = p.concat(...piles.filter((_, j) => j !== i)); R.cut = true; drawDeckPane(); };
      box.append(d);
    });
  };
  $("#doSpread").onclick = () => setPhase("pick");

  // ---- the fan of face-down cards
  function drawFan() {
    const fan = $("#fan"); fan.innerHTML = "";
    const W = fan.clientWidth || 360, n = R.deck.length;
    const cw = Math.max(34, Math.min(64, W / 13)), ch = cw * 1.7;
    const span = Math.min(55, 25 + n * .4);
    const Rr = Math.max(ch * 1.4, (W / 2 - cw * .7) / Math.sin(span * Math.PI / 180));
    fan.style.height = (ch + Rr * (1 - Math.cos(span * Math.PI / 180)) + 26) + "px";
    $("#pickHint").textContent = `Choose ${R.spread.pos.length - R.picks.length} more card${R.spread.pos.length - R.picks.length > 1 ? "s" : ""}.`;
    R.deck.forEach((c, i) => {
      const a = n === 1 ? 0 : -span + 2 * span * i / (n - 1);
      const b = el("button", "fancard", ART.BACK);
      b.style.cssText = `width:${cw}px;height:${ch}px;left:${W / 2 - cw / 2}px;top:14px;transform-origin:50% ${Rr}px;--a:${a}deg;z-index:${i}`;
      b.setAttribute("aria-label", "Face-down card " + (i + 1));
      if (R.picks.some(p => p.deckIndex === i)) b.classList.add("taken");
      b.onclick = () => pick(i, b);
      fan.append(b);
    });
  }
  function pick(i, btn) {
    if (R.phase !== "pick" || btn.classList.contains("taken")) return;
    btn.classList.add("taken");
    const c = R.deck[i];
    R.picks.push({ id: c.id, rev: c.rev, deckIndex: i });
    R.revealed.push(false);
    drawStage(R.picks.length - 1);
    if (R.picks.length === R.spread.pos.length) setTimeout(() => setPhase("reveal"), 450);
    else $("#pickHint").textContent = `Choose ${R.spread.pos.length - R.picks.length} more card${R.spread.pos.length - R.picks.length > 1 ? "s" : ""}.`;
  }

  // ---- the spread on the table
  function drawStage(justPlaced = -1) {
    const stage = $("#stage"); stage.innerHTML = "";
    const P = R.spread.pos;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    P.forEach(p => { const hw = p.cross ? .85 : .5, hh = p.cross ? .5 : .85; x0 = Math.min(x0, p.x - hw); x1 = Math.max(x1, p.x + hw); y0 = Math.min(y0, p.y - hh); y1 = Math.max(y1, p.y + hh + .35); });
    const W = stage.clientWidth || 360;
    const maxH = Math.max(320, Math.min(window.innerHeight * .78, 900));
    const u = Math.min(W / (x1 - x0 + .2), maxH / (y1 - y0 + .2), P.length === 1 ? 210 : 170);
    stage.style.height = ((y1 - y0 + .2) * u) + "px";
    P.forEach((p, k) => {
      const slot = el("div", "slot" + (p.cross ? " cross" : ""));
      const cx = (p.x - x0 + .1) * u, cy = (p.y - y0 + .1) * u;
      slot.style.cssText = `width:${u}px;height:${u * 1.7}px;left:${cx - u / 2}px;top:${cy - u * .85}px;font-size:${Math.max(10, u * .1)}px`;
      const pk = R.picks[k];
      if (pk) {
        slot.innerHTML = cardHTML(BY_ID[pk.id], pk.rev, R.revealed[k]);
        if (k === justPlaced) slot.classList.add("landing");
        slot.onclick = () => onSlot(k);
        slot.tabIndex = 0; slot.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSlot(k); } };
        if (R.sel === k) slot.classList.add("sel");
      } else slot.innerHTML = p.cross ? `<div class="empty crossempty"><b>${k + 1}</b></div>` : `<div class="empty"><b>${k + 1}</b>${esc(p.name)}</div>`;
      if (!p.cross) slot.append(el("div", "plabel", `${P.length > 1 ? (k + 1) + " · " : ""}${esc(p.name)}`));
      else if (pk) slot.title = "2 · " + p.name;
      stage.append(slot);
    });
  }
  function onSlot(k) {
    if (R.phase === "pick") return;
    if (!R.revealed[k]) {
      R.revealed[k] = true;
      const card = $("#stage").children[k].querySelector(".card");
      card.classList.add("up");
      updateRevealBar();
      setTimeout(() => select(k), 350);
      return;
    }
    select(k);
  }
  function select(k) {
    R.sel = k;
    [...$("#stage").children].forEach((s, i) => s.classList.toggle("sel", i === k));
    const pk = R.picks[k], c = BY_ID[pk.id], p = R.spread.pos[k];
    const d = $("#detail"); d.hidden = false;
    const g = $("#tablegrid");
    if (!g.classList.contains("has-detail")) { g.classList.add("has-detail"); drawStage(); [...$("#stage").children].forEach((s, i) => s.classList.toggle("sel", i === k)); }
    d.innerHTML = detailHTML(c, pk.rev, { pos: p, index: k, total: R.spread.pos.length, topic: R.topic });
    wireDetail(d);
    if (window.innerWidth < 900) d.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function updateRevealBar() {
    const left = R.revealed.filter(x => !x).length;
    $("#revealHint").textContent = left ? `Tap a card to turn it over (${left} face down).` : "All cards are face up. Tap any card to read it again.";
    $("#revealAll").hidden = !left;
    $("#readAll").hidden = !!left;
    if (!left && $("#summary").hidden) drawSummary();
  }
  $("#revealAll").onclick = () => {
    R.revealed = R.revealed.map(() => true);
    [...$("#stage").querySelectorAll(".card")].forEach((c, i) => setTimeout(() => c.classList.add("up"), i * 120));
    setTimeout(() => { updateRevealBar(); select(0); }, R.picks.length * 120 + 300);
  };
  $("#readAll").onclick = () => $("#summary").scrollIntoView({ behavior: "smooth" });

  // ---- one card's interpretation
  function detailHTML(c, rev, ctx = {}) {
    const kw = rev ? c.keywords.rev : c.keywords.up;
    const suitLine = c.arcana === "major" ? "Major Arcana" : `${SUIT[c.suit].icon} · ${SUIT[c.suit].el}`;
    let h = `<div class="dcard">${cardHTML(c, rev)}</div><div class="dtext">`;
    if (ctx.pos) h += `<p class="eyebrow">${ctx.total > 1 ? "Position " + (ctx.index + 1) + " · " : ""}${esc(ctx.pos.name)}</p><p class="posdesc">${esc(ctx.pos.desc)}</p>`;
    h += `<h3>${esc(c.name)}${rev ? ' <span class="revtag">reversed</span>' : ""}</h3>`;
    h += `<p class="meta">${suitLine}${c.astro ? " · " + esc(c.astro) : ""}</p>`;
    h += `<div class="chips">${kw.map(k => `<span>${esc(k)}</span>`).join("")}</div>`;
    h += `<p class="meaning">${esc(rev ? c.reversed : c.upright)}</p>`;
    if (ctx.pos && ctx.pos.advice) h += `<p class="callout"><b>Advice.</b> ${esc(rev ? "Reversed, the counsel is turned inward or delayed: " + lc(c.advice) : c.advice)}</p>`;
    if (ctx.topic === "love") h += `<p class="callout"><b>For love${rev ? " (upright sense, here blocked or turned inward)" : ""}.</b> ${esc(c.love)}</p>`;
    if (ctx.topic === "work") h += `<p class="callout"><b>For work and money${rev ? " (upright sense, here blocked or turned inward)" : ""}.</b> ${esc(c.work)}</p>`;
    if (ctx.yesno) h += `<p class="callout"><b>Yes or no?</b> ${yesNo(c, rev)}</p>`;
    h += `<details><summary>The imagery</summary><p>${esc(c.imagery)}</p></details>`;
    h += `<details><summary>${rev ? "Upright" : "Reversed"} meaning</summary><div class="chips dim">${(rev ? c.keywords.up : c.keywords.rev).map(k => `<span>${esc(k)}</span>`).join("")}</div><p>${esc(rev ? c.upright : c.reversed)}</p></details>`;
    if (!ctx.pos || ctx.topic === "general") h += `<details><summary>In love and work</summary><p><b>Love.</b> ${esc(c.love)}</p><p><b>Work.</b> ${esc(c.work)}</p><p><b>Advice.</b> ${esc(c.advice)}</p></details>`;
    return h + `</div>`;
  }
  const lc = s => s.charAt(0).toLowerCase() + s.slice(1);
  function wireDetail(d) { d.querySelector(".dcard .card")?.addEventListener("click", e => e.currentTarget.classList.toggle("up")); }
  function yesNo(c, rev) {
    let v = c.yesno;
    if (rev) v = v === "yes" ? "maybe" : v === "maybe" ? "no" : "no";
    return v === "yes" ? "Yes." : v === "no" ? "No, or not as things stand." : "Unclear: it depends on choices still to be made.";
  }

  // ---- the whole spread read together
  function drawSummary() {
    const s = $("#summary"); s.hidden = false;
    const cards = R.picks.map(p => ({ c: BY_ID[p.id], rev: p.rev }));
    const n = cards.length;
    let h = `<h2>The reading</h2>`;
    if (R.question) h += `<p class="q">“${esc(R.question)}”</p>`;
    h += `<ol class="narr">` + cards.map(({ c, rev }, i) => {
      const p = R.spread.pos[i];
      const kw = (rev ? c.keywords.rev : c.keywords.up).slice(0, 3).join(", ");
      return `<li><button class="linkish" data-k="${i}"><b>${esc(p.name)}</b>: ${esc(c.name)}${rev ? " (reversed)" : ""}</button><span class="kw">${esc(kw)}</span><p>${esc(gist(rev ? c.reversed : c.upright))}${p.advice ? " " + esc(c.advice) : ""}</p></li>`;
    }).join("") + `</ol>`;
    if (n === 1) h += `<p class="callout"><b>Yes or no?</b> ${yesNo(cards[0].c, cards[0].rev)}</p>`;
    const pat = patterns(cards);
    if (pat.length) h += `<h3>Patterns across the spread</h3><ul class="pat">${pat.map(x => `<li>${x}</li>`).join("")}</ul>`;
    h += `<div class="journalbox"><label for="notes">Your notes</label><textarea id="notes" rows="3" placeholder="What stands out to you? What will you do with it?"></textarea>
      <div class="row"><button id="saveReading" class="pri">${R.saved ? "Saved" : "Save to journal"}</button><button id="newReading2">New reading</button></div></div>`;
    s.innerHTML = h;
    if (R.notes) $("#notes").value = R.notes;
    s.querySelectorAll("[data-k]").forEach(b => b.onclick = () => { select(+b.dataset.k); $("#detail").scrollIntoView({ behavior: "smooth", block: "start" }); });
    $("#saveReading").onclick = saveReading;
    $("#saveReading").disabled = !!R.saved && !R.fromJournal;
    $("#newReading2").onclick = () => $("#newReading").click();
  }
  function patterns(cards) {
    const n = cards.length, out = [];
    if (n < 3) return out;
    const maj = cards.filter(x => x.c.arcana === "major").length;
    const revs = cards.filter(x => x.rev).length;
    if (!R.majorsOnly) {
      if (maj / n >= .5) out.push(`<b>${maj} of ${n} cards are Major Arcana.</b> The spread is dominated by larger forces and life lessons; this is less about day-to-day choices than about a turning point.`);
      else if (maj === 0) out.push(`<b>No Major Arcana.</b> The situation is in your hands: everyday matters you can change through your own decisions.`);
      const cnt = {}; cards.forEach(x => { if (x.c.suit) cnt[x.c.suit] = (cnt[x.c.suit] || 0) + 1; });
      const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]);
      if (top.length && top[0][1] >= Math.max(2, Math.ceil(n * .34)) && (top.length < 2 || top[0][1] > top[1][1]))
        out.push(`<b>${SUIT[top[0][0]].icon} dominate (${top[0][1]})</b>, the suit of ${SUIT[top[0][0]].el}: the reading turns on ${SUIT[top[0][0]].theme}.`);
      if (n >= 7) { const miss = Object.keys(SUIT).filter(s => !cnt[s]); if (miss.length && miss.length < 4) out.push(`<b>No ${miss.map(m => SUIT[m].icon).join(" or ")}.</b> ${miss.map(m => SUIT[m].theme.charAt(0).toUpperCase() + SUIT[m].theme.slice(1)).join("; ")}: ${miss.length > 1 ? "these are" : "this is"} not where the action is, or ${miss.length > 1 ? "are" : "is"} being neglected.`); }
      const courts = cards.filter(x => x.c.arcana === "minor" && x.c.rank > 10);
      if (courts.length >= 2) out.push(`<b>${courts.length} court cards.</b> Other people, or different sides of your own personality, play a large part: ${courts.map(x => esc(x.c.name)).join(", ")}.`);
      const rk = {}; cards.forEach(x => { if (x.c.arcana === "minor") rk[x.c.rank] = (rk[x.c.rank] || 0) + 1; });
      Object.entries(rk).filter(([, v]) => v >= 2).forEach(([r, v]) => out.push(`<b>${v} ${+r === 1 ? "Aces" : +r <= 10 ? "cards numbered " + r : ART.RANK[r] + "s"}.</b> A repeated theme of ${NUM[r]}.`));
    }
    if (R.reversals) {
      if (revs / n >= .6) out.push(`<b>${revs} of ${n} cards reversed.</b> Much of this is blocked, delayed or being worked through internally rather than in the open.`);
      else if (revs === 0) out.push(`<b>Every card upright.</b> Energy flows freely; what is shown is out in the open.`);
    }
    // Quintessence: sum of card numbers reduced to a Major Arcana number (a 20th-century reading convention; court cards count as 0).
    let sum = cards.reduce((a, x) => a + (x.c.arcana === "major" ? x.c.rank : x.c.rank <= 10 ? x.c.rank : 0), 0);
    while (sum > 22) sum = String(sum).split("").reduce((a, d) => a + +d, 0);
    const q = DECK.find(c => c.arcana === "major" && c.rank === (sum === 22 ? 0 : sum));
    if (q) out.push(`<b>Quintessence: ${esc(q.name)}.</b> Adding up the card numbers and reducing to a Major Arcana gives the underlying theme: ${esc(q.keywords.up.slice(0, 3).join(", "))}. <span class="dimtxt">(A modern convention; court cards count as zero.)</span>`);
    return out;
  }

  // ---- journal
  function saveReading() {
    const list = load("arcana_journal", []);
    const entry = { id: R.journalId || Date.now(), date: R.date, question: R.question, spread: R.spread.id, topic: R.topic, cards: R.picks.map(p => [p.id, p.rev ? 1 : 0]), notes: $("#notes").value.trim(), reversals: R.reversals, majorsOnly: R.majorsOnly };
    const i = list.findIndex(e => e.id === entry.id);
    if (i >= 0) list[i] = entry; else list.unshift(entry);
    store("arcana_journal", list.slice(0, 200));
    R.saved = true; R.journalId = entry.id; R.notes = entry.notes;
    $("#saveReading").textContent = "Saved"; if (!R.fromJournal) $("#saveReading").disabled = true;
  }
  function drawJournal() {
    const list = load("arcana_journal", []), box = $("#journalList");
    if (!list.length) { box.innerHTML = `<p class="empty-note">No saved readings yet. After a reading, use <b>Save to journal</b> to keep it here (stored only in this browser).</p>`; return; }
    box.innerHTML = "";
    list.forEach(e => {
      const sp = SPREADS.find(s => s.id === e.spread) || SPREADS[0];
      const row = el("div", "jrow");
      row.innerHTML = `<div class="jthumbs">${e.cards.slice(0, 5).map(([id, r]) => `<div class="thumb${r ? " rev" : ""}">${ART.face(BY_ID[id])}</div>`).join("")}</div>
        <div class="jtext"><p class="eyebrow">${new Date(e.date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })} · ${esc(sp.name)}</p>
        <p class="jq">${e.question ? "“" + esc(e.question) + "”" : "<i>No question</i>"}</p>
        <p class="jc">${e.cards.map(([id, r]) => esc(BY_ID[id].name) + (r ? " (rev.)" : "")).join(" · ")}</p>${e.notes ? `<p class="jn">${esc(e.notes)}</p>` : ""}</div>
        <div class="jbtns"><button class="open">Open</button><button class="del" aria-label="Delete">Delete</button></div>`;
      row.querySelector(".open").onclick = () => openEntry(e);
      row.querySelector(".del").onclick = () => { if (confirm("Delete this reading?")) { store("arcana_journal", load("arcana_journal", []).filter(x => x.id !== e.id)); drawJournal(); } };
      box.append(row);
    });
  }
  function openEntry(e) {
    const spread = SPREADS.find(s => s.id === e.spread) || SPREADS[0];
    R = { spread, topic: e.topic, question: e.question, deck: [], picks: e.cards.map(([id, r]) => ({ id, rev: !!r })), revealed: e.cards.map(() => true), saved: true, fromJournal: true, journalId: e.id, notes: e.notes, reversals: e.reversals !== false, majorsOnly: !!e.majorsOnly, date: e.date };
    show("read");
    $("#setup").hidden = true; $("#table").hidden = false; $("#summary").hidden = true; $("#tablegrid").classList.remove("has-detail");
    $("#qline").textContent = R.question ? "“" + R.question + "”" : "";
    $("#spreadName").textContent = spread.name + " · " + new Date(e.date).toLocaleDateString();
    setPhase("reveal"); drawStage(); select(0);
  }
  $("#clearJournal").onclick = () => { if (confirm("Delete every saved reading?")) { store("arcana_journal", []); drawJournal(); } };

  // ================================================================= LIBRARY
  let libFilter = "all";
  function drawLibrary() {
    const tabs = $("#libTabs");
    if (!tabs.children.length) {
      ["all", "major", "wands", "cups", "swords", "pentacles"].forEach(t => {
        const b = el("button", "", t === "all" ? "All 78" : t === "major" ? "Major Arcana" : SUIT[t].icon);
        b.dataset.f = t; b.onclick = () => { libFilter = t; drawLibrary(); };
        tabs.append(b);
      });
      $("#libSearch").oninput = drawLibrary;
    }
    [...tabs.children].forEach(b => b.classList.toggle("on", b.dataset.f === libFilter));
    const q = $("#libSearch").value.trim().toLowerCase();
    const grid = $("#libGrid"); grid.innerHTML = "";
    DECK.filter(c => (libFilter === "all" || (libFilter === "major" ? c.arcana === "major" : c.suit === libFilter)) &&
      (!q || (c.name + " " + c.keywords.up.join(" ") + " " + c.keywords.rev.join(" ")).toLowerCase().includes(q)))
      .forEach(c => {
        const b = el("button", "libcard", `<div class="thumb">${ART.face(c)}</div><span>${esc(c.name)}</span><small>${esc(c.keywords.up.slice(0, 3).join(" · "))}</small>`);
        b.onclick = () => openModal(c, false);
        grid.append(b);
      });
    if (!grid.children.length) grid.innerHTML = `<p class="empty-note">No card matches “${esc(q)}”.</p>`;
  }
  function openModal(c, rev) {
    const m = $("#modal"), body = $("#modalBody");
    body.innerHTML = `<div class="modaltop"><button class="flipbtn">${rev ? "Show upright" : "Show reversed"}</button><button class="close" aria-label="Close">✕</button></div>` + `<div class="detail inmodal">${detailHTML(c, rev, {})}</div>`;
    body.querySelector(".close").onclick = closeModal;
    body.querySelector(".flipbtn").onclick = () => openModal(c, !rev);
    m.hidden = false; document.body.classList.add("noscroll");
  }
  function closeModal() { $("#modal").hidden = true; document.body.classList.remove("noscroll"); }
  $("#modal").onclick = e => { if (e.target.id === "modal") closeModal(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); });

  // ================================================================= STUDY
  let quiz = null;
  const best = load("arcana_best", {});
  function startQuiz() {
    const mode = $("#quizMode").value;
    const pool = $("#quizPool").value;
    const cards = DECK.filter(c => pool === "all" || (pool === "major" ? c.arcana === "major" : pool === "minor" ? c.arcana === "minor" : c.suit === pool));
    quiz = { mode, pool, cards, round: 0, score: 0, streak: 0, total: 10, order: shuffle(cards.slice()).slice(0, 10) };
    nextQ();
  }
  $("#quizStart").onclick = startQuiz;
  $("#quizMode").onchange = startQuiz; $("#quizPool").onchange = startQuiz;
  function nextQ() {
    const box = $("#quizBox");
    if (quiz.round >= quiz.order.length) {
      const k = quiz.mode + "/" + quiz.pool, prev = best[k] || 0;
      if (quiz.score > prev) { best[k] = quiz.score; store("arcana_best", best); }
      box.innerHTML = `<div class="qdone"><h3>${quiz.score} / ${quiz.order.length}</h3><p>${quiz.score === quiz.order.length ? "A perfect round." : quiz.score >= 7 ? "Solid. The misses are worth a look in the Library." : "Keep going: each round is a fresh set of cards."}</p><p class="dimtxt">Best for this mode: ${Math.max(prev, quiz.score)} / 10</p><button class="pri" id="again">Another round</button></div>`;
      $("#again").onclick = startQuiz;
      $("#quizScore").textContent = "";
      return;
    }
    const c = quiz.order[quiz.round];
    const rev = quiz.mode === "rev" ? true : quiz.mode === "mixed" ? !!rnd(2) : false;
    const others = shuffle(quiz.cards.filter(x => x.id !== c.id)).slice(0, 3);
    const opts = shuffle([c, ...others]);
    $("#quizScore").textContent = `Question ${quiz.round + 1} of ${quiz.order.length} · Score ${quiz.score}${quiz.streak > 1 ? " · Streak " + quiz.streak : ""}`;
    let h;
    const kwOf = x => (rev ? x.keywords.rev : x.keywords.up).slice(0, 3).join(" · ");
    if (quiz.mode === "name") {
      h = `<p class="qprompt">Which card is this?</p><div class="qkw">${esc(kwOf(c))}</div><p class="qsub">${esc(firstSentence(c.imagery))}</p><div class="qopts">` +
        opts.map(o => `<button data-id="${o.id}">${esc(o.name)}</button>`).join("") + `</div>`;
    } else {
      h = `<div class="qcard">${cardHTML(c, rev)}</div><p class="qprompt">${esc(c.name)}${rev ? " reversed" : ""}: what does it mean?</p><div class="qopts">` +
        opts.map(o => `<button data-id="${o.id}">${esc(kwOf(o))}</button>`).join("") + `</div>`;
    }
    box.innerHTML = h + `<div id="qfb"></div>`;
    box.querySelectorAll(".qopts button").forEach(b => b.onclick = () => {
      const ok = b.dataset.id === c.id;
      box.querySelectorAll(".qopts button").forEach(x => { x.disabled = true; if (x.dataset.id === c.id) x.classList.add("right"); });
      if (!ok) b.classList.add("wrong");
      quiz.score += ok; quiz.streak = ok ? quiz.streak + 1 : 0;
      $("#qfb").innerHTML = `<div class="qexp"><p><b>${ok ? "Correct." : "Not quite."}</b> ${esc(c.name)}${rev ? " reversed" : ""}: ${esc(gist(rev ? c.reversed : c.upright))}</p><button class="pri" id="qnext">${quiz.round + 1 < quiz.order.length ? "Next" : "Finish"}</button></div>`;
      $("#qnext").onclick = () => { quiz.round++; nextQ(); };
      $("#qnext").focus();
    });
  }

  // ---------------------------------------------------------------- boot
  let rz;
  window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => { if (R && !$("#table").hidden) { drawStage(); if (R.phase === "pick") drawFan(); } }, 150); });
  drawSetup();
  show("read");
  window.ARCANA = { DECK, SPREADS }; // for debugging from the console
})();
