/*
 * Reglerna för Kalaha. Den här filen vet ingenting om skärmen.
 *
 * Gropar numreras motsols:
 *          12 11 10  9  8  7      spelare 1 (visas som "Spelare 2")
 *     13                      6
 *           0  1  2  3  4  5      spelare 0 (visas som "Spelare 1")
 *
 * Ett spelläge är ren data (går att skicka som JSON) och ändras aldrig på
 * plats: play() ger ett nytt läge plus en lista över vad som hände.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KalahaRules = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const STORES = [6, 13];
  const STONE_OPTIONS = [4, 6];
  // classic (Klassiskt): turen är slut när sista stenen hamnar i en grop med stenar.
  // avalanche (Lavin): då tas stenarna där upp och draget fortsätter.
  const MODES = ["classic", "avalanche"];

  const pitsOf = (player) => [0, 1, 2, 3, 4, 5].map((i) => i + player * 7);
  const isStore = (pit) => pit === 6 || pit === 13;
  const ownerOf = (pit) => (pit <= 6 ? 0 : 1);
  const oppositeOf = (pit) => 12 - pit;

  function createGame({ stones = 4, starter = 0, mode = "classic" } = {}) {
    if (!MODES.includes(mode)) throw new Error("Ogiltigt läge: " + mode);
    if (!STONE_OPTIONS.includes(stones)) throw new Error("Ogiltigt antal stenar: " + stones);
    if (starter !== 0 && starter !== 1) throw new Error("Ogiltig startspelare: " + starter);
    return {
      mode,
      stones,
      pits: Array.from({ length: 14 }, (_, i) => (isStore(i) ? 0 : stones)),
      current: starter,
      over: false,
      winner: null, // 0, 1 eller "draw" när spelet är slut
    };
  }

  function legalMoves(state) {
    return state.over ? [] : pitsOf(state.current).filter((p) => state.pits[p] > 0);
  }

  function play(state, pit) {
    if (!legalMoves(state).includes(pit)) throw new Error("Ogiltigt drag: " + pit);

    const pits = state.pits.slice();
    const player = state.current;
    const store = STORES[player];
    const events = [];

    // Plocka upp och dela ut motsols, men hoppa över motståndarens bo.
    // I Lavin fortsätter draget från gropen där sista stenen hamnar, på valfri
    // sida, om det redan låg stenar där. Varje varv lämnar en sten i boet, så kedjan tar alltid slut.
    let from = pit;
    let at;
    for (;;) {
      let hand = pits[from];
      pits[from] = 0;
      events.push({ type: "pickup", pit: from, count: hand, player, relay: events.length > 0 });
      at = from;
      while (hand > 0) {
        at = (at + 1) % 14;
        if (at === STORES[1 - player]) continue;
        pits[at]++;
        hand--;
        events.push({ type: "sow", pit: at });
      }
      if (state.mode !== "avalanche" || isStore(at) || pits[at] === 1) break;
      from = at;
    }

    // Stöld: sista stenen i en egen, nyss tom grop med stenar mittemot.
    const opposite = oppositeOf(at);
    if (!isStore(at) && ownerOf(at) === player && pits[at] === 1 && pits[opposite] > 0) {
      const count = pits[opposite] + 1;
      pits[store] += count;
      pits[at] = 0;
      pits[opposite] = 0;
      events.push({ type: "steal", player, from: [at, opposite], store, count });
    }

    // Spelslut kontrolleras när hela draget är klart, och går före extratur.
    // Den som har tom sida får motståndarens kvarvarande stenar.
    const sideEmpty = (p) => pitsOf(p).every((i) => pits[i] === 0);
    if (sideEmpty(0) || sideEmpty(1)) {
      for (const p of [0, 1]) {
        const from = pitsOf(p).filter((i) => pits[i] > 0);
        if (!from.length) continue;
        let count = 0;
        for (const i of from) {
          count += pits[i];
          pits[i] = 0;
        }
        const receiver = 1 - p;
        pits[STORES[receiver]] += count;
        events.push({ type: "sweep", player: receiver, from, store: STORES[receiver], count });
      }
      const winner = pits[6] === pits[13] ? "draw" : pits[6] > pits[13] ? 0 : 1;
      events.push({ type: "end", winner });
      return { state: { ...state, pits, over: true, winner }, events };
    }

    const extra = at === store;
    if (extra) events.push({ type: "extra", player });
    return { state: { ...state, pits, current: extra ? player : 1 - player }, events };
  }

  return { STORES, STONE_OPTIONS, MODES, createGame, legalMoves, play, pitsOf, isStore, ownerOf, oppositeOf };
});
