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
