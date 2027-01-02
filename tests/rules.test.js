// Kör med: node --test
const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../rules.js");

// Testerna nedan gäller Lavin om inget annat anges.
const at = (pits, current = 0, mode = "avalanche") => ({ mode, stones: 4, pits, current, over: false, winner: null });
const types = (r) => r.events.map((e) => e.type);
const sum = (a) => a.reduce((x, y) => x + y, 0);

test("startläge med 4 och 6 stenar", () => {
  assert.deepEqual(R.createGame({ stones: 4 }).pits, [4,4,4,4,4,4,0,4,4,4,4,4,4,0]);
  assert.deepEqual(R.createGame({ stones: 6 }).pits, [6,6,6,6,6,6,0,6,6,6,6,6,6,0]);
  assert.throws(() => R.createGame({ stones: 5 }));
  assert.throws(() => R.createGame({ mode: "okänt" }));
  assert.equal(R.createGame().mode, "classic");
});

test("Klassiskt: turen är slut i en grop med stenar, på båda sidor", () => {
  const a = R.play(R.createGame(), 0);
  assert.deepEqual(a.state.pits, [0,5,5,5,5,4,0,4,4,4,4,4,4,0]);
  assert.equal(a.state.current, 1);
  const b = R.play(R.createGame(), 5);
  assert.deepEqual(b.state.pits, [4,4,4,4,4,0,1,5,5,5,4,4,4,0]);
  assert.equal(b.state.current, 1);
  assert.equal(b.state.mode, "classic");
});

test("Klassiskt: extratur, stöld och slutregel gäller även här", () => {
  assert.equal(R.play(R.createGame(), 2).state.current, 0);
  const steal = R.play(at([1,0,0,0,0,3,0,2,0,0,0,5,0,0], 0, "classic"), 0);
  assert.deepEqual(steal.state.pits, [0,0,0,0,0,3,6,2,0,0,0,0,0,0]);
  const end = R.play(at([0,0,0,0,0,1,20,3,0,2,0,0,0,22], 0, "classic"), 5);
  assert.deepEqual([end.state.pits[6], end.state.pits[13], end.state.winner], [26, 22, 0]);
});

test("sista stenen i en tom grop: turen går över", () => {
  const start = at([0,2,0,0,1,1,0,1,1,0,0,1,1,0]); // tomt mittemot grop 3
  const r = R.play(start, 1);
  assert.deepEqual(r.state.pits, [0,0,1,1,1,1,0,1,1,0,0,1,1,0]);
  assert.equal(r.state.current, 1);
  assert.equal(start.pits[1], 2, "det gamla läget är orört");
});

test("sista stenen i en egen grop med stenar: draget fortsätter därifrån", () => {
  // Användarens exempel: 3 stenar delas ut, den sista hamnar hos 4, alla 5 tas upp.
  const r = R.play(at([3,0,0,4,0,0,0,1,0,0,1,1,1,0]), 0);
  assert.deepEqual(r.events.filter((e) => e.type === "pickup").map((e) => [e.pit, e.count, e.relay]),
    [[0,3,false],[3,5,true]]);
  assert.deepEqual(r.state.pits, [0,1,1,0,1,1,1,2,1,0,1,1,1,0]);
  assert.equal(r.state.current, 1);
});

test("draget fortsätter även från motståndarens grop, för båda spelarna", () => {
  const a = R.play(at([1,0,0,0,0,2,0,2,0,0,0,1,1,0]), 5);
  assert.deepEqual(a.state.pits, [1,0,0,0,0,0,1,0,1,1,1,1,1,0]);
  assert.equal(a.state.current, 1);
  const b = R.play(at([2,0,0,0,1,1,0,1,0,0,0,0,2,0], 1), 12);
  assert.deepEqual(b.state.pits, [0,1,1,1,1,1,0,1,0,0,0,0,0,1]);
  assert.equal(b.state.current, 0);
});

test("en kedja kan sluta i boet och ge extratur", () => {
  const r = R.play(at([0,0,1,2,0,0,0,1,1,1,1,1,1,0]), 2);
  assert.deepEqual(r.state.pits, [0,0,0,0,1,1,1,1,1,1,1,1,1,0]);
  assert.equal(r.state.current, 0);
  assert.ok(types(r).includes("extra"));
});

