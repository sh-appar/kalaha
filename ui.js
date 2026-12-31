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
  const DEFAULT_NAMES = ["Spelare 1", "Spelare 2"];
  const names = loadNames();
  const MODE_NAMES = { classic: "Klassiskt", avalanche: "Lavin" };
  const GLASS = ["#c5304a", "#e0912a", "#2c9a69", "#3b6fd4", "#8c57c4", "#dcd8cc"];

  // Tempo. De första stenarna går i lugn takt, sedan går det gradvis fortare.
  // Blir draget ändå längre än MAX_MOVE höjs toppfarten tills det ryms.
  const STEP = 290; // millisekunder per sten
  const TOP_SPEED = 140; // så fort får det gå i vanliga fall, annars hinner man inte följa med
  const MAX_MOVE = 25000;
  let fastest = TOP_SPEED; // kortaste tid per sten i det här draget
  const stepTime = (sown) => Math.max(fastest, STEP * Math.pow(0.96, Math.max(0, sown - 12)));
  const relayTime = (step) => Math.max(fastest * 3, step * 1.4);

  function setTopSpeed(events) {
    const total = () => {
      let n = 0;
      return events.reduce((sum, e) => {
        if (e.type === "sow") return sum + stepTime(n++);
        if (e.type === "pickup") return sum + stepTime(n) + (e.relay ? relayTime(stepTime(n)) : 0);
        return sum;
      }, 0);
    };
    fastest = TOP_SPEED;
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

  /* ---------- Spelarnas namn ---------- */

  // Tomt eller ogiltigt namn ger "Spelare 1" eller "Spelare 2".
  function cleanName(text, player) {
    return String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 14).trim() || DEFAULT_NAMES[player];
  }

  // Namnen sparas i webbläsaren. Går inte det fungerar spelet ändå.
  function loadNames() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem("kalaha-names")); } catch { /* inget sparat */ }
    return [0, 1].map((p) => cleanName(saved?.[p], p));
  }

  function setNames(chosen) {
    chosen.forEach((name, p) => { names[p] = cleanName(name, p); });
    try { localStorage.setItem("kalaha-names", JSON.stringify(names)); } catch { /* går inte att spara */ }
  }

  function showNames() {
    document.querySelectorAll(".player strong, .bowl span").forEach((el) => {
      el.textContent = names[el.parentElement.dataset.player];
    });
  }

  // Annas, Lukas, Spelare 1:s
  const whose = (name) => (/[sxz]$/i.test(name) ? name : /\p{L}$/u.test(name) ? name + "s" : name + ":s");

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
    stone.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(scale * stone.size).toFixed(3)})`;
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

  // Knuffar platserna lite slumpvis så att högen inte ser uppritad ut, och
  // skiljer sedan stenarna åt igen så att de går att räkna.
  function scattered(pile) {
    const n = pile.length;
    const amount = n <= 5 ? 0.075 : n <= 10 ? 0.045 : n <= 15 ? 0.015 : 0;
    const points = spots(n).slice(0, n).map(([x, y], i) => [x + pile[i].nudge[0] * amount, y + pile[i].nudge[1] * amount]);
    if (n > 15) return points;
    for (let round = 0; round < 30; round++) {
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < i; j++) {
          const [a, b] = [points[i], points[j]];
          const apart = Math.hypot(a[0] - b[0], a[1] - b[1]) || 0.001;
          const push = ((pile[i].size + pile[j].size) * 0.1 - apart) / 2;
          if (push <= 0) continue;
          const [dx, dy] = [((a[0] - b[0]) / apart) * push, ((a[1] - b[1]) / apart) * push];
          a[0] += dx; a[1] += dy;
          b[0] -= dx; b[1] -= dy;
        }
        const out = Math.hypot(...points[i]) / 0.39; // håll stenen innanför gropens kant
        if (out > 1) points[i] = points[i].map((v) => v / out);
      }
    }
    return points;
  }

  function arrange(pit, count = piles[pit].length) {
    const box = wellBox(pit);
    const pile = piles[pit];
    if (!R.isStore(pit)) {
      const [cos, sin] = [Math.cos(pit * 1.7), Math.sin(pit * 1.7)]; // olika vridning per grop
      scattered(pile).forEach(([x, y], i) => {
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
    cells[pit].querySelector(".count").textContent = count;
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
      const owner = names[R.ownerOf(pit)];
      if (R.isStore(pit)) {
        cell.setAttribute("aria-label", `${whose(owner)} bo, ${stenar(n)}`);
        return;
      }
      const playable = legal.includes(pit);
      cell.classList.toggle("playable", playable);
      cell.setAttribute("aria-disabled", String(!playable));
      cell.setAttribute("aria-label", `${owner}, grop ${(pit % 7) + 1}, ${stenar(n)}`);
    });
    board.dataset.turn = game.over ? "" : game.current; // brädets kant glöder på den sidan
    document.querySelectorAll(".player").forEach((el) => {
      const active = !game.over && Number(el.dataset.player) === game.current;
      el.classList.toggle("active", active);
      el.querySelector(".turn").textContent = active ? "Din tur" : "";
    });
  }

  // Markerar gropen som spelades och var sista stenen hamnade.
  function markLastMove(from, to) {
    cells.forEach((cell, pit) => {
      cell.classList.toggle("last-from", pit === from);
      cell.classList.toggle("last-to", pit === to);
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
    showNames();
    $("mode-name").textContent = MODE_NAMES[mode];
    $("banner").classList.remove("show");
    cells.forEach((c) => c.classList.remove("just-stolen", "relay"));
    markLastMove();
    endFinale();
    board.classList.toggle("show-counts", showCounts);
    layer.replaceChildren();
    layer.style.removeProperty("--move");
    let n = 0;
    piles = game.pits.map((count) =>
      Array.from({ length: count }, () => {
        const stone = document.createElement("div");
        stone.className = "stone";
        stone.size = 0.9 + Math.random() * 0.12;
        const turn = Math.random() * Math.PI * 2;
        const far = Math.sqrt(Math.random());
        stone.nudge = [Math.cos(turn) * far, Math.sin(turn) * far];
        stone.style.setProperty("--glass", GLASS[(n * 5 + Math.floor(n / 6)) % GLASS.length]);
        n++;
        layer.append(stone);
        return stone;
      })
    );
    arrangeAll(true);
    updateTurn();
    say(`Nytt spel, ${MODE_NAMES[mode]}. ${names[starter]} börjar.`);
  }

  async function performMove(pit) {
    if (busy || !R.legalMoves(game).includes(pit)) return;
    const result = R.play(game, pit);
    busy = true;
    started = true;
    sown = 0;
    due = 0;
    markLastMove();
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
    markLastMove(pit, result.events.filter((e) => e.type === "sow").pop().pit);
    updateTurn();
    if (game.over) showResult();
    else {
      const extra = result.events.some((e) => e.type === "extra");
      say(extra ? `Extratur! ${names[game.current]} spelar igen.` : `${whose(names[game.current])} tur.`);
    }
  }

  /* ---------- Finalen: den med tom sida tar rubbet ---------- */

  // En bokstav i varje tom grop, alltså högst sex tecken. Kortare ord centreras.
  const FINALE_WORD = "RUBBET";

  function startFinale(player, from, store, text) {
    $("finale").textContent = text;
    $("finale").dataset.player = player;
    board.style.setProperty("--turn", `var(--p${player})`);
    board.dataset.turn = player;
    document.querySelectorAll(".player").forEach((el) => {
      el.classList.remove("active");
      el.querySelector(".turn").textContent = "";
    });
    for (const pit of from) {
      cells[pit].classList.add("prize");
      piles[pit].forEach((stone, i) => {
        stone.style.setProperty("--late", `${i * -90 - pit * 70}ms`);
        stone.classList.add("eager");
      });
    }
    cells[store].classList.add("prize");

    // Bokstäverna läses från vänster, eller uppifrån när brädet står på höjden.
    const place = (pit) => wellBox(pit).x + wellBox(pit).y;
    const pits = R.pitsOf(player).sort((a, b) => place(a) - place(b));
    const letters = [...FINALE_WORD];
    const first = Math.floor((pits.length - letters.length) / 2);
    letters.forEach((letter, i) => {
      const cell = cells[pits[first + i]];
      const ball = document.createElement("span");
      ball.className = "letter";
      ball.textContent = letter;
      ball.style.setProperty("--i", i);
      ball.style.setProperty("--tilt", `${[-9, 6, -5, 8, -7, 5][i]}deg`);
      cell.querySelector(".well").append(ball);
      cell.classList.add("lettered");
    });
    board.classList.add("finale");
  }

  function endFinale() {
    board.classList.remove("finale");
    board.querySelectorAll(".letter").forEach((ball) => ball.remove());
    cells.forEach((cell) => cell.classList.remove("prize", "lettered"));
    layer.querySelectorAll(".eager").forEach((stone) => stone.classList.remove("eager"));
  }

  let hand = [];
  let sown = 0; // antal stenar som delats ut i det här draget

  const setPace = (ms) => layer.style.setProperty("--move", `${Math.round(ms)}ms`);

  // Stenarna flyger en och en till boet och räknas när de landar.
  // Är de många går det fortare, så att det aldrig tar mycket mer än en sekund.
  async function moveToStore(from, store) {
    const mine = round;
    const flight = 420;
    const total = from.reduce((sum, pit) => sum + piles[pit].length, 0);
    const gap = Math.min(120, 1100 / total);
    let landed = piles[store].length;
    setPace(flight);
    for (const pit of from) {
      while (piles[pit].length) {
        const stone = piles[pit].pop();
        cells[pit].querySelector(".count").textContent = piles[pit].length;
        piles[store].push(stone);
        stone.classList.remove("eager");
        stone.classList.add("held");
        arrange(store, landed);
        setTimeout(() => {
          stone.classList.remove("held");
          if (mine === round) cells[store].querySelector(".count").textContent = ++landed;
        }, flight);
        await wait(gap);
      }
    }
    await wait(flight + 130);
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
      say(`Stöld! ${names[player]} tar ${stenar(count)}.`);
      await wait(750);
      from.forEach((pit) => cells[pit].classList.remove("just-stolen"));
      await moveToStore(from, store);
    },
    async sweep({ player, from, store, count }) {
      await wait(400);
      const text = `${names[player]} tar ${whose(names[1 - player])} ${count === 1 ? "sista sten" : `${count} sista stenar`}`;
      say(`${text}.`);
      startFinale(player, from, store, text);
      await wait(2300);
      await moveToStore(from, store);
      await wait(250);
      endFinale();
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
    $("end-title").textContent = draw ? "Oavgjort!" : `${names[game.winner]} vinner!`;
    $("end-note").textContent = verdict(a, b);
    $("end-score").setAttribute("aria-label", `${names[0]}: ${stenar(a)}. ${names[1]}: ${stenar(b)}.`);
    $("end-card").dataset.winner = game.winner;
    say(`Spelet är slut. ${$("end-title").textContent}`);
    document.querySelectorAll("dialog[open]").forEach((d) => d.close("cancel"));
    $("end-dialog").returnValue = "";
    $("end-dialog").showModal();
    celebrate([a, b], draw);
  }

  // Antalet stenar är alltid jämnt, så minsta möjliga skillnad är två.
  function verdict(a, b) {
    const diff = Math.abs(a - b);
    const share = diff / (a + b);
    if (diff === 0) return "Ni samlade lika många stenar.";
    if (diff === 2) return "Med minsta möjliga marginal!";
    if (share <= 0.17) return "En jämn match.";
    if (share <= 0.5) return "En klar seger.";
    return "Total utklassning!";
  }

  // Räknar upp poängen i samma takt för båda, så att vinnaren går om till sist,
  // och låter glaskulor regna bakom rutan. Avbryts när rutan stängs.
  let frame = 0;
  function celebrate(scores, draw) {
    cancelAnimationFrame(frame);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bowls = [...document.querySelectorAll("#end-score .bowl")];
    const most = Math.max(...scores);
    const canvas = $("rain");
    const pen = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const [width, height] = [innerWidth, innerHeight];
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    pen.scale(dpr, dpr);
    const card = $("end-card");
    const [left, top, right] = [card.offsetLeft, card.offsetTop, card.offsetLeft + card.offsetWidth];

    const showScores = (part) => bowls.forEach((bowl, p) => {
      bowl.querySelector("b").textContent = Math.min(scores[p], Math.round(most * part));
      bowl.classList.toggle("won", part === 1 && !draw && scores[p] === most);
    });
    showScores(calm ? 1 : 0);
    if (calm) return;

    const size = Math.max(9, Math.min(16, width / 60)); // kulans radie
    const balls = draw ? [] : Array.from({ length: Math.round(Math.min(90, 30 + width / 20)) }, (_, i) => ({
      x: Math.random() * width,
      y: -size - Math.random() * height * 0.3,
      vx: (Math.random() - 0.5) * 260,
      vy: 0,
      r: size * (0.8 + Math.random() * 0.4),
      wait: Math.random() * 1.3,
      image: glassBall(GLASS[i % GLASS.length], size * 2 * dpr),
    }));

    const begin = performance.now();
    let last = begin;
    function tick(now) {
      const time = Math.max(0, now - begin) / 1000;
      const dt = Math.min(0.033, Math.max(0, now - last) / 1000);
      last = now;
      showScores(Math.min(1, Math.max(0, time - 0.3) / 1.6));
      pen.clearRect(0, 0, width, height);
      pen.globalAlpha = Math.max(0, Math.min(1, (3.6 - time) / 0.6));
      for (const ball of balls) {
        if (time < ball.wait) continue;
        const before = ball.y + ball.r;
        ball.vy += 2000 * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        const onCard = before <= top && ball.x > left && ball.x < right;
        const floor = (onCard ? top : height) - ball.r;
        if (ball.y > floor && ball.vy > 0) {
          ball.y = floor;
          ball.vy *= -0.55;
        }
        pen.drawImage(ball.image, ball.x - ball.r, ball.y - ball.r, ball.r * 2, ball.r * 2);
      }
      if (time < 3.6) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  }

  // En färdigritad glaskula, i samma stil som stenarna på brädet.
  function glassBall(color, size) {
    const image = document.createElement("canvas");
    image.width = image.height = Math.ceil(size);
    const pen = image.getContext("2d");
    pen.scale(image.width, image.width);
    const layerOn = (x, y, r, stops) => {
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      stops.forEach(([at, c]) => g.addColorStop(at, c));
      pen.fillStyle = g;
      pen.beginPath();
      pen.arc(0.5, 0.5, 0.49, 0, Math.PI * 2);
      pen.fill();
    };
    layerOn(0.5, 0.5, 0.5, [[0, color], [1, color]]);
    layerOn(0.64, 0.76, 0.85, [[0, "rgb(255 255 255 / .45)"], [0.42, "rgb(255 255 255 / 0)"], [0.43, "rgb(0 0 0 / 0)"], [1, "rgb(0 0 0 / .5)"]]);
    layerOn(0.32, 0.26, 0.32, [[0, "rgb(255 255 255 / .95)"], [0.22, "rgb(255 255 255 / .9)"], [0.5, "rgb(255 255 255 / .25)"], [1, "rgb(255 255 255 / 0)"]]);
    return image;
  }

  const nameFields = [$("name-0"), $("name-1")];

  function showStarter() {
    const next = started ? 1 - starter : starter;
    $("new-starter").textContent = `${cleanName(nameFields[next].value, next)} börjar.`;
  }
  nameFields.forEach((field) => field.addEventListener("input", showStarter));

  function askNewGame(first) {
    const inProgress = started && !game.over;
    $("new-warning").hidden = !inProgress;
    $("new-cancel").hidden = first === true;
    nameFields.forEach((field, p) => { field.value = names[p] === DEFAULT_NAMES[p] ? "" : names[p]; });
    showStarter();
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
      setNames(nameFields.map((field) => field.value));
      newGame({ stones: Number(chosen("stones")), mode: chosen("mode"), showCounts: $("show-counts").checked });
    }
  });
  $("end-dialog").addEventListener("close", (e) => {
    cancelAnimationFrame(frame);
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
