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

  /* ---------- Matchen: bäst av tre ronder ---------- */

  // Även matchen är ren data som aldrig ändras på plats:
  //   first    den som började rond ett
  //   round    ronden som spelas eller nyss tog slut, 1–3 (en omspelad rond behåller sitt nummer)
  //   starter  den som började den
  //   wins     vunna ronder per spelare
  //   stones   alla stenar per spelare hittills i matchen
  //   winner   0 eller 1 när matchen är vunnen, annars null
  //   next     { round, starter, why } när en rond är slut och en ny väntar, annars null
  // why säger varför den spelaren börjar: "replay" (oavgjord rond spelas om),
  // "turn" (den andras tur), "most" (flest stenar i matchen) eller "coin" (slantsingling).
  const WHY = ["replay", "turn", "most", "coin"];
  const WINS_NEEDED = 2;

  function createMatch(starter = 0) {
    if (starter !== 0 && starter !== 1) throw new Error("Ogiltig startspelare: " + starter);
    return { first: starter, round: 1, starter, wins: [0, 0], stones: [0, 0], winner: null, next: null };
  }

  // Räknar in en avslutad rond och bestämmer direkt vem som börjar nästa.
  // flip är slantsinglingen och ger 0 eller 1.
  function finishRound(match, state, flip = () => (Math.random() < 0.5 ? 0 : 1)) {
    if (match.winner !== null || match.next) throw new Error("Ingen rond pågår i matchen");
    if (!state.over) throw new Error("Ronden är inte slut");
    const wins = match.wins.map((n, p) => n + (state.winner === p ? 1 : 0));
    const stones = match.stones.map((n, p) => n + state.pits[STORES[p]]);
    const done = { ...match, wins, stones };
    if (state.winner === "draw") return { ...done, next: { round: match.round, starter: match.starter, why: "replay" } };
    if (wins[state.winner] === WINS_NEEDED) return { ...done, winner: state.winner };
    if (match.round === 1) return { ...done, next: { round: 2, starter: 1 - match.first, why: "turn" } };
    const level = stones[0] === stones[1];
    const starter = level ? flip() : stones[0] > stones[1] ? 0 : 1;
    return { ...done, next: { round: 3, starter, why: level ? "coin" : "most" } };
  }

  function nextRound(match) {
    if (!match.next) throw new Error("Ingen rond väntar i matchen");
    return { ...match, round: match.next.round, starter: match.next.starter, next: null };
  }

  // Är en sparad eller mottagen match hel?
  function isMatch(m) {
    const player = (p) => p === 0 || p === 1;
    const pair = (a) => Array.isArray(a) && a.length === 2 && a.every((n) => Number.isInteger(n) && n >= 0);
    const round = (n) => n === 1 || n === 2 || n === 3;
    if (!m || !player(m.first) || !player(m.starter) || !round(m.round) || !pair(m.wins) || !pair(m.stones)) return false;
    const won = m.wins.indexOf(WINS_NEEDED);
    const played = m.wins[0] + m.wins[1];
    if (Math.max(...m.wins) > WINS_NEEDED || played > 3) return false;
    if (m.winner !== (won < 0 ? null : won)) return false;
    if (m.winner !== null) return m.next === null && played === m.round;
    if (m.next === null) return played === m.round - 1;
    return Boolean(m.next) && round(m.next.round) && player(m.next.starter) && WHY.includes(m.next.why) && played === m.next.round - 1;
  }

  return {
    STORES, STONE_OPTIONS, MODES, createGame, legalMoves, play, pitsOf, isStore, ownerOf, oppositeOf,
    createMatch, finishRound, nextRound, isMatch,
  };
});