test("en kedja kan sluta med stöld", () => {
  const r = R.play(at([1,1,0,0,0,1,0,1,0,4,0,0,0,0]), 0);
  assert.deepEqual(r.state.pits, [0,0,1,0,0,1,5,1,0,0,0,0,0,0]);
  assert.equal(r.state.current, 1);
});

test("extratur i eget bo, för båda spelarna", () => {
  const a = R.play(R.createGame(), 2);
  assert.equal(a.state.current, 0);
  assert.ok(types(a).includes("extra"));
  const b = R.play(R.createGame({ starter: 1 }), 9);
  assert.equal(b.state.current, 1);
  assert.equal(b.state.pits[13], 1);
});

test("motståndarens bo hoppas över, för båda spelarna", () => {
  const a = R.play(at([0,0,0,0,1,8,0,1,1,1,1,1,1,0]), 5);
  assert.deepEqual(a.state.pits, [0,0,0,0,1,0,1+3,2,2,2,2,2,0,0]);
  const b = R.play(at([1,1,1,1,1,1,0,0,0,0,0,1,8,0], 1), 12);
  assert.deepEqual(b.state.pits, [2,2,2,2,2,0,0,0,0,0,0,1,0,1+3]);
});

test("stöld tar egen sten och alla mittemot, för båda spelarna", () => {
  const a = R.play(at([1,0,0,0,0,3,0,2,0,0,0,5,0,0]), 0);
  assert.deepEqual(a.state.pits, [0,0,0,0,0,3,6,2,0,0,0,0,0,0]);
  assert.equal(a.state.current, 1);
  const b = R.play(at([3,0,0,0,5,0,0,1,0,0,0,0,2,0], 1), 7);
  assert.deepEqual(b.state.pits, [3,0,0,0,0,0,0,0,0,0,0,0,2,6]);
});

test("ingen stöld när gropen mittemot är tom", () => {
  const r = R.play(at([1,0,0,0,0,3,0,2,0,0,0,0,0,0]), 0);
  assert.deepEqual(r.state.pits, [0,1,0,0,0,3,0,2,0,0,0,0,0,0]);
  assert.equal(r.state.current, 1);
});

test("ingen stöld på motståndarens sida", () => {
  const r = R.play(at([3,0,0,0,0,2,0,0,4,0,0,0,0,0]), 5);
  assert.ok(!types(r).includes("steal"));
  assert.deepEqual(r.state.pits, [3,0,0,0,0,0,1,1,4,0,0,0,0,0]);
});

test("13 stenar går ett helt varv och ger stöld", () => {
  const r = R.play(at([13,0,0,0,0,0,0,1,1,1,1,1,1,0]), 0);
  assert.deepEqual(r.state.pits, [0,1,1,1,1,1,1+3,2,2,2,2,2,0,0]);
});

test("spelslut: den som tömmer sin sida får motståndarens stenar", () => {
  const r = R.play(at([0,0,0,0,0,1,20,3,0,2,0,0,0,22]), 5);
  assert.equal(r.state.over, true);
  assert.deepEqual([r.state.pits[6], r.state.pits[13], r.state.winner], [26, 22, 0]);
  assert.ok(!types(r).includes("extra"), "spelslut går före extratur");
  assert.deepEqual(R.legalMoves(r.state), []);
});

test("spelslut när draget tömmer motståndarens sida", () => {
  const r = R.play(at([1,0,0,0,0,4,20,0,0,0,0,5,0,18]), 0);
  assert.equal(r.state.over, true);
  assert.deepEqual([r.state.pits[6], r.state.pits[13], r.state.winner], [26, 22, 0]);
});

test("oavgjort", () => {
  assert.equal(R.play(at([0,0,0,0,0,1,22,1,0,0,0,0,0,24]), 5).state.winner, "draw");
});

test("ogiltiga drag stoppas", () => {
  const g = R.createGame();
  for (const p of [6, 7, 13, -1, 14]) assert.throws(() => R.play(g, p));
  assert.throws(() => R.play(at([0,1,1,1,1,1,0,1,1,1,1,1,1,0]), 0));
});

test("20 000 slumpade partier: inga stenar försvinner och alla tar slut", () => {
  let seed = 1;
  const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let n = 0; n < 20000; n++) {
    const stones = n % 2 ? 4 : 6;
    let s = R.createGame({ stones, starter: (n >> 1) % 2, mode: R.MODES[(n >> 2) % 2] });
    let moves = 0;
    while (!s.over) {
      const legal = R.legalMoves(s);
      assert.ok(legal.length > 0, "det finns alltid ett drag");
      s = R.play(s, legal[Math.floor(rnd() * legal.length)]).state;
      assert.equal(sum(s.pits), stones * 12);
      assert.ok(++moves < 1000);
    }
    assert.equal(s.pits[6] + s.pits[13], stones * 12);
  }
});

