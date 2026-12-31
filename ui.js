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
  const GLASS = ["#c5304a", "#e0912a", "#2c9a69", "#3b6fd4", "#8c57c4", "#dcd8cc"];
  const STEP = 290; // millisekunder per sten som delas ut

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
  function wait(ms) {
    const mine = round;
    return new Promise((done, cancel) =>
      setTimeout(() => (mine === round ? done() : cancel(CANCELLED)), ms)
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

  // Sprider stenarna i en spiral, tätare ju fler de är.
  function arrange(pit) {
    const box = wellBox(pit);
    const pile = piles[pit];
    const spread = Math.max(pile.length, R.isStore(pit) ? 26 : 6);
    pile.forEach((stone, i) => {
      const r = Math.sqrt((i + 0.35) / spread);
      const angle = i * 2.39996 + pit;
      place(stone, box.x + Math.cos(angle) * r * box.w * 0.34, box.y + Math.sin(angle) * r * box.h * 0.36, 1);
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

  function newGame(stones) {
    round++;
    busy = false;
    if (started) starter = 1 - starter; // turas om att börja
    started = false;
    game = R.createGame({ stones, starter });
    $("banner").classList.remove("show");
    cells.forEach((c) => c.classList.remove("just-stolen"));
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
    say(`Nytt spel. ${NAMES[starter]} börjar.`);
  }

  async function performMove(pit) {
    if (busy || !R.legalMoves(game).includes(pit)) return;
    const result = R.play(game, pit);
    busy = true;
    started = true;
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

  async function moveToStore(from, store) {
    for (const pit of from) {
      const stones = piles[pit];
      piles[pit] = [];
      arrange(pit);
      piles[store].push(...stones);
    }
    layer.style.setProperty("--move", "600ms");
    arrange(store);
    await wait(650);
    layer.style.removeProperty("--move");
  }

  const animate = {
    async pickup({ pit }) {
      hand = piles[pit];
      piles[pit] = [];
      arrange(pit);
      hand.forEach((s) => s.classList.add("held"));
      hold(hand, pit);
      await wait(STEP);
    },
    async sow({ pit }) {
      hold(hand, pit);
      await wait(STEP * 0.6);
      const stone = hand.shift();
      if (!stone) return;
      stone.classList.remove("held");
      piles[pit].push(stone);
      arrange(pit);
      await wait(STEP * 0.4);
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
  $("open-rules").addEventListener("click", () => $("rules-dialog").showModal());
  $("new-dialog").addEventListener("close", (e) => {
    if (e.target.returnValue === "start") {
      newGame(Number(e.target.querySelector("input:checked").value));
    }
  });
  $("end-dialog").addEventListener("close", (e) => {
    if (e.target.returnValue === "again") askNewGame();
  });

  /* ---------- Start ---------- */

  buildBoard();
  newGame(4);
  // Enter i formuläret ska starta spelet, inte avbryta.
  $("new-dialog").addEventListener("keydown", (e) => {
    if (e.key === "Enter" && e.target.name === "stones") {
      e.preventDefault();
      $("new-dialog").close("start");
    }
  });
  new ResizeObserver(() => arrangeAll(true)).observe(board);
  askNewGame(true);
})();
