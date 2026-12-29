// Run from the repo root:  node --test _tools/tests/carryover/core.test.js
const test = require('node:test'), assert = require('node:assert/strict');
const C = require('../../../play/carryover/js/core.js');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);
const W = (start, ex) => ({ id: C.uid(), start: start + 'T18:00:00', name: 'W', ex: ex.map(([name, ...sets]) => ({ name, notes: '', sets: sets.map(([w, r, tag]) => ({ w, r, tag })) })) });
const item = (name, n, o = {}) => ({ id: o.id || C.uid(), name, kind: 'exercise', muscles: [], unit: 'sets', reps: '', targets: [{ from: '2026-11-30', n }], end: null, ...o });
const st = o => Object.assign(C.blankState(), o);
const lines = (t, s = C.blankState()) => C.readList(t, s).items.map(i => [i.name, i.kind, i.n, i.unit, i.reps]);

test('Strong: comma layout without units, asks for one', () => {
  const f = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n' +
    '2024-01-22 12:28:00,"Push, heavy",1h 9m,Bench Press (Barbell),W,95,10,0,0,,,\n2024-01-22 12:28:00,"Push, heavy",1h 9m,Bench Press (Barbell),1,185,8,0,0,"say ""hi""",felt ok,8.5\n2024-01-22 12:28:00,"Push, heavy",1h 9m,Bench Press (Barbell),Rest Timer,0,0,0,120,,,\n';
  const r = C.readStrong(f, 'lb'); assert.equal(r.needsUnit, true); assert.equal(r.workouts.length, 1);
  const w = r.workouts[0]; assert.equal(w.name, 'Push, heavy'); assert.equal(w.min, 69); assert.equal(w.notes, 'felt ok');
  assert.equal(w.ex[0].sets.length, 2); assert.equal(w.ex[0].sets[0].tag, 'W'); near(w.ex[0].sets[1].w, 185 * C.LB); assert.equal(w.ex[0].notes, 'say "hi"');
});
test('Strong: quoted semicolon layout in kg ignores the assumed unit', () => {
  const f = '\uFEFF"Workout #";"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight (kg)";"Reps";"RPE";"Distance (meters)";"Seconds";"Notes";"Workout Notes"\r\n"1";"2026-07-27 06:52:00";"Upper";"3480";"Squat (Barbell)";"1";"100.5";"5";"";"";"";"";""\r\n';
  const r = C.readStrong(f, 'lb'); assert.equal(r.needsUnit, false); assert.equal(r.workouts[0].min, 58); assert.equal(r.workouts[0].ex[0].sets[0].w, 100.5);
});
test('Strong: per-row unit layout', () => {
  const f = 'Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps;RPE;Distance;Distance Unit;Seconds;Notes;Workout Notes;Workout Duration\n2021-01-02 10:00:00;A;Running;1;0;lbs;0;;2;mi;900;;;58m\n2021-01-02 10:00:00;A;Curl;1;50;lbs;10;;;;0;;;58m\n';
  const w = C.readStrong(f, 'kg').workouts[0]; near(w.ex[0].sets[0].dist, 3218.688); near(w.ex[1].sets[0].w, 50 * C.LB);
});
test('Strong: other files are refused', () => assert.throws(() => C.readStrong('a,b\n1,2', 'lb'), /Strong/));
test('CSV export reads back the same, and importing twice adds nothing', () => {
  const s = st({ workouts: [W('2026-12-01', [['Bench Press (Barbell)', [185 * C.LB, 8, ''], [45 * C.LB, 10, 'W']]])] }); s.workouts[0].notes = 'a, "b"\nc';
  const r = C.readStrong(C.writeCSV(s), 'kg'); near(r.workouts[0].ex[0].sets[0].w, 185 * C.LB, 1e-3); assert.equal(r.workouts[0].notes, 'a, "b"\nc');
  assert.deepEqual([C.mergeWorkouts(s.workouts, r.workouts).added, C.mergeWorkouts(s.workouts, r.workouts).skipped], [0, 1]);
});
test('backup round trip, bad files refused, unsafe fields dropped', () => {
  const s = st({ workouts: [W('2026-12-01', [['Squat (Barbell)', [100, 5, 'D']]])], plan: [item('Squat (Barbell)', 6)] }); s.ticks = [{ item: s.plan[0].id, date: '2026-12-01' }];
  const back = C.cleanState(JSON.parse(JSON.stringify(s))); assert.deepEqual(back.plan, s.plan); assert.deepEqual(back.ticks, s.ticks); assert.deepEqual(back.workouts[0].ex, s.workouts[0].ex);
  assert.throws(() => C.cleanState({ hello: 1 }));
  const evil = C.cleanState({ workouts: [{ id: '"><img>', start: '2026-12-01T10:00:00', ex: [{ name: 'x', sets: [{ w: '<b>', r: 5 }] }] }] }); assert.match(evil.workouts[0].id, /^[\w-]+$/); assert.equal(evil.workouts[0].ex[0].sets[0].w, undefined);
  const m = C.mergeState(s, back); assert.equal(m.added, 0); assert.equal(m.state.plan.length, 1); assert.equal(m.state.ticks.length, 1);
});
test('pasted list: common ways of writing it', () => {
  assert.deepEqual(lines('Push day:\n- [ ] Bench press 4x8-12\n* OHP - 3 sets of 5\n1. Pull-ups 3 x AMRAP\nCalves: 12 sets\nDeadlifts once a week\nStretching\nMonday\nRDL 3x8 @ 185 lbs\nCable lateral raise 4 sets'), [
    ['Bench Press (Barbell)', 'exercise', 4, 'sets', '8-12'], ['Overhead Press (Barbell)', 'exercise', 3, 'sets', '5'], ['Pull Up', 'exercise', 3, 'sets', 'AMRAP'],
    ['Calves', 'muscle', 12, 'sets', ''], ['Deadlift (Barbell)', 'exercise', 1, 'days', ''], ['Stretching', 'tick', 1, 'days', ''], ['Romanian Deadlift (Barbell)', 'exercise', 3, 'sets', '8'], ['Lateral Raise (Cable)', 'exercise', 4, 'sets', '']]);
});
test('pasted list: one comma line, spreadsheet cells, repeats added up, names with brackets', () => {
  assert.deepEqual(lines('Bench Press, 4x8, squat 3x5, abs').map(x => x.slice(0, 3)), [['Bench Press (Barbell)', 'exercise', 4], ['Squat (Barbell)', 'exercise', 3], ['Abs', 'muscle', 10]]);
  assert.deepEqual(lines('Leg Press\t4\t10'), [['Leg Press', 'exercise', 4, 'sets', '10']]);
  assert.deepEqual(lines('Bench 3x8\nBench 4x5').map(x => x[2]), [7]);
  assert.deepEqual(lines('Bench Press (Dumbbell) 3x10').map(x => x[0]), ['Bench Press (Dumbbell)']);
  assert.deepEqual(lines('Back 3x/week').map(x => x.slice(1, 4)), [['muscle', 3, 'days']]);
  assert.deepEqual(lines('Zercher thing 3x10').map(x => x.slice(0, 3)), [['Zercher thing', 'exercise', 3]]);
});
test('pasted list: copying the plan and pasting it back is lossless', () => {
  const src = 'Bench Press (Barbell): 4 sets of 8-12\nCalves: 12 sets\nDeadlift (Barbell): once a week\nBack: 3 times a week', p = C.readList(src, C.blankState()).items; assert.equal(C.writeList(p), src);
});
test('pasted list prefers the version you already log', () => {
  const s = st({ workouts: [W('2026-12-01', [['Bench Press (Dumbbell)', [30, 8]]])] }); assert.equal(lines('bench press 3x8', s)[0][0], 'Bench Press (Dumbbell)');
});
test('muscle rules', () => {
  const p = n => C.musclesOf(n, {}).p.join();
  for (const [n, m] of [['Seated Leg Curl (Machine)', 'hamstrings'], ['Bicep Curl (Cable)', 'biceps'], ['Seated Row (Cable)', 'back'], ['Triceps Extension (Cable)', 'triceps'], ['Leg Extension (Machine)', 'quads'], ['Running', ''], ['Walking Lunge (Dumbbell)', 'quads,glutes'], ['Upright Row (Barbell)', 'shoulders,traps'], ['Calf Press on Leg Press', 'calves'], ['Reverse Fly (Machine)', 'shoulders'], ['Bench Press - Close Grip (Barbell)', 'triceps'], ['Back Extension', 'lower back'], ['Lat Pulldown - Wide Grip (Cable)', 'back'], ['Chest Supported Row (Machine)', 'back'], ['Split Jerk (Barbell)', 'shoulders'], ['Single Leg Bridge', 'glutes'], ['Step-up', 'quads,glutes'], ['Cable Twist', 'abs'], ['Box Jump', ''], ['Rowing (Machine)', ''], ["Farmer's Walk (Dumbbell)", 'forearms,traps'], ['Lat Pulldown (Cable)', 'back']]) assert.equal(p(n), m, n);
  const EX = require('../../../play/carryover/js/exercises.js'); for (const n of EX.NAMES) assert.ok(C.musclesOf(n).p.length || C.musclesOf(n).cardio || C.musclesOf(n).small, n);
  for (const k of ['STRENGTHEN', 'SUPPORT']) for (const m of EX.MUSCLES) { assert.ok(EX[k][m].length, k + m); for (const [n] of EX[k][m]) { assert.ok(EX.NAMES.includes(n), n); if (k === 'STRENGTHEN') assert.ok(C.musclesOf(n).p.includes(m), `${n} trains ${m}`); } }
});
test('Epley', () => { assert.equal(C.epley(100, 1), 100); near(C.epley(90, 10), 120); assert.equal(C.epley(100, 11), null); });
test('lb and kg convert cleanly', () => { for (const v of [45, 137.5, 185, 226.25]) assert.equal(C.fromKg(C.toKg(v, 'lb'), 'lb'), v); assert.equal(C.fromKg(83.91, 'lb'), 185); });