/* ---------- Matchen ---------- */

// En avslutad rond där spelare 0 fick a stenar och spelare 1 resten av 48.
const ended = (a) => ({ over: true, winner: a === 24 ? "draw" : a > 24 ? 0 : 1, pits: [0,0,0,0,0,0,a,0,0,0,0,0,0,48 - a] });
const noFlip = () => assert.fail("slanten ska inte användas");
// Spelar ronder i följd och startar nästa emellan.
const playMatch = (first, rounds, flip = noFlip) => rounds.reduce((m, a, i) => R.finishRound(i ? R.nextRound(m) : m, ended(a), flip), R.createMatch(first));

test("match: 2–0 tar slut efter två ronder", () => {
  const one = playMatch(0, [30]);
  assert.deepEqual([one.wins, one.winner, one.next], [[1, 0], null, { round: 2, starter: 1, why: "turn" }]);
  const two = playMatch(0, [30, 26]);
  assert.deepEqual([two.wins, two.winner, two.next], [[2, 0], 0, null]);
  assert.throws(() => R.nextRound(two));
  assert.throws(() => R.finishRound(two, ended(30)));
});

test("match: flest stenar totalt börjar rond tre, oavsett vem som började rond ett", () => {
  for (const first of [0, 1]) {
    assert.deepEqual(playMatch(first, [40, 20]).next, { round: 3, starter: 0, why: "most" });
    assert.deepEqual(playMatch(first, [10, 26]).next, { round: 3, starter: 1, why: "most" });
  }
  const m = playMatch(1, [40, 20, 22]);
  assert.deepEqual([m.wins, m.winner], [[1, 2], 1]);
});

test("match: lika många stenar avgörs av slanten", () => {
  for (const side of [0, 1]) {
    const m = playMatch(0, [30, 18], () => side);
    assert.deepEqual(m.next, { round: 3, starter: side, why: "coin" });
    assert.equal(R.nextRound(m).starter, side);
  }
});

test("match: oavgjord rond ger ingen poäng och spelas om med samma startspelare", () => {
  const first = playMatch(0, [24]);
  assert.deepEqual([first.wins, first.next], [[0, 0], { round: 1, starter: 0, why: "replay" }]);
  const second = playMatch(0, [24, 30, 24]);
  assert.deepEqual([second.wins, second.next], [[1, 0], { round: 2, starter: 1, why: "replay" }]);
  // Slanten kastas inte om när rond tre spelas om.
  let flips = 0;
  const third = playMatch(0, [30, 18, 24, 24], () => { flips++; return 1; });
  assert.deepEqual([third.next, flips], [{ round: 3, starter: 1, why: "replay" }, 1]);
});

test("match: en rond kan bara räknas en gång, och bara när den är slut", () => {
  const m = playMatch(0, [30]);
  assert.throws(() => R.finishRound(m, ended(30)));
  assert.throws(() => R.finishRound(R.createMatch(0), R.createGame()));
  assert.deepEqual(R.createMatch(0).wins, [0, 0]);
});

test("match: slumpade matcher tar slut, och är hela även efter att ha sparats", () => {
  const whole = (m) => assert.ok(R.isMatch(JSON.parse(JSON.stringify(m))), JSON.stringify(m));
  for (let n = 0; n < 2000; n++) {
    let m = R.createMatch(n % 2);
    for (;;) {
      whole(m);
      m = R.finishRound(m, ended(20 + Math.floor(Math.random() * 9)));
      whole(m);
      if (m.winner !== null) break;
      m = R.nextRound(m);
    }
    assert.equal(m.wins[m.winner], 2);
  }
});

test("match: trasiga matcher känns igen", () => {
  const m = playMatch(0, [30]);
  for (const bad of [null, {}, { ...m, wins: [3, 0] }, { ...m, wins: [2, 0] }, { ...m, next: null }, { ...m, winner: 0 },
    { ...m, next: { ...m.next, why: "x" } }, { ...m, stones: [1] }, { ...m, first: 2 }]) assert.equal(R.isMatch(bad), false);
});
