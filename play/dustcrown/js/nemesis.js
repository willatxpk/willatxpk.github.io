// Dustcrown — the warband hierarchy: captains who remember, promote, feud and come back.
import { TRIBES, TRAITS, STRENGTHS, WEAKNESSES, TRAIT_CLASH, NAME_PARTS, FORTRESSES, DEFENCES, PLACES } from './lore.js';

export const MAX_WARLORDS = 3, MAX_CAPTAINS = 6;
const SAVE_KEY = 'dustcrown.save.v1';

const rnd = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class Nemesis {
  constructor() { this.s = null; }

  // ------------------------------------------------------------ setup / persistence
  newGame() {
    this.s = {
      v: 1, nextId: 1, time: 0,
      captains: {},
      forts: {},
      player: { level: 1, xp: 0, shards: 0, up: { hp: 0, dmg: 0, might: 0, army: 0 }, deaths: 0, kills: 0, binds: 0 },
      targetId: null,
      flags: {},
      chronicle: [],
      echoesTaken: [],
      ended: null,
    };
    FORTRESSES.forEach((f, fi) => {
      const F = this.s.forts[f.id] = { id: f.id, owner: 'enemy', overlord: null, warlords: [], captains: [], defences: {}, locked: !!f.final };
      const base = 3 + fi * 3;
      F.overlord = this.gen(f.tribe, 'overlord', f.id, base + ri(8, 10)).id;
      for (let i = 0; i < 3; i++) F.warlords.push(this.gen(f.tribe, 'warlord', f.id, base + ri(4, 7)).id);
      const n = f.final ? 6 : 5;
      for (let i = 0; i < n; i++) F.captains.push(this.gen(i % 3 === 2 ? pick(Object.keys(TRIBES)) : f.tribe, 'captain', f.id, base + ri(0, 3)).id);
      this.assignDefences(f.id);
    });
    // the final overlord is the Viceroy's champion; the Viceroy himself is a set piece at the end
    const cit = this.s.forts.citadel;
    const champ = this.s.captains[cit.overlord];
    champ.name = 'Casimir'; champ.epithet = 'Oran-Teld, Viceroy of Qareth'; champ.viceroy = true;
    champ.traits = ['veil', 'counterproof', 'unbreakable', 'executeproof', 'heavyweak'];
    champ.level = 26;
    this.save();
  }
  save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.s)); } catch (e) { /* private mode: the run just won't persist */ } }
  load() {
    try { const t = localStorage.getItem(SAVE_KEY); if (!t) return false; const s = JSON.parse(t); if (!s || s.v !== 1) return false; this.s = s; return true; }
    catch (e) { return false; }
  }
  static hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }
  static wipe() { try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }

  // ------------------------------------------------------------ captains
  gen(tribe, rank, fort, level) {
    const id = 'c' + (this.s.nextId++);
    const np = NAME_PARTS[tribe];
    const used = new Set(Object.values(this.s.captains).map(c => c.name));
    let name = pick(np.first), guard = 0;
    while (used.has(name) && guard++ < 20) name = pick(np.first);
    const c = {
      id, tribe, rank, fort, level: Math.max(1, level),
      name, epithet: pick(np.epi),
      traits: [], known: [],
      alive: true, side: 'enemy', role: null,
      scars: { burn: 0, slash: 0 },
      mem: { killedPlayer: 0, survived: 0, burned: 0, fled: 0, met: 0, shamed: 0, freed: 0, promoted: 0 },
      lastPlace: null,
      history: [],
      look: { helm: ri(0, 3), cloak: Math.random() < 0.6, size: rnd(1.05, 1.22), shoulder: ri(0, 2) },
      station: null,
    };
    this.rollTraits(c, rank === 'overlord' ? 3 : rank === 'warlord' ? 3 : 2, rank === 'overlord' ? 1 : rank === 'warlord' ? 1 : ri(1, 2));
    c.history.push({ t: this.s.time, text: `Rose to ${rank} of ${fortName(fort)}.` });
    this.s.captains[id] = c;
    return c;
  }
  rollTraits(c, nStr, nWeak) {
    const bias = TRIBES[c.tribe].traitBias;
    const has = k => c.traits.includes(k) || (TRAIT_CLASH[k] && c.traits.includes(TRAIT_CLASH[k]));
    let guard = 0;
    while (c.traits.filter(k => TRAITS[k].kind === 'str').length < nStr && guard++ < 50) {
      const pool = Math.random() < 0.55 ? bias.filter(k => TRAITS[k].kind === 'str') : STRENGTHS;
      const k = pick(pool); if (!has(k)) c.traits.push(k);
    }
    guard = 0;
    while (c.traits.filter(k => TRAITS[k].kind === 'weak').length < nWeak && guard++ < 50) {
      const pool = Math.random() < 0.4 ? bias.filter(k => TRAITS[k].kind === 'weak') : WEAKNESSES;
      if (!pool.length) continue;
      const k = pick(pool); if (!has(k)) c.traits.push(k);
    }
  }
  addTrait(c, k) {
    const clash = TRAIT_CLASH[k];
    if (clash) c.traits = c.traits.filter(t => t !== clash), c.known = c.known.filter(t => t !== clash);
    if (!c.traits.includes(k)) c.traits.push(k);
    if (!c.known.includes(k)) c.known.push(k);
  }
  get(id) { return this.s.captains[id]; }
  full(c) { return `${c.name} ${c.epithet}`; }
  has(c, k) { return c && c.traits.includes(k); }
  hp(c) { return Math.round(110 + c.level * 26 * (c.rank === 'overlord' ? 1.5 : c.rank === 'warlord' ? 1.2 : 1)); }
  dmg(c) { return 7 + c.level * 1.15 * (c.rank === 'overlord' ? 1.2 : 1); }

  log(text) { this.s.chronicle.unshift({ t: this.s.time, text }); if (this.s.chronicle.length > 60) this.s.chronicle.length = 60; }
  hist(c, text) { c.history.unshift({ t: this.s.time, text }); if (c.history.length > 14) c.history.length = 14; }

  // ------------------------------------------------------------ hierarchy queries
  fort(id) { return this.s.forts[id]; }
  enemyCaptainsOf(fid) {
    const F = this.s.forts[fid];
    return [F.overlord, ...F.warlords, ...F.captains].filter(Boolean).map(id => this.s.captains[id]).filter(c => c && c.alive);
  }
  allEnemyCaptains() { return Object.values(this.s.captains).filter(c => c.alive && (c.side === 'enemy' || c.role === 'spy')); }
  army() { return Object.values(this.s.captains).filter(c => c.alive && c.side === 'ally'); }
  fieldCaptains() { // captains who roam the Belt and can be met outside a siege: captains and warlords of enemy-held forts
    const out = [];
    for (const F of Object.values(this.s.forts)) {
      if (F.owner !== 'enemy' || F.locked) continue;
      for (const id of [...F.warlords, ...F.captains]) { const c = this.s.captains[id]; if (c && c.alive && c.side === 'enemy') out.push(c); }
    }
    return out;
  }
  removeFromFort(c) {
    const F = this.s.forts[c.fort]; if (!F) return;
    if (F.overlord === c.id) F.overlord = null;
    F.warlords = F.warlords.filter(x => x !== c.id);
    F.captains = F.captains.filter(x => x !== c.id);
    for (const k of Object.keys(F.defences)) if (k === c.id) delete F.defences[k];
  }
  assignDefences(fid) {
    const F = this.s.forts[fid];
    const keys = Object.keys(DEFENCES);
    const taken = new Set(Object.values(F.defences));
    for (const w of F.warlords) {
      if (F.defences[w]) continue;
      const free = keys.filter(k => !taken.has(k));
      if (!free.length) break;
      const k = pick(free); F.defences[w] = k; taken.add(k);
    }
  }
  activeDefences(fid) {
    const F = this.s.forts[fid]; const out = [];
    for (const [wid, k] of Object.entries(F.defences)) {
      const w = this.s.captains[wid];
      if (w && w.alive && w.role !== 'spy' && F.warlords.includes(wid)) out.push({ key: k, warlord: w });
    }
    return out;
  }

  // fill empty posts from below; brand-new captains rise from the ranks
  fillVacancies(fid, events) {
    const F = this.s.forts[fid];
    if (F.owner !== 'enemy') return;
    const tribe = FORTRESSES.find(f => f.id === fid).tribe;
    const best = arr => arr.map(id => this.s.captains[id]).filter(c => c && c.alive).sort((a, b) => b.level - a.level)[0];
    if (!F.overlord) {
      const w = best(F.warlords.filter(id => this.s.captains[id].role !== 'spy')) || best(F.warlords);
      if (w) {
        F.warlords = F.warlords.filter(x => x !== w.id); delete F.defences[w.id];
        F.overlord = w.id; w.rank = 'overlord'; w.level += 2; w.mem.promoted++;
        this.hist(w, `Seized the Overlord's seat at ${fortName(fid)}.`);
        events.push(`${this.full(w)} is now Overlord of ${fortName(fid)}.`);
        if (w.role === 'spy') events.push(`Your spy ${w.name} now rules ${fortName(fid)} from the inside.`);
      } else {
        const c = this.gen(tribe, 'overlord', fid, 10 + FORTRESSES.findIndex(f => f.id === fid) * 3);
        F.overlord = c.id; events.push(`${this.full(c)} arrives to take command of ${fortName(fid)}.`);
      }
    }
    while (F.warlords.length < MAX_WARLORDS) {
      const c = best(F.captains);
      if (c && Math.random() < 0.8) {
        F.captains = F.captains.filter(x => x !== c.id);
        F.warlords.push(c.id); c.rank = 'warlord'; c.level += 2; c.mem.promoted++;
        this.hist(c, `Promoted to Warlord of ${fortName(fid)}.`);
        events.push(`${this.full(c)} was raised to Warlord of ${fortName(fid)}.`);
      } else {
        const n = this.gen(tribe, 'warlord', fid, 8 + FORTRESSES.findIndex(f => f.id === fid) * 3);
        F.warlords.push(n.id); events.push(`${this.full(n)} was sent to ${fortName(fid)} as a Warlord.`);
      }
    }
    let tries = 0;
    while (F.captains.length < MAX_CAPTAINS - 1 && tries++ < 3 && Math.random() < 0.6) {
      const n = this.gen(Math.random() < 0.7 ? tribe : pick(Object.keys(TRIBES)), 'captain', fid, 3 + FORTRESSES.findIndex(f => f.id === fid) * 3 + ri(0, 3));
      F.captains.push(n.id);
      events.push(`${this.full(n)} fought their way up from the ranks to captain.`);
    }
  }

  // ------------------------------------------------------------ the world turns while the player is dead / resting
  worldTurn(intensity = 1) {
    const ev = [];
    this.s.time++;
    const enemyForts = Object.values(this.s.forts).filter(F => F.owner === 'enemy');
    const n = ri(1, 2) + (intensity > 1 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const F = pick(enemyForts); if (!F) break;
      const caps = F.captains.map(id => this.s.captains[id]).filter(c => c && c.alive);
      const roll = Math.random();
      if (roll < 0.35 && caps.length >= 2) {
        // a duel for status
        const [a, b] = shuffle(caps.slice()).slice(0, 2);
        const pa = a.level + rnd(-3, 3), pb = b.level + rnd(-3, 3);
        const [w, l] = pa >= pb ? [a, b] : [b, a];
        w.level += 1;
        if (Math.random() < 0.5 && l.role !== 'spy') {
          l.alive = false; this.removeFromFort(l); this.hist(l, `Killed in a duel by ${w.name}.`);
          ev.push(`${this.full(w)} killed ${this.full(l)} in a duel at ${fortName(F.id)}.`);
          if (this.s.targetId === l.id) this.s.targetId = null;
        } else {
          l.mem.shamed++; this.hist(l, `Lost a duel to ${w.name}.`);
          ev.push(`${this.full(w)} beat ${this.full(l)} in a duel and took their standing.`);
        }
        this.hist(w, `Won a duel against ${l.name}.`);
      } else if (roll < 0.6) {
        // a trial: someone gains power
        const c = pick([...caps, ...F.warlords.map(id => this.s.captains[id]).filter(Boolean)]);
        if (c) { c.level += ri(1, 2); this.hist(c, 'Passed a trial of the glass and grew stronger.'); ev.push(`${this.full(c)} passed a glass-trial and grew stronger.`); }
      } else if (roll < 0.8 && F.warlords.length && caps.length) {
        // a challenge for a warlord's seat
        const c = caps.sort((x, y) => y.level - x.level)[0];
        const w = this.s.captains[pick(F.warlords)];
        if (c && w && c.role !== 'spy' && w.role !== 'spy' && c.level + rnd(-2, 4) > w.level) {
          w.alive = false; this.removeFromFort(w);
          F.captains = F.captains.filter(x => x !== c.id); F.warlords.push(c.id); c.rank = 'warlord'; c.level += 2; c.mem.promoted++;
          this.hist(c, `Killed Warlord ${w.name} and took the seat.`);
          ev.push(`${this.full(c)} murdered Warlord ${w.name} and took their seat at ${fortName(F.id)}.`);
          if (this.s.targetId === w.id) this.s.targetId = null;
        } else if (c && w) {
          ev.push(`${this.full(c)} challenged Warlord ${w.name} and backed down at the last moment.`);
        }
      } else {
        const fi = FORTRESSES.findIndex(f => f.id === F.id);
        if (F.captains.length < MAX_CAPTAINS) {
          const tribe = Math.random() < 0.7 ? FORTRESSES[fi].tribe : pick(Object.keys(TRIBES));
          const c = this.gen(tribe, 'captain', F.id, 3 + fi * 3 + ri(0, 3) + Math.floor(this.s.player.level / 3));
          F.captains.push(c.id);
          ev.push(`A new captain, ${this.full(c)}, rose at ${fortName(F.id)}.`);
        }
      }
    }
    // spies may be found out
    for (const c of Object.values(this.s.captains)) {
      if (c.alive && c.role === 'spy' && Math.random() < 0.06) {
        c.alive = false; this.removeFromFort(c); this.hist(c, 'Unmasked as a Vel spy and executed.');
        ev.push(`Your spy ${this.full(c)} was unmasked at ${fortName(c.fort)} and executed.`);
      }
    }
    for (const F of enemyForts) this.fillVacancies(F.id, ev);
    ev.forEach(e => this.log(e));
    this.save();
    return ev;
  }

  // ------------------------------------------------------------ outcomes
  playerDied(killer, place) {
    const ev = [];
    this.s.player.deaths++;
    if (killer && killer.side === 'enemy' && killer.alive) {
      killer.mem.killedPlayer++; killer.level += 2; killer.lastPlace = place;
      this.hist(killer, `Killed Sorin Vel at ${place}.`);
      ev.push(`${this.full(killer)} killed you at ${place} and grew in power.`);
      if (killer.rank === 'captain' && Math.random() < 0.65) {
        const F = this.s.forts[killer.fort];
        if (F.warlords.length >= MAX_WARLORDS) {
          // push the weakest warlord down
          const weakest = F.warlords.map(id => this.s.captains[id]).filter(w => w.role !== 'spy').sort((a, b) => a.level - b.level)[0];
          if (weakest) { F.warlords = F.warlords.filter(x => x !== weakest.id); delete F.defences[weakest.id]; F.captains.push(weakest.id); weakest.rank = 'captain'; weakest.mem.shamed++; this.hist(weakest, `Lost their seat to ${killer.name}.`); }
        }
        if (F.warlords.length < MAX_WARLORDS) {
          F.captains = F.captains.filter(x => x !== killer.id); F.warlords.push(killer.id); killer.rank = 'warlord'; killer.mem.promoted++;
          this.hist(killer, 'Promoted to Warlord for killing Vel.');
          ev.push(`For killing you, ${killer.name} was promoted to Warlord.`);
        }
      }
    } else if (killer && killer.grunt) {
      // a nobody kills you: they become somebody
      const fids = Object.values(this.s.forts).filter(F => F.owner === 'enemy' && !F.locked).map(F => F.id);
      const fid = fids.includes(killer.fort) ? killer.fort : pick(fids);
      if (fid) {
        const F = this.s.forts[fid];
        const c = this.gen(killer.tribe || FORTRESSES.find(f => f.id === fid).tribe, 'captain', fid, 3 + FORTRESSES.findIndex(f => f.id === fid) * 3 + ri(1, 3));
        c.mem.killedPlayer = 1; c.lastPlace = place; c.history = [{ t: this.s.time, text: `A nameless soldier who killed Sorin Vel at ${place}. Promoted to captain for it.` }];
        if (F.captains.length >= MAX_CAPTAINS) { const old = this.s.captains[F.captains.shift()]; if (old) { old.alive = false; } }
        F.captains.push(c.id);
        ev.push(`The soldier who killed you at ${place} was made a captain: ${this.full(c)}.`);
      }
    }
    ev.push(...this.worldTurn(2));
    ev.forEach(e => { if (!this.s.chronicle.find(x => x.text === e)) this.log(e); });
    this.save();
    return ev;
  }

  // how: 'kill' | 'execute' | 'fire' | 'fled' | 'bind' | 'shame'
  captainDefeated(c, how, place) {
    const ev = [];
    c.lastPlace = place;
    if (how === 'bind') {
      this.removeFromFort(c);
      c.side = 'ally'; c.role = 'reserve'; c.rank = 'follower';
      c.known = c.traits.slice();
      this.hist(c, `Bound to House Vel at ${place}.`);
      this.s.player.binds++;
      if (this.s.targetId === c.id) this.s.targetId = null;
      ev.push(`${this.full(c)} now serves House Vel.`);
    } else if (how === 'fled') {
      c.mem.fled++; this.hist(c, `Fled from Sorin Vel at ${place}.`);
      ev.push(`${c.name} escaped.`);
    } else {
      // cheating death: executions and fire are much harder to survive
      const chance = how === 'execute' ? 0.05 : how === 'fire' ? 0.3 : 0.35;
      if (c.rank !== 'overlord' && !c.viceroy && Math.random() < chance) {
        c.mem.survived++;
        if (how === 'fire') { c.scars.burn++; c.mem.burned++; this.addTrait(c, 'fireproof'); this.hist(c, `Burned by Sorin Vel at ${place}, and lived. No longer fears fire.`); }
        else { c.scars.slash++; this.hist(c, `Cut down by Sorin Vel at ${place}, and crawled away.`); if (Math.random() < 0.5) this.addTrait(c, pick(['berserk', 'regen', 'counterproof', 'hunter'])); }
        c.level += 1;
        c.surviveHidden = true; // the player is not told
      } else {
        c.alive = false; this.removeFromFort(c);
        this.hist(c, `Killed by Sorin Vel at ${place}${how === 'execute' ? ' (executed)' : how === 'fire' ? ' (burned)' : ''}.`);
        ev.push(`${this.full(c)} is dead.`);
      }
      if (this.s.targetId === c.id) this.s.targetId = null;
      this.s.player.kills++;
    }
    ev.forEach(e => this.log(e));
    this.save();
    return ev;
  }

  revealTrait(c) {
    const unknown = c.traits.filter(k => !c.known.includes(k));
    if (!unknown.length) return null;
    // weaknesses are the most useful thing to learn, so they come out first half the time
    const weak = unknown.filter(k => TRAITS[k].kind === 'weak');
    const k = weak.length && Math.random() < 0.5 ? pick(weak) : pick(unknown);
    c.known.push(k); this.save(); return k;
  }
  revealAll(c) { c.known = c.traits.slice(); this.save(); }

  // intel from an echo: favour the target, then warlords, then anyone with secrets left
  intelTarget() {
    const t = this.s.targetId && this.s.captains[this.s.targetId];
    if (t && t.alive && t.traits.some(k => !t.known.includes(k))) return t;
    const pool = this.allEnemyCaptains().filter(c => c.side === 'enemy' && c.traits.some(k => !c.known.includes(k)));
    pool.sort((a, b) => (b.rank === 'warlord') - (a.rank === 'warlord') || Math.random() - 0.5);
    return pool[0] || null;
  }

  // a fresh taunt, built from what this captain remembers about you
  tauntFor(c, TAUNTS) {
    const fill = s => s.replace('{place}', c.lastPlace || pick(PLACES));
    c.mem.met++;
    if (c.mem.freed) return fill(pick(TAUNTS.freedFromBind));
    if (c.surviveHidden && c.mem.burned) return fill(pick(TAUNTS.survivedFire));
    if (c.surviveHidden) return fill(pick(TAUNTS.survivedKill));
    if (c.mem.killedPlayer) return fill(pick(TAUNTS.killedYou));
    if (c.mem.fled) return fill(pick(TAUNTS.fled));
    if (c.mem.shamed) return fill(pick(TAUNTS.shamed));
    if (c.mem.promoted && c.rank === 'warlord') return fill(pick(TAUNTS.promoted));
    return fill(pick(TAUNTS.first));
  }

  // ------------------------------------------------------------ army
  setRole(c, role, fid) {
    if (role === 'spy') {
      const F = this.s.forts[fid];
      if (!F || F.owner !== 'enemy' || F.captains.length >= MAX_CAPTAINS) return false;
      c.role = 'spy'; c.fort = fid; c.rank = 'captain'; F.captains.push(c.id);
      this.hist(c, `Sent into ${fortName(fid)} as a spy.`);
    } else {
      if (c.role === 'spy') this.removeFromFort(c);
      c.role = role; c.rank = 'follower';
    }
    this.save(); return true;
  }
  bodyguards() { return this.army().filter(c => c.role === 'bodyguard'); }
  siegeForce() { return this.army().filter(c => c.role === 'reserve' || c.role === 'bodyguard').sort((a, b) => b.level - a.level).slice(0, 3 + this.s.player.up.army); }
  spiesIn(fid) { const F = this.s.forts[fid]; return [F.overlord, ...F.warlords, ...F.captains].map(id => this.s.captains[id]).filter(c => c && c.alive && c.role === 'spy'); }

  captureFort(fid, newOverlord) {
    const F = this.s.forts[fid];
    for (const c of this.enemyCaptainsOf(fid)) {
      if (c.role === 'spy') { c.side = 'ally'; c.role = 'reserve'; c.rank = 'follower'; this.hist(c, `Threw open ${fortName(fid)} to House Vel.`); }
      else { c.alive = false; this.hist(c, `Fell with ${fortName(fid)}.`); }
    }
    F.owner = 'player'; F.overlord = newOverlord ? newOverlord.id : null; F.warlords = []; F.captains = []; F.defences = {};
    if (newOverlord) { newOverlord.role = 'overlord'; newOverlord.fort = fid; this.hist(newOverlord, `Named Overlord of ${fortName(fid)} for House Vel.`); }
    this.s.flags['win_' + fid] = true;
    const others = FORTRESSES.filter(f => !f.final).every(f => this.s.forts[f.id].owner === 'player');
    if (others && this.s.forts.citadel.locked) { this.s.forts.citadel.locked = false; this.s.flags.citadelOpen = true; }
    this.log(`House Vel took ${fortName(fid)}.`);
    this.save();
  }

  gainXP(n) {
    const p = this.s.player; p.xp += n;
    let up = false;
    while (p.xp >= xpFor(p.level)) { p.xp -= xpFor(p.level); p.level++; up = true; }
    return up;
  }
}

export const xpFor = lv => 120 + lv * 90;
export const fortName = id => (FORTRESSES.find(f => f.id === id) || { name: '—' }).name;
export { rnd, ri, pick };