const BP = 'Bench Press (Barbell)', sets = n => Array.from({ length: n }, () => [80, 8]);
test('carry-over: shortfall rolls on, is capped, and clears when done', () => {
  const s = st({ plan: [item(BP, 10)], workouts: [W('2026-12-01', [[BP, ...sets(7)]]), W('2026-12-15', [[BP, ...sets(15)]])] });
  const at = d => { const p = C.planWeek(s, d)[0]; return [p.target, p.carry, p.done]; };
  assert.deepEqual(at('2026-12-02'), [10, 0, 7]); assert.deepEqual(at('2026-12-07'), [10, 3, 0]); assert.deepEqual(at('2026-12-16'), [10, 5, 15]); assert.deepEqual(at('2026-12-21'), [10, 0, 0]);
  s.settings.carryCap = 0; assert.deepEqual(at('2026-12-07'), [10, 0, 0]);
});
test('carry-over: extra sets are not banked, tick items carry one, warm-ups do not count', () => {
  const t = item('Stretch', 1, { kind: 'tick', unit: 'days' });
  const s = st({ plan: [item(BP, 4), t], workouts: [W('2026-12-01', [[BP, ...sets(9), [40, 10, 'W']]])] });
  assert.equal(C.planWeek(s, '2026-12-01')[0].done, 9); assert.deepEqual(C.planWeek(s, '2026-12-08').map(p => p.carry), [0, 1]);
  assert.equal(C.planWeek(s, '2026-12-30')[1].carry, 1); s.ticks.push({ item: t.id, date: '2026-12-02' }); assert.equal(C.planWeek(s, '2026-12-08')[1].carry, 0);
});
test('carry-over: a new target leaves earlier weeks alone; ended items disappear', () => {
  const i = item(BP, 10); i.targets.push({ from: '2026-12-07', n: 4 }); const s = st({ plan: [i] });
  assert.equal(C.planWeek(s, '2026-12-01')[0].target, 10); assert.deepEqual([C.planWeek(s, '2026-12-08')[0].target, C.planWeek(s, '2026-12-08')[0].carry], [4, 5]);
  i.end = '2026-12-14'; assert.equal(C.planWeek(s, '2026-12-13').length, 1); assert.equal(C.planWeek(s, '2026-12-14').length, 0);
});
test('carry-over: an item added on Saturday owes two days, not a week', () => {
  const i = item(BP, 14); i.targets[0].from = '2026-12-05'; const s = st({ plan: [i] });
  assert.equal(C.planWeek(s, '2026-12-05')[0].target, 14); assert.equal(C.planWeek(s, '2026-12-07')[0].carry, 4); assert.equal(C.planWeek(s, '2026-12-14')[0].carry, 7);
});
test('muscle items count half for secondary muscles', () => {
  const s = st({ plan: [item('Triceps', 10, { kind: 'muscle', muscles: ['triceps'] })], workouts: [W('2026-12-01', [[BP, ...sets(4)], ['Triceps Pushdown (Cable)', ...sets(3)]])] }); assert.equal(C.planWeek(s, '2026-12-02')[0].done, 5);
});
test('weeks survive daylight saving and either start day', () => {
  assert.equal(C.weekOf('2026-11-01', 1), '2026-10-26'); assert.equal(C.weekOf('2026-11-01', 0), '2026-11-01'); assert.equal(C.nextWeek('2026-10-26'), '2026-11-02'); assert.equal(C.nextWeek('2026-03-02'), '2026-03-09');
});
test('balance: proportional lifter is balanced; one boosted lift stands out', () => {
  const mk = k => st({ settings: { ...C.blankState().settings, reference: 'men' }, workouts: [W('2026-12-01', [[BP, [206 * k, 1]], ['Squat (Barbell)', [251, 1]], ['Deadlift (Barbell)', [301, 1]], ['Overhead Press (Barbell)', [122, 1]], ['Bent Over Row (Barbell)', [184, 1]]])] });
  for (const l of C.balance(mk(1), '2026-12-02').lifts) near(l.dev, 0); const b = C.balance(mk(1.2), '2026-12-02').lifts[0]; assert.equal(b.id, 'bench'); near(b.dev, 1.2 ** 0.8 - 1);
  assert.equal(C.muscleReport(mk(1.2), '2026-12-02').find(m => m.muscle === 'chest').status, 'strong');
  assert.equal(C.balance(st({}), '2026-12-02').lifts.length, 0);
});
test('trend recovers a known slope; noise reads as flat', () => {
  const pt = (d, e1) => ({ date: C.dayKey(C.addDays(new Date(2026, 9, 1), d)), e1 });
  const t = C.trendOf([0, 10, 20, 30, 40].map(d => pt(d, 100 + d * 0.1))); near(t.slope, 3000 * 0.1 / 102, 1e-6); assert.equal(t.dir, 'up');
  assert.equal(C.trendOf([0, 10, 20, 30, 40].map((d, i) => pt(d, 100 + (i % 2 ? 4 : -4)))).dir, 'flat'); assert.equal(C.trendOf([pt(0, 1), pt(1, 2)]), null);
});
test('records skip the first session; plateau found', () => {
  const s = st({ workouts: [W('2026-10-01', [[BP, [100, 5]]]), W('2026-10-08', [[BP, [105, 5]]]), ...['2026-12-01', '2026-12-05', '2026-12-10', '2026-12-15'].map(d => W(d, [[BP, [100, 5]]]))] });
  assert.equal(C.records(s).length, 1); assert.equal(C.plateaus(s, '2026-12-16')[0].name, BP);
});
test('next load: add weight at the top of the range, else add a rep', () => {
  const s = st({ workouts: [W('2026-12-01', [[BP, [185 * C.LB, 10], [185 * C.LB, 10]]])] }); near(C.nextLoad(s, BP, '6-10').w, 190 * C.LB); near(C.nextLoad(s, BP, '8-12').w, 185 * C.LB);
});
test('suggestion stays within the session size and leads with unfinished work', () => {
  const s = st({ plan: [item(BP, 12), item('Squat (Barbell)', 4), item('Lat Pulldown (Cable)', 12)], workouts: [W('2026-12-07', [['Squat (Barbell)', ...sets(4)]])] }); s.settings.sessionSets = 6;
  const g = C.suggest(s, '2026-12-10'); assert.ok(g.reduce((n, x) => n + x.sets, 0) <= 6); assert.ok(!g.some(x => x.name === 'Squat (Barbell)' && !x.carry) || g[0].name !== 'Squat (Barbell)');
});
test('pull-ups use bodyweight when known', () => { assert.equal(C.loadOf('Pull Up', { w: 10 }, 80), 90); assert.equal(C.loadOf('Pull Up (Assisted)', { w: 20 }, 80), 60); assert.equal(C.loadOf('Pull Up', {}, null), null); });
test('planks count as sets though they have no reps; cardio never does', () => {
  const s = st({ plan: [item('Abs', 6, { kind: 'muscle', muscles: ['abs'] })], workouts: [{ id: 'a', start: '2026-12-01T10:00:00', name: 'W', ex: [{ name: 'Plank', sets: [{ sec: 60 }, { sec: 45 }] }, { name: 'Running', sets: [{ sec: 900, dist: 3000 }] }] }] });
  assert.equal(C.planWeek(s, '2026-12-02')[0].done, 2); const w = C.weeklySets(s, ['2026-11-30'])['2026-11-30']; assert.equal(w.sets, 2); assert.equal(w.vol, 0);
});
test('two back-dated sessions at the same time are both kept', () => {
  const a = W('2026-12-01', [[BP, [80, 5]]]), b = { ...W('2026-12-01', [['Squat (Barbell)', [80, 5]]]), name: 'Legs' };
  const m = C.mergeWorkouts([], [a, b]); assert.equal(m.added, 2); assert.equal(C.mergeWorkouts(m.workouts, [a, b]).added, 0);
});
test('data check finds unknown muscles, twin names and a typo; a clean log is clean', () => {
  const days = ['2026-10-01', '2026-10-08', '2026-10-15', '2026-10-22', '2026-10-29', '2026-11-05'], clean = st({ workouts: days.map((d, i) => W(d, [[BP, [80 + i, 8]]])) }); assert.deepEqual(C.checkData(clean), []);
  const s = st({ workouts: days.map((d, i) => W(d, [[BP, [i === 3 ? 180 : 80, 8]], ...(i === 5 ? [['Bench Press', [80, 8]], ['Mystery', [10, 8]]] : [])])) }), c = C.checkData(s);
  assert.deepEqual(c.map(x => x.type).sort(), ['high', 'muscles', 'twin']); assert.equal(c.find(x => x.type === 'high').date, days[3]); assert.equal(c.find(x => x.type === 'twin').into, BP);
  s.plan = [item('Bench Press', 4)]; C.renameExercise(s, 'Bench Press', BP); assert.equal(s.workouts[5].ex.length, 2); assert.equal(s.workouts[5].ex[0].sets.length, 2); assert.equal(s.plan[0].name, BP); assert.equal('was' in s.workouts[5].ex[0], false);
});
test('an old export is analysed from its last workout', () => {
  const s = st({ workouts: [W('2026-06-01', [[BP, [80, 8]]])] }); assert.equal(C.statsDay(s, '2026-12-26'), '2026-06-01'); assert.equal(C.statsDay(s, '2026-06-10'), '2026-06-10');
  near(C.nextLoad(s, BP, '6-10', '2026-12-26').w, 155 * C.LB);
});
test('repeats use workout names, or the latest sessions when names are generic', () => {
  const n = (d, name) => ({ ...W(d, [[BP, [80, 8]]]), name }); assert.deepEqual(C.repeats(st({ workouts: [n('2026-12-01', 'Push'), n('2026-12-03', 'Pull'), n('2026-12-08', 'Push'), n('2026-12-10', 'pull')] })).map(o => [o.w.start.slice(8, 10), o.n]), [['10', 2], ['08', 2]]);
  assert.equal(C.repeats(st({ workouts: [n('2026-12-01', 'Evening Workout'), n('2026-12-03', 'Evening Workout')] })).length, 2);
});
test('total strength: 100 at the median, all movements equal, percentile matches the table', () => {
  const s = st({ workouts: [W('2026-12-01', [[BP, [206 * C.LB, 1]], ['Squat (Barbell)', [251 * C.LB, 1]], ['Deadlift (Barbell)', [301 * C.LB, 1]], ['Overhead Press (Barbell)', [122 * C.LB, 1]], ['Bent Over Row (Barbell)', [184 * C.LB, 1]]])] }); s.settings.reference = 'men';
  near(C.totalStrength(s, '2026-12-02').score, 100, 1e-9); s.workouts[0].ex[0].sets[0].w *= 2; near(C.totalStrength(s, '2026-12-02').score, 100 * 2 ** 0.2, 1e-9);
  const EX = require('../../../play/carryover/js/exercises.js'), bench = EX.REFERENCE[0]; for (const [w, p] of [[135, 5], [180, 20], [225, 50], [265, 80], [310, 95]]) assert.equal(C.percentileOf(bench, 'men', 180 * C.LB, w * C.LB), p);
  near(C.medianFor(bench, 'men', 180 * C.LB), 225 * C.LB, 1e-9); assert.equal(C.percentileOf(bench, 'both', 80, 100), null);
});
test('strength history ignores lifts that come and go', () => {
  const five = [[BP, [100, 5]], ['Squat (Barbell)', [120, 5]], ['Deadlift (Barbell)', [150, 5]]], s = st({ workouts: [W('2025-01-05', five), W('2025-06-05', five), W('2025-12-05', [...five, ['Overhead Press (Barbell)', [150, 5]]])] }), h = C.strengthHistory(s, '2025-12-20');
  assert.ok(h.length > 5); for (const p of h) near(p.score, h[0].score, 1e-9);
});
test('a muscle is judged on strength, not on sets, and unmeasured muscles are not called weak', () => {
  const s = st({ workouts: [W('2026-06-01', [['Squat (Barbell)', [140, 1]], ['Deadlift (Barbell)', [110, 1]], ['Bent Over Row (Barbell)', [84, 1]]]), W('2026-12-01', [[BP, ...Array.from({ length: 12 }, () => [94, 1])]])] }); s.settings.reference = 'men'; const m = Object.fromEntries(C.muscleReport(s, '2026-12-02').map(x => [x.muscle, x]));
  assert.equal(m.quads.status, 'strong'); assert.equal(m.quads.sets, 0); assert.equal(m.hamstrings.status, 'behind'); assert.equal(m.calves.status, 'unrated');
});
test('trackers are ticks: no sets, never suggested, still a training day', () => {
  const s = st({ plan: [item('Legs', 6, { kind: 'muscle', muscles: ['quads', 'hamstrings', 'glutes'] }), item('Leg days', 2, { kind: 'muscle', muscles: ['quads'], unit: 'days' })], workouts: [W('2026-12-01', [['Leg tracker', [0, 1]]])] });
  assert.deepEqual(C.planWeek(s, '2026-12-02').map(p => p.done), [0, 1]); assert.equal(C.checkData(s).length, 0); assert.ok(!C.suggest(s, '2026-12-02').some(x => /tracker/i.test(x.name)));
});
test('paired dumbbells and swapped numbers are found and fixed', () => {
  const D = 'Bicep Curl (Dumbbell)', d = i => C.dayKey(C.addDays(new Date(2026, 0, 1), i * 7)), s = st({ workouts: Array.from({ length: 12 }, (_, i) => W(d(i), [[D, [i < 5 ? 70 : 35 + i % 2 * 2, 8]], ['Bent Over Row (Barbell)', [8 * C.LB, 145]]])) });
  const c = C.checkData(s); assert.deepEqual(c.map(x => x.type), ['double', 'swap']); assert.equal(c[0].sessions, 5); C.halve(s, D, c[0].date, c[0].before); C.fixSwapped(s, 'Bent Over Row (Barbell)');
  assert.equal(s.workouts[0].ex[0].sets[0].w, 35); assert.equal(s.workouts[6].ex[0].sets[0].w, 35); assert.equal(s.workouts[0].ex[1].sets[0].r, 8); near(s.workouts[0].ex[1].sets[0].w, 145 * C.LB); assert.deepEqual(C.checkData(s), []);
});
test("Today's sets count at once: unfinished workout, this week and suggestions", () => {
  const s = st({ workouts: [W('2026-12-01', [['Lat Pulldown (Cable)', [50, 10], [50, 10]]])] });
  const A = { id: 'live', start: '2026-12-16T18:00:00', name: 'x', notes: '', ex: [{ name: 'Lat Pulldown (Cable)', notes: '', sets: [{ tag: 'W', w: 20, r: 10, done: true }, ...[1, 2, 3, 4].map(() => ({ tag: '', w: 50, r: 10, done: true })), { tag: '', w: 50, r: 10 }] }, { name: 'Squat (Barbell)', notes: '', sets: [{ tag: '' }] }] };
  const l = C.withActive(s, A), day = '2026-12-16', back = x => C.muscleReport(x, day).find(r => r.muscle === 'back');
  assert.equal(s.workouts.length, 1); assert.equal(l.workouts.length, 2); assert.equal(l.workouts[1].ex.length, 1);
  assert.equal(back(s).today, 0); assert.equal(back(l).today, 4); assert.equal(back(l).week, 4);
  const want = x => C.suggest({ ...x, settings: { ...x.settings, sessionSets: 999, defaultSets: 4 } }, day).filter(o => o.muscles.includes('back')).length;
  assert.equal(want(s), 1); assert.equal(want(l), 0);
  l.plan = s.plan = [item('Lat Pulldown (Cable)', 6, { targets: [{ from: '2026-12-14', n: 6 }] })];
  assert.equal(C.planWeek(l, day)[0].done, 4); assert.equal(C.planWeek(s, day)[0].done, 0);
  assert.equal(C.withActive(s, null), s); assert.equal(C.withActive(s, { ...A, edit: true }), s);
});
test('Checked-off sets count as sets, never as strength', () => {
  const s = st({ workouts: [W('2026-12-01', [['Bench Press (Barbell)', [100, 5], [100, 5], [100, 5]]])] }), n = 'Bench Press (Barbell)', day = '2026-12-16';
  const h = { id: 'h', start: day + 'T10:00:00', name: 'x', min: null, notes: '', ex: [] }; s.workouts.push(h);
  assert.equal(C.usualSets(s, n), 3); C.checkOff(h, n, 4);
  assert.equal(C.hardSets(n, h.ex[0].sets), 4); assert.equal(C.volumeOf(h.ex[0].sets), 0);
  const chest = C.muscleReport(s, day).find(r => r.muscle === 'chest'); assert.equal(chest.today, 4);
  s.plan = [item(n, 6, { targets: [{ from: '2026-12-14', n: 6 }] })]; assert.equal(C.planWeek(s, day)[0].done, 4); assert.equal(C.records(s).length, 0);
  assert.ok(!C.suggest(s, day).some(x => x.name === n)); assert.ok(C.suggest(s, '2026-12-17').some(x => x.name === n));
  assert.equal(C.nextLoad(s, n, '5', '2027-01-08').w > 100, true, 'checked sessions keep it from reading as time away');
  assert.deepEqual(C.cleanState(JSON.parse(JSON.stringify(s))).workouts[1].ex, h.ex);
  const back = C.readStrong(C.writeCSV(s), 'lb').workouts[1].ex[0].sets; assert.equal(back.length, 4); assert.ok(back.every(x => x.ok));
  C.logSets(h, n, { w: 110, r: 3 }, 1); assert.equal(C.hardSets(n, h.ex[0].sets), 4); assert.equal(C.records(s).length, 1);
  for (let i = 0; i < 3; i++) C.uncheck(h, n); assert.equal(h.ex[0].sets.length, 1); assert.equal(C.uncheck(h, n), false);
});
test('Personal bests: weight, session volume and 1RM', () => {
  const n = 'Bench Press (Barbell)', s = st({ workouts: [W('2026-12-01', [[n, [100, 5], [100, 5], [140, 1, 'W']]]), W('2026-12-08', [[n, [120, 1]]])] }), b = C.bests(s, n);
  assert.equal(b.w.v, 120); assert.equal(b.w.date, '2026-12-08'); assert.equal(b.vol.v, 1000); assert.equal(C.bests(s, n, s.workouts[0].id).vol.v, 120);
});
test('Checking off inside a workout in progress', () => {
  const A = { id: 'a', start: '2026-12-16T18:00:00', name: 'x', notes: '', ex: [{ name: 'Squat (Barbell)', notes: '', sets: [{ tag: '', aimW: 100 }, { tag: '', w: 90, r: 5 }] }] };
  C.checkOff(A, 'Squat (Barbell)', 3, true); const l = C.withActive(st({}), A).workouts[0].ex[0].sets;
  assert.deepEqual(l, [{ ok: true }, { w: 90, r: 5 }, { ok: true }]);
  A.ex[0].sets[0].r = 5; assert.equal(C.withActive(st({}), A).workouts[0].ex[0].sets[0].ok, undefined);
});
const BENCH = 'Bench Press (Barbell)', dayN = i => C.dayKey(C.addDays(C.parseDay('2026-01-05'), i));
test('Personal record rate: skips the first three sessions and uses a trailing window', () => {
  const s = st({ workouts: [100, 105, 110, 115, 115, 120, 90].map((w, i) => W(dayN(i * 7), [[BENCH, [w, 5]]])) });
  const p = C.prEvents(s); assert.deepEqual(p.filter(x => x.kind === 'e1').map(x => x.date), [dayN(21), dayN(35)]);
  assert.deepEqual(p.filter(x => x.kind === 'w').length, 2); assert.deepEqual(p.filter(x => x.kind === 'vol').length, 2);
  const r = C.prRate(p.filter(x => x.kind === 'e1'), dayN(0), dayN(0), dayN(42), 28);
  assert.equal(r[0].date, dayN(27)); assert.equal(r.at(-1).date, dayN(42)); assert.equal(r.at(-1).n, 2); near(r.at(-1).rate, 2 * 30 / 28);
  assert.equal(C.prRate(p, dayN(0), dayN(0), dayN(10), 28).length, 0);
  assert.equal(C.countIn(p.filter(x => x.kind === 'w'), dayN(21), dayN(34)), 1);
});
test('Body-part shares add up to every set, helping muscles at half', () => {
  const s = st({ workouts: [W('2026-12-01', [[BENCH, [100, 5], [100, 5]], ['Squat (Barbell)', [100, 5]]])] }), r = C.bodyShare(s, '2026-11-01', '2026-12-02');
  const m = {}; for (const w of s.workouts) for (const e of w.ex) { const x = C.musclesOf(e.name); for (const k of x.p) m[k] = (m[k] || 0) + e.sets.length; for (const k of x.s) m[k] = (m[k] || 0) + e.sets.length / 2; }
  near(r.total, C.sum(Object.values(m))); near(C.sum(r.groups.map(g => g.share)), 1); assert.equal(r.groups.find(g => g.id === 'chest').sets, 2); assert.equal(r.groups.find(g => g.id === 'legs').days, 1);
  assert.equal(C.bodyShare(s, '2020-01-01', '2020-02-01').total, 0);
  assert.deepEqual(Object.values(C.BODY).flatMap(g => g.muscles).sort(), [...require('../../../play/carryover/js/exercises.js').MUSCLES].sort());
});
test('Score and percentile share one bell curve; the median lifter is at the middle', () => {
  const s = st({}); s.settings.reference = 'men'; s.settings.bodyweight = 180 * C.LB; const f = C.spread(s);
  near(C.scoreZ(100, f), 0); near(C.scoreZ(C.zScore(1.3, f), f), 1.3, 1e-9); near(C.scoreZ(C.zScore(-0.7, f), f), -0.7, 1e-9); assert.ok(f.up > 0.1 && f.up < 0.6 && f.down > 0.1 && f.down < 0.8);
  near(C.normCdf(0), 0.5, 1e-6); near(C.normCdf(1.645), 0.95, 1e-3); near(C.normCdf(-0.842), 0.2, 1e-3);
});
test('Muscle groups: strength is the mean of rated muscles, improvement comes from real trends', () => {
  const lift = (i, k) => [[BENCH, [100 * k, 5]], ['Squat (Barbell)', [120, 5]], ['Bent Over Row (Barbell)', [80, 5]], ['Deadlift (Barbell)', [150, 5]], ['Overhead Press (Barbell)', [50, 5]]];
  const s = st({ workouts: Array.from({ length: 12 }, (_, i) => W(dayN(i * 7), lift(i, 1 + i * 0.01))) }); s.settings.reference = 'men';
  const r = C.bodyStrength(s, dayN(80), 365), g = id => r.groups.find(x => x.id === id);
  near(g('chest').score, r.muscles.chest.score); const legs = ['quads', 'hamstrings', 'glutes', 'calves'].map(m => r.muscles[m].score).filter(Boolean); near(g('legs').score, Math.exp(C.mean(legs.map(Math.log))));
  assert.ok(g('legs').missing.includes('calves')); assert.equal(g('core').score, null);
  assert.ok(r.muscles.chest.trend.slope > 3); assert.equal(r.muscles.chest.trend.dir, 'up'); near(r.muscles.quads.trend.slope, 0, 1e-6); assert.equal(r.muscles.quads.trend.dir, 'flat'); assert.equal(r.muscles.calves.trend, null);
  near(r.muscles.chest.dev, r.muscles.chest.score / r.total - 1);
});
test('A second export with shifted times adds only the new workouts', () => {
  const S0 = ['Squat (Barbell)', 'Leg Press'], mk = (i, k = 1) => ({ ...W(dayN(i * 2), [[BENCH, [60 + i, 5 + i % 4], [60, 8]], [S0[i % 2], [100, 6 + i % 3], [90, 9]]]), start: `${dayN(i * 2)}T18:${C.pad(i % 60)}:07`, name: 'Evening Workout', min: 40 + i });
  const old = Array.from({ length: 20 }, (_, i) => mk(i)), move = (w, h) => { const d = new Date(w.start + 'Z'); d.setUTCHours(d.getUTCHours() + h); return { ...structuredClone(w), id: C.uid(), start: d.toISOString().slice(0, 19) }; };
  const next = [...old, mk(20), mk(21)].map((w, i) => move(w, i < 10 ? 8 : 7)), m = C.mergeWorkouts(old, next);
  assert.equal(m.added, 2); assert.equal(m.skipped, 20); assert.equal(m.workouts.at(-1).start, mk(21).start, 'new ones are moved back to match');
  // A log that already holds both copies, with one weight corrected in the old one and a check-off added to it.
  const s = st({ workouts: [...structuredClone(old), ...next].sort((a, b) => a.start < b.start ? -1 : 1) }); const fixed = s.workouts.find(w => w.id === old[5].id); fixed.ex[0].sets[0].w = 30; fixed.ex.push({ name: 'Plank', notes: '', sets: [{ ok: true }] });
  assert.equal(C.findCopies(s).length, 20); assert.deepEqual(C.checkData(s).map(x => x.type), ['copies']);
  assert.equal(C.removeCopies(s), 20); assert.equal(s.workouts.length, 22); assert.equal(C.findCopies(s).length, 0);
  const five = s.workouts.find(w => w.start === old[5].start); assert.equal(five.ex[0].sets[0].w, 30); assert.ok(five.ex.some(e => e.name === 'Plank'));
  assert.equal(C.mergeWorkouts(s.workouts, next).added, 0);
});
test('Similar workouts on neighbouring days are not copies', () => {
  const a = { ...W('2026-12-01', [[BENCH, [100, 5], [100, 5], [100, 5]]]), min: 40 }, b = { ...W('2026-12-02', [[BENCH, [100, 5], [100, 5], [100, 5]]]), start: '2026-12-02T18:07:13', min: 52 };
  assert.equal(C.findCopies(st({ workouts: [a, b] })).length, 0); assert.equal(C.mergeWorkouts([a], [b]).added, 1);
});
test('Age adjusts what is expected, and only outside 23 to 40', () => {
  const s = st({ workouts: [W('2026-12-01', [[BENCH, [100, 5]], ['Squat (Barbell)', [120, 5]], ['Deadlift (Barbell)', [150, 5]], ['Bicep Curl (Barbell)', [40, 5]]])] }); s.settings.reference = 'men'; s.settings.bodyweight = 80;
  const at = age => { s.settings.age = age; return C.totalStrength(s, '2026-12-02'); }, a = at(null), b = at(30), c = at(50), d = at(18);
  near(a.score, b.score); near(c.score / a.score, 1.13); near(d.score / a.score, 1.06); near(c.lifts.at(-1).score / a.lifts.at(-1).score, 1.13);
  assert.ok(c.lifts[0].pct > a.lifts[0].pct); assert.equal(C.ageFactor(95), C.ageFactor(80));
  const l = c.lifts[0]; s.settings.age = 50; near(C.liftCurve(s, l).marks[2].v, l.median);
  assert.equal(C.cleanState({ ...s, settings: { ...s.settings, age: 27 } }).settings.age, 27); assert.equal(C.cleanState({ ...s, settings: { ...s.settings, age: 'x' } }).settings.age, null);
});
const REN = 'No.,Date,Time,Weight(lb),BMI,Body Fat Percentage(%),Body Fat Mass(lb),Skeletal Muscle Percentage(%),Skeletal Muscle Mass(lb),Remarks\n1,2026.12.14,11:28:03,190.0,25,15.0,28,55,103.0,--\n2,2026.12.04,01:21:32,180.0,25,14.0,25,55,100.0,--\n3,2026.12.04,01:21:08,170.0,24,13.0,22,56,97.0,--\n4,2026.11.24,00:06:44,180.0,25,14.0,25,55,100.0,--\n5,bad,x,1\n';
test('RENPHO: reads weigh-ins, skips repeats, ignores a misreading on the same day', () => {
  const r = C.readRenpho('\uFEFF' + REN); assert.equal(r.body.length, 4); assert.equal(r.bad, 1); assert.equal(r.body[0].t, '2026-11-24T00:06:44'); near(r.body[3].kg, 190 * C.LB, 1e-3); assert.equal(r.body[3].fat, 15); near(r.body[3].mus, 103 * C.LB, 1e-3);
  assert.equal(C.mergeBody(r.body, C.readRenpho(REN).body).added, 0); assert.equal(C.mergeBody(r.body, r.body.map(b => ({ ...b, t: b.t.replace(/T(\d\d)/, (_, h) => 'T' + C.pad(+h + 8)) }))).added, 0);
  const s = st({ body: r.body }), d = C.dailyBody(s); assert.equal(d.length, 3); near(d[1].kg, 180 * C.LB, 1e-3);
  near(C.weightOn(s, '2026-12-09'), 185 * C.LB, 1e-3); near(C.weightOn(s, '2020-01-01'), 180 * C.LB, 1e-3); near(C.weightOn(s, '2027-01-01'), 190 * C.LB, 1e-3); near(C.latestWeight(s), 190 * C.LB, 1e-3);
  assert.deepEqual(C.cleanState(JSON.parse(JSON.stringify(s))).body, r.body); assert.equal(C.mergeState(st({}), s).state.body.length, 4); assert.equal(C.cleanState({ workouts: [] }).body.length, 0);
  assert.throws(() => C.readRenpho('a,b\n1,2'), /RENPHO/); const kg = C.readRenpho('Time of Measurement,Weight(kg),Body Fat(%)\n2026/01/02 08:00:00,80.5,12\n').body[0]; assert.equal(kg.kg, 80.5); assert.equal(kg.fat, 12);
});
test('Pull-ups use the bodyweight of the day', () => {
  const s = st({ workouts: [W('2026-11-24', [['Pull Up', [null, 5]]]), W('2026-12-14', [['Pull Up', [null, 5]]])], body: C.readRenpho(REN).body }), h = C.historyOf(s, 'Pull Up');
  near(h[1].e1 / h[0].e1, 190 / 180, 1e-4); s.body = []; s.settings.bodyweight = 80; const g = C.historyOf(s, 'Pull Up'); near(g[0].e1, g[1].e1);
});
test('cardio keeps distance, incline or level, and time', () => {
  assert.deepEqual(['25', '25:30', '1:05:00', '', ':', '0', 'x', '2.5'].map(C.toSec), [1500, 1530, 3900, null, null, null, null, 150]);
  assert(C.usesIncline('Running (Treadmill)') && C.usesIncline('Walking') && !C.usesIncline('Cycling (Indoor)') && !C.usesIncline('Elliptical Machine'));
  const a = st({ workouts: [{ id: 'a', start: '2026-12-01T10:00:00', name: 'W', notes: '', ex: [{ name: 'Running (Treadmill)', notes: '', sets: [{ dist: 3218.7, inc: 3, sec: 1200 }] }, { name: 'Cycling', notes: '', sets: [{ lvl: 8, sec: 1800 }] }] }] });
  const back = C.readStrong(C.writeCSV(a), 'lb').workouts[0].ex; assert.deepEqual(back.map(e => e.sets), a.workouts[0].ex.map(e => e.sets));
  assert.deepEqual(C.cleanState(JSON.parse(JSON.stringify(a))).workouts[0].ex.map(e => e.sets), a.workouts[0].ex.map(e => e.sets));
  const b = C.cardioBests(a, 'Running (Treadmill)'); near(b.speed.v, 3218.7 / 1200); assert.equal(b.sec.v, 1200);
  assert.equal(C.usualSets(st({}), 'Cycling'), 1); assert.equal(C.usualSets(st({}), 'Squat (Barbell)'), 3);
});
test('machines and older lifts rate muscles nothing better rates, roughly', () => {
  const set = (w, x = 8) => [{ w: w * C.LB, r: x }], day = (d, ...ex) => ({ id: d, start: d + 'T10:00:00', name: 'W', notes: '', ex: ex.map(([name, w]) => ({ name, notes: '', sets: set(w) })) });
  const s = st({ workouts: [day('2024-10-01', ['Reverse Curl (Barbell)', 60]), day('2025-08-26', ['Shrug (Machine)', 200]), day('2026-10-01', ['Bench Press (Barbell)', 185], ['Squat (Barbell)', 225], ['Deadlift (Barbell)', 275], ['Overhead Press (Barbell)', 105], ['Seated Calf Raise (Machine)', 175], ['Rear Delt', 160], ['Crunch (Machine)', 150])] });
  s.settings.reference = 'men'; s.settings.bodyweight = 180 * C.LB; const B = C.bodyStrength(s, '2026-11-27', 365), m = B.muscles;
  assert(m.calves.score && m.abs.score && m.calves.rough && !m.calves.old); assert(m.traps.old && m.traps.rough && m.forearms.old); assert(m.shoulders.lifts.some(l => l.id === 'reardelt') && !m.shoulders.rough);
  near(m.calves.score, 100 * (175 * 36 / 29) / (C.medianFor(require('../../../play/carryover/js/exercises.js').REFERENCE.find(r => r.id === 'calfseated'), 'men', 180 * C.LB) / C.LB), 0.01);
  const bare = { ...s, workouts: s.workouts.map(w => ({ ...w, ex: w.ex.filter(e => /Barbell/.test(e.name)) })) }; near(C.totalStrength(bare, '2026-11-27').score, B.total, 1e-6);
  assert.deepEqual(['traps', 'forearms'].map(k => C.muscleReport(s, '2026-11-27').find(r => r.muscle === k).status), ['old', 'old']);
  s.settings.reference = 'women'; assert(!C.bodyStrength(s, '2026-11-27', 365).muscles.shoulders.lifts.some(l => l.id === 'reardelt'));
  assert(!C.bodyStrength(s, '2027-11-27', 365).muscles.forearms.score, 'over three years is too old');
});
test('planned sets: the goal survives saving, and shows what is left today', () => {
  const s = C.cleanState(JSON.parse(JSON.stringify(st({ workouts: [{ id: 'a', start: '2026-12-02T10:00:00', name: 'x', min: null, notes: '', ex: [{ name: BP, notes: '', goal: 4, sets: [{ tag: '', ok: true }] }, { name: 'Squat (Barbell)', notes: '', sets: [{ tag: '', ok: true }, { tag: 'W', ok: true }] }] }] }))));
  assert.deepEqual(C.dayList(s, '2026-12-02').map(o => [o.name, o.sets.length, o.goal]), [[BP, 1, 4], ['Squat (Barbell)', 1, 1]]); assert.deepEqual(C.dayList(s, '2026-12-03'), []);
  const d = C.doneSets({ ex: [{ name: BP, sets: [{ tag: '', ok: true, done: true }, { tag: '' }] }, { name: 'B', sets: [{ tag: '', ok: true, done: true }] }] }); assert.equal(d[0].goal, 2); assert.equal(d[1].goal, undefined);
});
test('suggestions: a usable weight, and your own version only when you do it regularly', () => {
  const D = 'Romanian Deadlift (Dumbbell)', day = i => `2026-11-${String(i + 1).padStart(2, '0')}`, mk = n => st({ workouts: Array.from({ length: n }, (_, i) => W(day(i), [[D, [40, 8]], [BP, [100, 5]]])) });
  assert.equal(C.ideas(mk(1), 'hamstrings', 'behind', '2026-12-01')[0].name, 'Romanian Deadlift (Barbell)'); assert.equal(C.ideas(mk(6), 'hamstrings', 'behind', '2026-12-01')[0].name, D);
  const b = C.ideas(mk(3), 'chest', 'behind', '2026-12-01')[0]; assert.equal(b.name, BP); assert.ok(b.w > 80 && b.w < 100, String(b.w)); assert.deepEqual(C.ideas(mk(3), 'chest', 'even', '2026-12-01'), []);
  assert.ok(C.ideas(mk(3), 'chest', 'strong', '2026-12-01').every(i => i.works));
});
