/*
 * Allt som syns och händer på skärmen. Reglerna finns i rules.js.
 *
 * Alla drag går genom performMove(pit). I version 2 kan ett drag som kommer
 * från en annan enhet skickas in där på samma sätt som ett klick.
 */
(function () {
  "use strict";
  const R = window.KalahaRules;
  const $ = (id) => document.getElementById(id);
  const NAMES = ["Spelare 1", "Spelare 2"];
  const MODE_NAMES = { classic: "Klassiskt", avalanche: "Lavin" };
  const GLASS = ["#c5304a", "#e0912a", "#2c9a69", "#3b6fd4", "#8c57c4", "#dcd8cc"];

  // Tempo. De första stenarna går i lugn takt, sedan går det gradvis fortare.
  // Blir draget ändå längre än MAX_MOVE höjs toppfarten tills det ryms.
  const STEP = 290; // millisekunder per sten
  const MAX_MOVE = 15000;
  let fastest = 85; // kortaste tid per sten i det här draget
  const stepTime = (sown) => Math.max(fastest, STEP * Math.pow(0.94, Math.max(0, sown - 8)));
  const relayTime = (step) => Math.max(fastest * 2.35, step * 1.4);

  function setTopSpeed(events) {
    const total = () => {
      let n = 0;
      return events.reduce((sum, e) => {
        if (e.type === "sow") return sum + stepTime(n++);
        if (e.type === "pickup") return sum + stepTime(n) + (e.relay ? relayTime(stepTime(n)) : 0);
        return sum;
      }, 0);
    };
    fastest = 85;
    while (fastest > 15 && total() > MAX_MOVE) fastest -= 5;
  }

  const board = $("board");
  const layer = $("stones");
  const cells = [];

  let game;
  let piles; // piles[grop] = stenarna (element) som ligger där på skärmen
  let busy = false;
  let round = 0; // ökar vid nytt spel, så att pågående animationer avbryts
  let starter = 0;
  let started = false; // har någon gjort ett drag?

  // Väntar, men avbryter hela draget om ett nytt spel har startats under tiden.
  const CANCELLED = Symbol("avbrutet");
  // Räknar från när förra väntan skulle ha tagit slut, så att små
  // förseningar inte läggs ihop under långa drag.
  let due = 0;
  function wait(ms) {
    const mine = round;
    const now = performance.now();
    due = Math.max(due, now - 100) + ms;
    return new Promise((done, cancel) =>
      setTimeout(() => (mine === round ? done() : cancel(CANCELLED)), Math.max(0, due - now))
    );
  }
  const stenar = (n) => n + (n === 1 ? " sten" : " stenar");

  /* ---------- Brädet ---------- */

  function buildBoard() {
    const order = [13, 12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5, 6];
    for (const pit of order) {
      const owner = R.ownerOf(pit);
      const store = R.isStore(pit);
      const cell = document.createElement(store ? "div" : "button");
      cell.className = store ? "cell store" : "cell";
      cell.dataset.owner = owner;
      cell.dataset.pit = pit;
      const pos = store
        ? { col: pit === 6 ? 8 : 1, row: "1 / 3", mCol: "1 / 3", mRow: pit === 6 ? 1 : 8 }
        : owner === 0
          ? { col: pit + 2, row: 2, mCol: 2, mRow: 7 - pit }
          : { col: 14 - pit, row: 1, mCol: 1, mRow: pit - 5 };
      cell.style.setProperty("--col", pos.col);
      cell.style.setProperty("--row", pos.row);
      cell.style.setProperty("--m-col", pos.mCol);
      cell.style.setProperty("--m-row", pos.mRow);
      cell.innerHTML = '<span class="count"></span><span class="well"></span>';
      if (store) cell.setAttribute("role", "img");
      else {
        cell.type = "button";
        cell.addEventListener("click", () => performMove(pit));
      }
      board.insertBefore(cell, $("banner"));
      cells[pit] = cell;
    }
  }

  function wellBox(pit) {
    const b = layer.getBoundingClientRect();
    const w = cells[pit].querySelector(".well");
    const r = w.getBoundingClientRect(); // mitten är rätt även när gropen växer under muspekaren
    return {
      x: r.left + r.width / 2 - b.left,
      y: r.top + r.height / 2 - b.top,
      w: w.offsetWidth,
      h: w.offsetHeight,
    };
  }

  function place(stone, x, y, scale) {
    stone.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${scale})`;
  }

  // Platser för n stenar i en grop, mätt i gropens bredd. Upp till 19 stenar
  // ligger bredvid varandra så att de går att räkna, resten hamnar ovanpå.
  function spots(n) {
    const ring = (count, r, turn = 0) =>
      Array.from({ length: count }, (_, i) => {
        const a = turn + (i / count) * Math.PI * 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
    if (n <= 1) return [[0, 0]];
    if (n <= 5) return ring(n, [0, 0, 0.13, 0.15, 0.17, 0.2][n]);
    if (n <= 10) return [[0, 0], ...ring(n - 1, Math.max(0.23, 0.105 / Math.sin(Math.PI / (n - 1))))];
    if (n <= 15) return [...ring(3, 0.13), ...ring(n - 3, 0.385, 0.3)];
    if (n <= 19) return [[0, 0], ...ring(6, 0.195), ...ring(n - 7, 0.385, 0.26)];
    return [...spots(19), ...Array.from({ length: n - 19 }, (_, i) => {
      const r = 0.3 * Math.sqrt((i + 0.5) / Math.max(n - 19, 8));
      return [Math.cos(i * 2.39996) * r, Math.sin(i * 2.39996) * r];
    })];
  }

  function arrange(pit) {
    const box = wellBox(pit);
    const pile = piles[pit];
    if (!R.isStore(pit)) {
      const [cos, sin] = [Math.cos(pit * 1.7), Math.sin(pit * 1.7)]; // olika vridning per grop
      spots(pile.length).forEach(([x, y], i) => {
        if (pile[i]) place(pile[i], box.x + (x * cos - y * sin) * box.w, box.y + (x * sin + y * cos) * box.w, 1);
      });
    }
    // I bona sprids stenarna i en spiral, tätare ju fler de är.
    const spread = Math.max(pile.length, 26);
    if (R.isStore(pit)) pile.forEach((stone, i) => {
      const r = Math.sqrt((i + 0.35) / spread);
      const angle = i * 2.39996 + pit;
      place(stone, box.x + Math.cos(angle) * r * box.w * 0.36, box.y + Math.sin(angle) * r * box.h * 0.38, 1);
    });
    cells[pit].querySelector(".count").textContent = pile.length;
  }

  function arrangeAll(instant) {
    layer.classList.toggle("instant", instant);
    for (let pit = 0; pit < 14; pit++) arrange(pit);
    if (instant) {
      layer.getBoundingClientRect();
      layer.classList.remove("instant");
    }
  }

  // Handfull stenar som hålls ovanför en grop.
  function hold(stones, pit) {
    const box = wellBox(pit);
    stones.forEach((stone, i) => {
      const r = Math.sqrt((i + 0.3) / Math.max(stones.length, 5)) * box.w * 0.3;
      const angle = i * 2.39996;
      const mid = R.isStore(pit) ? 0 : box.h * 0.22;
      place(stone, box.x + Math.cos(angle) * r, box.y - mid + Math.sin(angle) * r, 1.18);
    });
  }

  function updateTurn() {
    const legal = busy ? [] : R.legalMoves(game);
    cells.forEach((cell, pit) => {
      const n = game.pits[pit];
      const owner = NAMES[R.ownerOf(pit)];
      if (R.isStore(pit)) {
        cell.setAttribute("aria-label", `${owner}:s bo, ${stenar(n)}`);
        return;
      }
      const playable = legal.includes(pit);
      cell.classList.toggle("playable", playable);
      cell.setAttribute("aria-disabled", String(!playable));
      cell.setAttribute("aria-label", `${owner}, grop ${(pit % 7) + 1}, ${stenar(n)}`);
    });
    document.querySelectorAll(".player").forEach((el) => {
      const active = !game.over && Number(el.dataset.player) === game.current;
      el.classList.toggle("active", active);
      el.querySelector(".turn").textContent = active ? "Din tur" : "";
    });
  }

  const say = (text) => { $("live").textContent = text; };

  function showBanner(text, player) {
    const banner = $("banner");
    banner.textContent = text;
    banner.style.setProperty("--me", `var(--p${player})`);
    banner.classList.remove("show");
    void banner.offsetWidth;
    banner.classList.add("show");
  }

  /* ---------- Spelets gång ---------- */

  function newGame({ stones = 4, mode = "classic", showCounts = false } = {}) {
    round++;
    busy = false;
    if (started) starter = 1 - starter; // turas om att börja
    started = false;
    game = R.createGame({ stones, starter, mode });
    $("mode-name").textContent = MODE_NAMES[mode];
    $("banner").classList.remove("show");
    cells.forEach((c) => c.classList.remove("just-stolen", "relay"));
    board.classList.toggle("show-counts", showCounts);
    layer.replaceChildren();
    layer.style.removeProperty("--move");
    let n = 0;
    piles = game.pits.map((count) =>
      Array.from({ length: count }, () => {
        const stone = document.createElement("div");
        stone.className = "stone";
        stone.style.setProperty("--glass", GLASS[(n * 5 + Math.floor(n / 6)) % GLASS.length]);
        n++;
        layer.append(stone);
        return stone;
      })
    );
    arrangeAll(true);
    updateTurn();
    say(`Nytt spel, ${MODE_NAMES[mode]}. ${NAMES[starter]} börjar.`);
  }

  async function performMove(pit) {
    if (busy || !R.legalMoves(game).includes(pit)) return;
    const result = R.play(game, pit);
    busy = true;
    started = true;
    sown = 0;
    due = 0;
    setTopSpeed(result.events);
    updateTurn();
    try {
      for (const event of result.events) await animate[event.type](event);
    } catch (reason) {
      if (reason === CANCELLED) return;
      throw reason;
    }
    game = result.state;
    busy = false;
    updateTurn();
    if (game.over) showResult();
    else {
      const extra = result.events.some((e) => e.type === "extra");
      say(extra ? `Extratur! ${NAMES[game.current]} spelar igen.` : `${NAMES[game.current]}:s tur.`);
    }
  }

  let hand = [];
  let sown = 0; // antal stenar som delats ut i det här draget

  const setPace = (ms) => layer.style.setProperty("--move", `${Math.round(ms)}ms`);

  async function moveToStore(from, store) {
    for (const pit of from) {
      const stones = piles[pit];
      piles[pit] = [];
      arrange(pit);
      piles[store].push(...stones);
    }
    setPace(600);
    arrange(store);
    await wait(650);
    layer.style.removeProperty("--move");
  }

  const animate = {
    async pickup({ pit, player, relay }) {
      const step = stepTime(sown);
      setPace(step * 0.8);
      if (relay) {
        // Draget fortsätter: visa varifrån innan stenarna plockas upp.
        cells[pit].style.setProperty("--turn", `var(--p${player})`);
        cells[pit].classList.add("relay");
        await wait(relayTime(step));
      }
      hand = piles[pit];
      piles[pit] = [];
      arrange(pit);
      hand.forEach((s) => s.classList.add("held"));
      hold(hand, pit);
      await wait(step);
      cells[pit].classList.remove("relay");
    },
    async sow({ pit }) {
      const step = stepTime(sown++);
      setPace(step * 0.8);
      hold(hand, pit);
      await wait(step * 0.6);
      const stone = hand.shift();
      if (!stone) return;
      stone.classList.remove("held");
      piles[pit].push(stone);
      arrange(pit);
      await wait(step * 0.4);
    },
    async steal({ player, from, store, count }) {
      await wait(200);
      from.forEach((pit) => cells[pit].classList.add("just-stolen"));
      showBanner("Stöld!", player);
      say(`Stöld! ${NAMES[player]} tar ${stenar(count)}.`);
      await wait(750);
      from.forEach((pit) => cells[pit].classList.remove("just-stolen"));
      await moveToStore(from, store);
    },
    async sweep({ from, store }) {
      await wait(500);
      await moveToStore(from, store);
    },
    async extra({ player }) {
      showBanner("Extratur!", player);
      await wait(800);
    },
    async end() {
      await wait(500);
    },
  };

  /* ---------- Rutor ---------- */

  function showResult() {
    const [a, b] = [game.pits[6], game.pits[13]];
    const draw = game.winner === "draw";
    $("end-title").textContent = draw ? "Oavgjort!" : `${NAMES[game.winner]} vinner!`;
    $("end-score").textContent = `${Math.max(a, b)}–${Math.min(a, b)}`;
    $("end-note").textContent = draw ? "Ni samlade lika många stenar." : `${NAMES[1 - game.winner]} fick ${stenar(Math.min(a, b))}.`;
    say(`Spelet är slut. ${$("end-title").textContent}`);
    document.querySelectorAll("dialog[open]").forEach((d) => d.close("cancel"));
    $("end-dialog").returnValue = "";
    $("end-dialog").showModal();
  }

  function askNewGame(first) {
    const inProgress = started && !game.over;
    const next = started ? 1 - starter : starter;
    $("new-warning").hidden = !inProgress;
    $("new-cancel").hidden = first === true;
    $("new-starter").textContent = `${NAMES[next]} börjar.`;
    const dialog = $("new-dialog");
    dialog.returnValue = "";
    dialog.showModal();
    dialog.querySelector("input:checked").focus();
  }

  $("open-new").addEventListener("click", () => askNewGame());
  $("open-rules").addEventListener("click", () => {
    $("rules-dialog").showModal();
    $("rules-dialog").scrollTop = 0; // börja uppifrån även när rutan är längre än skärmen
  });
  $("new-dialog").addEventListener("close", (e) => {
    if (e.target.returnValue === "start") {
      const chosen = (name) => e.target.querySelector(`input[name=${name}]:checked`).value;
      newGame({ stones: Number(chosen("stones")), mode: chosen("mode"), showCounts: $("show-counts").checked });
    }
  });
  $("end-dialog").addEventListener("close", (e) => {
    if (e.target.returnValue === "again") askNewGame();
  });

  /* ---------- Start ---------- */

  buildBoard();
  newGame();
  // Enter i formuläret ska starta spelet, inte avbryta.
  $("new-dialog").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.matches("input")) {
      e.preventDefault();
      $("new-dialog").close("start");
    }
  });
  new ResizeObserver(() => arrangeAll(true)).observe(board);
  askNewGame(true);
})();
