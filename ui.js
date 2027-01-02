/*
 * Allt som syns och händer på skärmen. Reglerna finns i rules.js,
 * loggans och siffrornas former i glyphs.js.
 *
 * Sidan har två lägen: startskärmen (#page.start) och spelet (#page.play).
 * Alla drag går genom performMove(pit). I version 2 kan ett drag som kommer
 * från en annan enhet skickas in där på samma sätt som ett klick.
 */
(function () {
  "use strict";
  const R = window.KalahaRules;
  const G = window.KalahaGlyphs;
  const $ = (id) => document.getElementById(id);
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

  const page = $("page");
  const board = $("board");
  const layer = $("stones");
  const cells = [];
  const fields = [0, 1].map((p) => document.querySelector(`.who[data-p="${p}"] input`));
  const tags = [0, 1].map((p) => document.querySelector(`.who[data-p="${p}"] .tag`));
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const upright = matchMedia("(max-aspect-ratio: 9/10), (max-width: 640px) and (orientation: portrait)");

  let game = null; // ronden som pågår, eller null
  let match = null; // matchen som ronden hör till, eller null när man spelar bara en
  let pending = null; // läget efter draget som just nu visas på skärmen
  let starter = 0; // vem som började den här ronden
  let lastStarter = 1; // vem som började den senaste ronden eller matchen där någon gjorde ett drag
  let last = null; // [från, till] för senaste draget
  let stones = []; // alla stenar (element) på brädet
  let perPit = 0; // hur många stenar per grop som ligger framme
  let piles = []; // piles[grop] = stenarna som ligger där
  let busy = false;
  let round = 0; // ökar när ronden lämnas, så att pågående animationer avbryts

  const playing = () => page.classList.contains("play");
  // Finns det något att gå tillbaka till? En match pågår även mellan ronderna.
  const ongoing = () => game !== null && (!game.over || (match !== null && match.winner === null));

  // Väntar, men avbryter hela draget om ronden har lämnats under tiden.
  const CANCELLED = Symbol("avbrutet");
  // Räknar från när förra väntan skulle ha tagit slut, så att små
  // förseningar inte läggs ihop under långa drag.
  let due = 0;
  function wait(ms) {
    const mine = round;
    const now = performance.now();
    due = Math.max(due, now - 100) + ms;
    const end = due;
    return new Promise((done, cancel) => {
      const finish = () => {
        // Medan någon läser reglerna står draget still, och resten av väntan
        // kommer när de har stängts.
        if (rules.open) {
          const left = Math.max(0, end - rulesOpened);
          rules.addEventListener("close", () => setTimeout(finish, left), { once: true });
        } else if (mine === round) done();
        else cancel(CANCELLED);
      };
      setTimeout(finish, Math.max(0, end - now));
    });
  }

  const say = (text) => { $("live").textContent = text; };
  const glyph = (c) => `<svg class="g" viewBox="0 0 100 100" aria-hidden="true">${G[c].map((d) => `<path d="${d}"/>`).join("")}</svg>`;
  const picked = (name) => document.querySelector(`input[name=${name}]:checked`).value;

  /* ---------- Spelarnas namn ---------- */

  const tidy = (text) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, 14).trim();
  const nameOf = (p) => tidy(fields[p].value) || `Spelare ${p + 1}`;
  // Heter båda likadant läggs färgen till.
  const hue = (p) => (nameOf(0).toLowerCase() === nameOf(1).toLowerCase() ? [" (gul)", " (blå)"][p] : "");
  const who = (p) => nameOf(p) + hue(p);
  // Annas, Lukas, Spelare 1:s
  const genitive = (name) => (/[sxz]$/i.test(name) ? name : /\p{L}$/u.test(name) ? name + "s" : name + ":s");
  const whose = (p) => genitive(nameOf(p)) + hue(p);

  const stenar = (n) => n + (n === 1 ? " sten" : " stenar");

  /* ---------- Det som sparas i webbläsaren ---------- */

  // Namn, val och ronden eller matchen som pågår. Går det inte att spara fungerar spelet ändå.
  const KEY = "kalaha";

  function save() {
    const state = pending || game;
    try {
      localStorage.setItem(KEY, JSON.stringify({
        names: fields.map((f) => f.value),
        stones: picked("stones"),
        mode: picked("mode"),
        match: picked("match"),
        lastStarter,
        // En match sparas även när ronden är slut, så att ställningen finns kvar.
        round: state && (match || !state.over) ? { state, starter, last, match } : null,
      }));
    } catch { /* går inte att spara */ }
  }

  function load() {
    const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
    const saved = read(KEY);
    const names = saved?.names ?? read("kalaha-names"); // det senare är från förra versionen
    fields.forEach((f, p) => { f.value = tidy(names?.[p]); });
    if (!saved) return;
    if (saved.lastStarter === 0) lastStarter = 0;
    for (const name of ["stones", "mode", "match"]) {
      document.querySelectorAll(`input[name=${name}]`).forEach((r) => { if (r.value === saved[name]) r.checked = true; });
    }
    const held = saved.round?.match ?? null;
    if (held && !R.isMatch(held)) return;
    const over = held !== null && (held.next !== null || held.winner !== null);
    if (!sound(saved.round?.state, over)) return;
    const { mode, stones, pits, current } = saved.round.state;
    game = { mode, stones, pits, current, over, winner: !over ? null : pits[6] === pits[13] ? "draw" : pits[6] > pits[13] ? 0 : 1 };
    match = held;
    starter = saved.round.starter === 1 ? 1 : 0;
    const isPit = (pit) => Number.isInteger(pit) && pit >= 0 && pit < 14;
    last = Array.isArray(saved.round.last) && saved.round.last.every(isPit) ? saved.round.last : null;
  }

  // Är den sparade ronden hel? Är den slut ska alla stenar ligga i bona,
  // annars ska det gå att spela vidare.
  function sound(s, over) {
    return Boolean(s) && R.MODES.includes(s.mode) && R.STONE_OPTIONS.includes(s.stones) && (s.current === 0 || s.current === 1) &&
      Array.isArray(s.pits) && s.pits.length === 14 && s.pits.every((n) => Number.isInteger(n) && n >= 0) &&
      s.pits.reduce((a, b) => a + b, 0) === s.stones * 12 && [0, 1].every((p) => R.pitsOf(p).some((i) => s.pits[i] > 0) !== over);
  }

  /* ---------- Brädet ---------- */

  function buildBoard() {
    for (const pit of [13, 12, 11, 10, 9, 8, 7, 0, 1, 2, 3, 4, 5, 6]) {
      const owner = R.ownerOf(pit);
      const store = R.isStore(pit);
      const cell = document.createElement(store ? "div" : "button");
      cell.className = store ? "cell store" : "cell";
      cell.dataset.owner = owner;
      cell.dataset.pit = pit;
      // Kolumn och rad på bredden (--c, --r) och på höjden (--mc, --mr).
      const spot = store
        ? [pit === 6 ? 8 : 1, "1 / 3", "1 / 3", pit === 6 ? 1 : 8]
        : owner === 0 ? [pit + 2, 2, 2, 7 - pit] : [14 - pit, 1, 1, pit - 5];
      ["--c", "--r", "--mc", "--mr"].forEach((name, i) => cell.style.setProperty(name, spot[i]));
      cell.innerHTML = '<span class="well"></span>' + (store ? '<span class="num"></span>' : "");
      if (store) cell.setAttribute("role", "img");
      else {
        cell.type = "button";
        cell.addEventListener("click", () => performMove(pit));
      }
      board.insertBefore(cell, $("banner"));
      cells[pit] = cell;
    }
  }

  function showScore(store, count) {
    const num = cells[store].querySelector(".num");
    if (num.dataset.n === String(count)) return;
    num.dataset.n = count;
    num.innerHTML = [...String(count)].map(glyph).join("");
  }

  // Skålens mitt och storlek. Påverkas inte av att den växer under muspekaren.
  function wellBox(pit) {
    const cell = cells[pit];
    const w = cell.querySelector(".well");
    return {
      x: cell.offsetLeft + w.offsetLeft + w.offsetWidth / 2,
      y: cell.offsetTop + w.offsetTop + w.offsetHeight / 2,
      w: w.offsetWidth,
      h: w.offsetHeight,
    };
  }

  const at = ([x, y], scale, lift = 0) => `translate(${x.toFixed(1)}px, ${(y - lift).toFixed(1)}px) scale(${scale.toFixed(3)})`;
  function place(stone, x, y, scale) {
    stone.style.transform = at([x, y], scale * stone.size);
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

  // Så ligger stenarna när en rond börjar. De fyra första ligger likadant
  // oavsett om man väljer 4 eller 6, så att bara de nya rör sig.
  const DEALT = [[-.11, -.1], [.11, -.08], [.08, .13], [-.13, .11], [.3, .03], [-.02, .32]];

  // Var varje sten i gropen ska ligga.
  function targets(pit) {
    const box = wellBox(pit);
    const pile = piles[pit];
    if (R.isStore(pit)) {
      // I bona sprids stenarna i en spiral, tätare ju fler de är.
      const spread = Math.max(pile.length, 26);
      return pile.map((_, i) => {
        const r = Math.sqrt((i + 0.35) / spread);
        const angle = i * 2.39996 + pit;
        return [box.x + Math.cos(angle) * r * box.w * 0.36, box.y + Math.sin(angle) * r * box.h * 0.38];
      });
    }
    const points = pile.dealt === pile.length
      ? pile.map((stone, i) => DEALT[i].map((v, axis) => v + stone.nudge[axis] * 0.025))
      : scattered(pile);
    const [cos, sin] = [Math.cos(pit * 1.7), Math.sin(pit * 1.7)]; // olika vridning per grop
    return points.map(([x, y]) => [box.x + (x * cos - y * sin) * box.w, box.y + (x * sin + y * cos) * box.w]);
  }

  function arrange(pit, count = piles[pit].length) {
    targets(pit).forEach(([x, y], i) => { if (piles[pit][i]) place(piles[pit][i], x, y, 1); });
    if (R.isStore(pit)) showScore(pit, count);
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

  /* ---------- Stenarna på startskärmen ---------- */

  // Stenarna ligger i ordning: varannan hör till nedre raden och ligger där
  // redan på startskärmen, så att man ser vad man har valt. Resten väntar i
  // bona tills ronden startar.
  function deal() {
    const dealt = Array.from({ length: 14 }, () => []);
    stones.forEach((stone, i) => {
      const column = (i >> 1) % 6;
      dealt[i % 2 ? 12 - column : column].push(stone);
    });
    dealt.forEach((pile, pit) => { if (!R.isStore(pit)) pile.dealt = pile.length; });
    return dealt;
  }

  function waitingSpot(i) {
    const k = i >> 1;
    const cell = cells[k % 2 ? 13 : 6];
    const j = k >> 1;
    const r = Math.sqrt((j + 0.35) / 26);
    const angle = j * 2.39996 + (k % 2);
    return [
      cell.offsetLeft + cell.offsetWidth * (0.5 + Math.cos(angle) * r * 0.37),
      cell.offsetTop + cell.offsetHeight * (0.5 + Math.sin(angle) * r * 0.39),
    ];
  }

  // Lägger alla stenar där de hör hemma i det läge sidan är i.
  function lay(instant) {
    layer.classList.toggle("instant", instant);
    if (playing()) for (let pit = 0; pit < 14; pit++) arrange(pit);
    else {
      const real = piles;
      piles = deal();
      R.pitsOf(0).forEach((pit) => arrange(pit));
      piles = real;
      stones.forEach((stone, i) => { if (i % 2) place(stone, ...waitingSpot(i), 1); });
    }
    if (instant) {
      layer.getBoundingClientRect();
      layer.classList.remove("instant");
    }
  }

  // Ändrar antalet stenar på brädet. De som redan ligger där rör sig inte.
  // Ger tillbaka de nya stenarna, som sedan kan trilla ner med drop().
  function stock(count) {
    perPit = count;
    for (const stone of stones.splice(count * 12)) {
      if (calm.matches) { stone.remove(); continue; }
      stone.animate(
        [{}, { translate: `0 ${cells[0].offsetWidth * -0.22}px`, opacity: 0 }],
        { duration: 160, easing: "cubic-bezier(.4, 0, 1, 1)", fill: "forwards" }
      ).onfinish = () => stone.remove();
    }
    const fresh = [];
    while (stones.length < count * 12) {
      const i = stones.length;
      const stone = document.createElement("div");
      stone.className = "stone glass";
      stone.size = 0.9 + Math.random() * 0.12;
      const turn = Math.random() * Math.PI * 2;
      const far = Math.sqrt(Math.random());
      stone.nudge = [Math.cos(turn) * far, Math.sin(turn) * far];
      stone.style.transition = "none"; // tas bort i drop()
      stone.style.setProperty("--g", GLASS[(i * 5 + Math.floor(i / 12)) % GLASS.length]);
      stones.push(stone);
      fresh.push([stone, i]);
      layer.append(stone);
    }
    return fresh;
  }

  function drop(fresh) {
    layer.getBoundingClientRect();
    const up = cells[0].offsetWidth;
    for (const [stone, i] of fresh) {
      stone.style.transition = "";
      if (calm.matches) continue;
      const k = i >> 1;
      const fall = "cubic-bezier(.5, 0, .9, .5)";
      stone.animate([
        { translate: `0 ${-up * 0.5}px`, opacity: 0, easing: fall },
        { translate: `0 ${-up * 0.35}px`, opacity: 1, offset: 0.2, easing: fall },
        { translate: "0 0", offset: 0.55, easing: "cubic-bezier(.1, .7, .5, 1)" },
        { translate: `0 ${-up * 0.06}px`, offset: 0.76, easing: "cubic-bezier(.5, 0, .9, .4)" },
        { translate: "0 0" },
      ], { duration: 360, delay: (k % 6) * 22 + (Math.floor(k / 6) % 2) * 55, fill: "backwards" });
    }
  }

  // Fördelar stenarna efter hur ronden ser ut just nu.
  function setPiles() {
    let i = 0;
    piles = game.pits.map((count) => stones.slice(i, (i += count)));
  }

  // Starten: så länge tar den, och så dags lyfter sten nummer k.
  const LEAD = 60;
  const SPREAD = 430;
  const FLIGHT = 600;
  const leaves = (k) => LEAD + (k * SPREAD) / (perPit * 6);

  // Stenarna hoppar ur bona, landar i de övre groparna och studsar till.
  // När man spelar igen ligger alla i bona och hoppar därifrån (origins).
  function pour(origins) {
    const pit = cells[0].offsetWidth;
    for (const to of origins ? [...R.pitsOf(0), ...R.pitsOf(1)] : R.pitsOf(1)) targets(to).forEach((b, nr) => {
      const stone = piles[to][nr];
      const i = stones.indexOf(stone);
      const a = origins ? origins[i] : waitingSpot(i);
      const z = stone.size;
      const mid = [(a[0] + b[0]) / 2, Math.min(a[1], b[1])];
      stone.style.zIndex = 2;
      stone.animate([
        { transform: at(a, z), easing: "cubic-bezier(.2, .7, .5, 1)" },
        { transform: at(mid, z * 1.3, pit * 0.75), offset: 0.34, easing: "cubic-bezier(.5, 0, .9, .5)" },
        { transform: at(b, z), offset: 0.62, easing: "cubic-bezier(.1, .7, .5, 1)" },
        { transform: at(b, z * 1.05, pit * 0.16), offset: 0.8, easing: "cubic-bezier(.5, 0, .9, .4)" },
        { transform: at(b, z) },
      ], { duration: FLIGHT, delay: leaves(i >> 1), fill: "backwards" }).onfinish = () => { stone.style.zIndex = ""; };
    });
  }

  // KALAHA i övre raden. Läses från vänster, eller uppifrån när brädet står på
  // höjden. Varje bokstav slås bort av stenen som landar på den (--d).
  function drawTitle() {
    board.querySelectorAll(".title-letter").forEach((letter) => letter.remove());
    const row = R.pitsOf(1);
    (upright.matches ? row : row.reverse()).forEach((pit, i) => {
      const letter = document.createElement("span");
      letter.className = "title-letter";
      letter.style.setProperty("--d", `${Math.round(leaves(12 - pit) + FLIGHT * 0.5)}ms`);
      letter.innerHTML = glyph("KALAHA"[i]);
      cells[pit].append(letter);
    });
  }

  /* ---------- Vems tur det är ---------- */

  // Namn som inte får plats krymper i stället för att kapas.
  function fit(el, room, need) {
    el.style.removeProperty("--fit");
    const [have, want] = [room(), need()];
    if (want <= have) return;
    const size = parseFloat(getComputedStyle(el).fontSize);
    el.style.setProperty("--fit", `${Math.max(11, Math.floor(((size * have) / want) * 10) / 10 - 0.2)}px`);
  }

  const ruler = document.createElement("canvas").getContext("2d");
  function fitNames() {
    for (const field of fields) {
      if (!field.offsetWidth) continue;
      fit(field, () => field.clientWidth - 2, () => {
        const s = getComputedStyle(field);
        ruler.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
        return ruler.measureText(field.value).width;
      });
    }
    for (const tag of tags) {
      const [name, turn] = [tag.querySelector("b"), tag.querySelector("i")];
      if (!name || !tag.offsetWidth) continue;
      if (turn) {
        // "Din tur" visas bara när hela namnet får plats intill.
        turn.hidden = false;
        name.style.removeProperty("--fit");
        turn.hidden = tag.scrollWidth > tag.parentElement.clientWidth || tag.scrollWidth > tag.clientWidth + 1;
      }
      fit(name, () => tag.parentElement.clientWidth - (tag.scrollWidth - name.offsetWidth), () => name.offsetWidth);
    }
  }

  const bold = (text) => Object.assign(document.createElement("b"), { textContent: text });

  function showTags(active) {
    tags.forEach((tag, p) => {
      tag.replaceChildren(bold(nameOf(p)));
      tag.classList.toggle("on", p === active);
      if (p === active) tag.insertAdjacentHTML("beforeend", " <i>Din tur</i>");
    });
    fitNames();
  }

  // Uppdaterar allt som beror på vems tur det är, i båda lägena.
  function refresh() {
    const play = playing();
    const next = 1 - lastStarter;
    const turn = !play ? next : game.over ? null : game.current;
    const legal = play && !busy ? R.legalMoves(game) : [];
    board.dataset.turn = turn ?? ""; // brädets kant glöder på den sidan
    if (turn !== null) page.style.setProperty("--turn", `var(--p${turn})`);
    board.inert = !play;
    cells.forEach((cell, pit) => {
      const count = play ? game.pits[pit] : 0;
      if (R.isStore(pit)) {
        cell.setAttribute("aria-label", `${whose(R.ownerOf(pit))} bo, ${stenar(count)}`);
        return;
      }
      const playable = legal.includes(pit);
      cell.classList.toggle("playable", playable);
      cell.setAttribute("aria-disabled", String(!playable));
      cell.tabIndex = playable ? 0 : -1;
      cell.setAttribute("aria-label", `${who(R.ownerOf(pit))}, grop ${(pit % 7) + 1}, ${stenar(count)}`);
    });
    showTags(turn);
    $("first").replaceChildren(bold(who(next)), " börjar");
    if (ongoing()) $("first").insertAdjacentHTML("beforeend", `<span>${match ? "Matchen" : "Ronden"} ni spelar nu avslutas då.</span>`);
    $("result").hidden = !game?.over;
    page.classList.toggle("over", play && game.over);
    $("back").hidden = !ongoing();
    $("back").textContent = match ? "Tillbaka till matchen" : "Tillbaka till ronden";
    page.classList.toggle("resume", ongoing());
    if (game) $("word").querySelector("i").textContent = MODE_NAMES[game.mode] + (match ? `, rond ${match.round}` : "");
  }

  // Markerar gropen som spelades och var sista stenen hamnade.
  function markLastMove(from, to) {
    cells.forEach((cell, pit) => {
      cell.classList.toggle("last-from", pit === from);
      cell.classList.toggle("last-to", pit === to);
    });
  }

  // Med under = true ligger skylten under slanten i stället för mitt på brädet.
  function showBanner(text, player, under = false) {
    const banner = $("banner");
    banner.classList.toggle("under", under);
    banner.textContent = text;
    banner.style.setProperty("--me", `var(--p${player})`);
    banner.classList.remove("show");
    void banner.offsetWidth;
    banner.classList.add("show");
  }

  /* ---------- Mellan startskärmen och spelet ---------- */

  let moving;
  let opening = 0; // timer medan stenarna hoppar på plats, annars 0

  // Byter läge. Brädet glider från sin gamla plats och storlek.
  function go(to, { pouring = false, glide = true, origins } = {}) {
    const from = board.getBoundingClientRect();
    clearTimeout(opening);
    opening = 0;
    busy = false;
    for (const stone of stones) {
      stone.getAnimations().forEach((a) => a.cancel());
      stone.style.zIndex = "";
    }
    board.classList.toggle("still", to === "play" && !pouring); // bona byter storlek direkt
    page.classList.remove("start", "play");
    page.classList.add(to);
    const animated = pouring && !calm.matches;
    busy = animated; // brädet är låst tills stenarna har landat
    refresh();
    const now = board.getBoundingClientRect();
    if (glide && !calm.matches) {
      const root = document.documentElement;
      root.classList.add("moving");
      clearTimeout(moving);
      moving = setTimeout(() => root.classList.remove("moving"), 600);
      board.animate([
        { transform: `translate(${from.left - now.left}px, ${from.top - now.top}px) scale(${from.height / now.height})` },
        { transform: "none" },
      ], { duration: 450, easing: "cubic-bezier(.2, .8, .25, 1)" });
    }
    lay(true);
    board.classList.remove("still");
    if (animated) {
      pour(origins);
      opening = setTimeout(() => { opening = 0; busy = false; refresh(); focusPit(); }, LEAD + SPREAD + FLIGHT);
    }
    scrollTo(0, 0);
  }

  // Flyttar fokus till första spelbara gropen, om det inte är någon annanstans.
  function focusPit(force) {
    const active = document.activeElement;
    if (!force && active !== document.body && !board.contains(active)) return;
    if (active?.classList.contains("playable")) return;
    const first = R.legalMoves(game)[0];
    if (first !== undefined) cells[first].focus({ preventScroll: true });
  }

  // Utan argument gäller valen på startskärmen. Spela igen och Nästa rond
  // skickar med den avslutade rondens val, och då går stenarna direkt från
  // bona till groparna.
  function start(again) {
    const { stones: count, mode } = again ?? { stones: Number(picked("stones")), mode: picked("mode") };
    const origins = again && stones.map((stone) => {
      const spot = new DOMMatrix(stone.style.transform);
      return [spot.e, spot.f];
    });
    if (again && match?.next) match = R.nextRound(match);
    else match = (again ? match : picked("match") === "three") ? R.createMatch(1 - lastStarter) : null;
    starter = match ? match.starter : 1 - lastStarter;
    game = R.createGame({ stones: count, starter, mode });
    last = null;
    piles = deal();
    markLastMove();
    drawTitle();
    save();
    go("play", { pouring: true, glide: !again, origins });
    focusPit(true);
    say(`${match ? `Bäst av tre, rond ${match.round}` : "Ny rond"}, ${MODE_NAMES[game.mode]}. ${who(starter)} börjar.`);
  }

  // Spela igen, Nästa rond, Spela om ronden och Ny match.
  function playOn() {
    if (match?.next?.why === "coin") toss(match.next.starter);
    else start(game);
  }

  /* ---------- Slantsinglingen före rond tre ---------- */

  // Vem som börjar är redan bestämt och sparat (match.next). Slanten visar det
  // bara, så det går inte att kasta om genom att ladda om sidan.
  let tossBegan = null; // när slanten kastades, eller null när ingen kastas

  // Bitarna i slantens tjocklek, och sist en sida i varje spelares färg.
  $("coin").firstElementChild.innerHTML = "<i></i>".repeat(6) + [0, 1].map((p) => `<span data-player="${p}">${glyph("K")}</span>`).join("");

  async function toss(player) {
    const coin = $("coin");
    tossBegan = performance.now();
    due = 0;
    busy = true;
    $("result").hidden = true;
    document.activeElement?.blur(); // ingen markerad grop medan slanten snurrar
    coin.hidden = false;
    const landed = `rotateX(${player * 180}deg)`;
    coin.firstElementChild.style.transform = landed;
    if (!calm.matches) {
      const up = cells[0].offsetWidth;
      const [rise, fall] = ["cubic-bezier(.15, .6, .5, 1)", "cubic-bezier(.5, 0, .85, .4)"];
      coin.animate([
        { transform: `translateY(${up * 0.5}px) scale(.5)`, opacity: 0, easing: rise },
        { opacity: 1, offset: 0.1 },
        { transform: `translateY(${-up * 0.55}px) scale(1.25)`, offset: 0.45, easing: fall },
        { transform: "none", offset: 0.82, easing: "ease-out" },
        { transform: `translateY(${-up * 0.1}px)`, offset: 0.9, easing: "ease-in" },
        { transform: "none" },
      ], { duration: 1900 });
      coin.firstElementChild.animate([
        { transform: `rotateX(${player * 180 - 1800}deg)` },
        { transform: landed, offset: 0.82 },
        { transform: landed },
      ], { duration: 1900 });
    }
    try {
      await wait(calm.matches ? 200 : 1900);
      showBanner(`${who(player)} börjar!`, player, true);
      await wait(1300);
    } catch (reason) {
      if (reason === CANCELLED) return;
      throw reason;
    }
    endToss();
    start(game);
  }

  function endToss() {
    tossBegan = null;
    $("coin").hidden = true;
    $("coin").getAnimations({ subtree: true }).forEach((a) => a.cancel());
    $("banner").classList.remove("show");
  }

  function back() {
    if (!ongoing()) return;
    const fresh = perPit === game.stones ? [] : stock(game.stones);
    // Har antalet ändrats på startskärmen kan stenar i högarna vara utbytta.
    const present = new Set(stones);
    if (piles.flat().length !== stones.length || piles.flat().some((stone) => !present.has(stone))) setPiles();
    go("play");
    drop(fresh);
    if (game.over) { // mellan två ronder
      showResult(false);
      return;
    }
    focusPit(true);
    say(`${match ? "Matchen" : "Ronden"} fortsätter. ${whose(game.current)} tur.`);
  }

  // Lämnar spelet. Ett drag som pågår räknas som gjort.
  function leave() {
    if (tossBegan !== null) {
      round++;
      endToss();
    }
    if (pending) {
      round++;
      game = pending;
      pending = null;
      busy = false;
      tidyBoard();
      setPiles();
      if (game.over) {
        refresh();
        lay(true);
        showResult();
        return;
      }
    }
    if (!ongoing()) {
      game = match = null;
      save();
    }
    const wanted = Number(picked("stones"));
    const fresh = perPit === wanted ? [] : stock(wanted);
    markLastMove(...(last ?? []));
    go("start");
    drop(fresh);
    say("");
    (ongoing() ? $("back") : $("go")).focus({ preventScroll: true });
  }

  // Tar bort allt som ett avbrutet drag kan ha lämnat efter sig.
  function tidyBoard() {
    $("banner").classList.remove("show");
    cells.forEach((cell) => cell.classList.remove("just-stolen", "relay"));
    endFinale();
    stones.forEach((stone) => stone.classList.remove("held"));
    layer.style.removeProperty("--move");
  }

  /* ---------- Spelets gång ---------- */

  async function performMove(pit) {
    if (busy || !playing() || !R.legalMoves(game).includes(pit)) return;
    const result = R.play(game, pit);
    busy = true;
    pending = result.state;
    lastStarter = match ? match.first : starter; // nästa rond eller match börjar den andra
    if (match && pending.over) match = R.finishRound(match, pending);
    last = [pit, result.events.filter((e) => e.type === "sow").pop().pit];
    save(); // laddas sidan om mitt i draget är det ändå gjort
    sown = 0;
    due = 0;
    markLastMove();
    setTopSpeed(result.events);
    refresh();
    try {
      for (const event of result.events) await animate[event.type](event);
    } catch (reason) {
      if (reason === CANCELLED) return;
      throw reason;
    }
    game = pending;
    pending = null;
    busy = false;
    markLastMove(...last);
    refresh();
    if (game.over) showResult();
    else {
      focusPit();
      const extra = result.events.some((e) => e.type === "extra");
      say(extra ? `Extratur! ${who(game.current)} spelar igen.` : `${whose(game.current)} tur.`);
    }
  }

  /* ---------- Finalen: den med tom sida tar rubbet ---------- */

  // En bokstav i varje tom grop, alltså högst sex tecken. Kortare ord centreras.
  const FINALE_WORD = "RUBBET";

  // Skyltens text. me är den som tar stenarna, you den som blir av med dem.
  // Ingen text får låta som att ronden är vunnen, för det är den kanske inte.
  const FINALE_TEXTS = [
    // Retsamma
    (me, you, count) => `Tack för ${count === 1 ? "stenen" : "stenarna"}, ${you}!`,
    (me, you, count) => `Där rök ${count === 1 ? "stenen" : "stenarna"}, ${you}!`,
    (me, you) => `Vinka hejdå, ${you}!`,
    (me, you) => `Blinkade du, ${you}?`,
    (me, you) => `Det där sved, ${you}!`,
    // Skämtsamma
    (me) => `${me} dammsuger brädet!`,
    (me, you) => `Storstädning hos ${you}!`,
    (me, you) => `Tomt i skafferiet, ${you}!`,
    (me) => `${me} tar sista kakan!`,
    // Äventyrliga
    (me) => `Kapten ${me} bordar skeppet!`,
    (me) => `${me} länsar brädet!`,
    (me) => `${me} plundrar lastrummet!`,
    // Sportreferat
    (me) => `Och där slår ${me} till!`,
    (me) => `${me} från ingenstans!`,
    // Trolleri
    (me, you) => `Hokus pokus, ${you}!`,
    (me) => `Simsalabim, sa ${me}!`,
    // Nyheter
    (me, you) => `Senaste nytt: ${you} rånad!`,
    (me) => `Varning! ${me} är lös!`,
    // Överdrivet artiga
    (me, you) => `Så snällt av dig, ${you}!`,
    (me) => `${me} tackar och bugar!`,
  ];

  // "Kapten Spelare 1" låter konstigt, så utan namn används färgen.
  const nickname = (p) => (tidy(fields[p].value) ? who(p) : ["Gul", "Blå"][p]);

  // Texterna dras som ur en blandad kortlek, så att alla visas innan någon
  // kommer tillbaka. Nästa lek får inte börja med den som nyss visades.
  let deck = [];
  let drawn = null;
  function drawText() {
    if (!deck.length) {
      deck = [...FINALE_TEXTS];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      if (deck.at(-1) === drawn) deck.unshift(deck.pop());
    }
    drawn = deck.pop();
    return drawn;
  }

  let finaleBegan = null; // när finalen började, eller null när ingen visas

  function startFinale(player, from, store, text) {
    finaleBegan = performance.now();
    $("finale").textContent = text;
    $("finale").dataset.player = player;
    page.style.setProperty("--turn", `var(--p${player})`);
    board.dataset.turn = player;
    showTags(null);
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
      ball.innerHTML = glyph(letter);
      ball.style.setProperty("--i", i);
      ball.style.setProperty("--tilt", `${[-9, 6, -5, 8, -7, 5][i]}deg`);
      cell.querySelector(".well").append(ball);
      cell.classList.add("lettered");
    });
    board.classList.add("finale");
  }

  // Ett tryck var som helst, Esc, mellanslag eller Enter hoppar till resultatet.
  // Den första sekunden räknas inte, så att trycket på gropen inte råkar göra det.
  // Detsamma gäller slanten, och då börjar ronden direkt.
  function skip(e) {
    const began = finaleBegan ?? tossBegan;
    if (began === null || performance.now() - began < 1000) return;
    if (document.querySelector("dialog[open]") || e.target.closest?.(".top button")) return;
    if (e.type === "keydown" && (e.repeat || !["Escape", " ", "Enter"].includes(e.key))) return;
    e.preventDefault();
    if (finaleBegan !== null) {
      leave();
      return;
    }
    round++;
    endToss();
    start(game);
  }
  addEventListener("click", skip);
  addEventListener("keydown", skip);

  function endFinale() {
    finaleBegan = null;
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
        piles[store].push(stone);
        stone.classList.remove("eager");
        stone.classList.add("held");
        arrange(store, landed);
        setTimeout(() => {
          stone.classList.remove("held");
          if (mine === round) showScore(store, ++landed);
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
      say(`Stöld! ${who(player)} tar ${stenar(count)}.`);
      await wait(1150); // stenarna flyger först när skylten är borta
      from.forEach((pit) => cells[pit].classList.remove("just-stolen"));
      await moveToStore(from, store);
    },
    async sweep({ player, from, store, count }) {
      await wait(400);
      // Skärmläsare får veta vad som händer, skylten får vara rolig.
      say(`${who(player)} tar ${whose(1 - player)} ${count === 1 ? "sista sten" : `${count} sista stenar`}.`);
      const text = drawText()(nickname(player), nickname(1 - player), count);
      startFinale(player, from, store, text);
      // Skylten är framme efter drygt en sekund. Långa texter får stå längre.
      await wait(Math.max(2300, 2050 + 45 * text.length));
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

  // Med party = false visas resultatet färdigräknat och utan kulregn.
  function showResult(party = true) {
    const [a, b] = [game.pits[6], game.pits[13]];
    const draw = game.winner === "draw";
    const won = match !== null && match.winner !== null; // hela matchen är vunnen
    const what = won ? " matchen" : match ? " ronden" : "";
    $("end-title").textContent = draw ? "Oavgjort!" : `${who(game.winner)} vinner${what}!`;
    if (party || !note) note = verdict(a, b); // "Visa resultatet" visar samma text igen
    $("end-note").textContent = note(nickname(a > b ? 0 : 1), nickname(a > b ? 1 : 0));
    $("end-score").setAttribute("aria-label", `${who(0)}: ${stenar(a)}. ${who(1)}: ${stenar(b)}.`);
    document.querySelectorAll(".bowl span").forEach((el, p) => { el.textContent = nameOf(p); });
    const why = match?.next?.why;
    const next = match?.next ? match.next.starter : 1 - lastStarter;
    if (why === "coin") $("end-next").textContent = "Lika många stenar, slanten avgör!";
    else $("end-next").replaceChildren(bold(who(next)), { replay: " börjar igen", most: " börjar, med flest stenar i matchen" }[why] ?? " börjar");
    $("again").textContent = !match ? "Spela igen" : won ? "Ny match" : draw ? "Spela om ronden" : "Nästa rond";
    $("change").hidden = match !== null && !won;
    $("standing").hidden = match === null;
    $("end-card").classList.toggle("in-match", match !== null);
    $("end-card").classList.toggle("final", won);
    $("end-card").style.setProperty("--win", draw ? "var(--bone)" : `var(--p${game.winner})`);
    $("end-card").style.setProperty("--turn", why === "coin" ? "var(--bone)" : `var(--p${next})`);
    say(`Ronden är slut. ${$("end-title").textContent}`);
    document.querySelectorAll("dialog[open]").forEach((d) => d.close("cancel"));
    $("end-dialog").returnValue = "";
    lockedUntil = party ? performance.now() + 700 : 0;
    $("end-dialog").showModal();
    celebrate([a, b], draw, party && !calm.matches);
  }

  // Ställningen i matchen, med en glaskula per vunnen rond. Medan poängen
  // räknas visas ställningen före ronden, och sedan trillar den nya kulan ner.
  function showStanding(counted, falling) {
    const wins = match.wins.map((n, p) => n - (!counted && game.winner === p ? 1 : 0));
    const row = document.createElement("div");
    row.append(bold(nameOf(0)), Object.assign(document.createElement("strong"), { textContent: `${wins[0]} – ${wins[1]}` }), bold(nameOf(1)));
    wins.forEach((won, p) => {
      const holes = document.createElement("span");
      holes.className = "holes";
      holes.setAttribute("aria-hidden", "true");
      for (let i = 0; i < 2; i++) {
        const nr = p ? i : 1 - i; // fylls från mitten och utåt
        const hole = document.createElement("i");
        if (nr < won) {
          const marble = document.createElement("span");
          marble.className = "glass";
          marble.style.setProperty("--g", GLASS[p ? 3 : 1]);
          if (falling && p === game.winner && nr === won - 1) marble.classList.add("new");
          hole.append(marble);
        }
        holes.append(hole);
      }
      row.append(holes);
    });
    const label = document.createElement("p");
    label.textContent = counted && match.winner !== null ? "Matchen slutade" : "Ställning i matchen";
    $("standing").replaceChildren(label, row);
  }

  // Raden under rubriken. me är vinnaren, you förloraren. Vid oavgjort används inga namn.
  const VERDICTS = {
    draw: [() => "Ingen ger sig!", () => "Det här måste avgöras.", () => "Delad ära!"],
    closest: [(me, you) => `Snöpligt nära, ${you}!`, () => "Två stenar. Två!", (me) => `Puh, ${me}! Det var nära.`],
    even: [() => "Det satt hårt åt!", (me, you) => `${you} flåsade ${me} i nacken.`, (me) => `Ingen promenadseger, ${me}.`],
    clear: [(me, you) => `Revansch, ${you}?`, (me) => `${me} hade ett ess i rockärmen.`, (me, you) => `Bättre lycka nästa gång, ${you}!`],
    crushing: [(me) => `${me} lämnade inte många smulor.`, (me, you) => `Ring efter förstärkning, ${you}!`, (me, you) => `Vad hände där, ${you}?`],
  };
  let note = null; // texten som visas nu, en av funktionerna i VERDICTS
  const shownVerdict = {}; // senaste texten per nivå, så att ingen kommer två gånger i rad

  // Antalet stenar är alltid jämnt, så minsta möjliga skillnad är två.
  function verdict(a, b) {
    const diff = Math.abs(a - b);
    const share = diff / (a + b);
    const level = diff === 0 ? "draw" : diff === 2 ? "closest" : share <= 0.17 ? "even" : share <= 0.5 ? "clear" : "crushing";
    const choices = VERDICTS[level].filter((text) => text !== shownVerdict[level]);
    const text = choices[Math.floor(Math.random() * choices.length)];
    shownVerdict[level] = text;
    return text;
  }

  // Räknar upp poängen i samma takt för båda, så att vinnaren går om till sist.
  // Först då visas vem som vann och glaskulor regnar bakom rutan. Avbryts när
  // rutan stängs.
  let frame = 0;
  let counting = false;
  let hurry = false; // någon tryckte för att slippa uppräkningen
  let lockedUntil = 0; // så länge startar Spela igen och Ändra val ingenting
  function celebrate(scores, draw, party) {
    cancelAnimationFrame(frame);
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

    const shown = [];
    const showScores = (part) => {
      const done = part === 1 && !draw;
      const was = counting;
      counting = part < 1;
      if (match && (!shown.length || was !== counting)) showStanding(!counting, party);
      card.classList.toggle("counting", counting);
      card.classList.toggle("lit", done);
      bowls.forEach((bowl, p) => {
        const count = Math.min(scores[p], Math.round(most * part));
        if (count !== shown[p]) bowl.querySelector("b").innerHTML = [...String(count)].map(glyph).join("");
        shown[p] = count;
        bowl.classList.toggle("won", done && scores[p] === most);
      });
    };
    hurry = false;
    showScores(party ? 0 : 1);
    if (!party) return;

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
    let revealed = 0;
    function tick(now) {
      const dt = Math.min(0.033, Math.max(0, now - last) / 1000);
      last = now;
      if (counting) {
        showScores(hurry ? 1 : Math.min(1, Math.max(0, now - begin - 300) / 1600));
        if (!counting) {
          revealed = now;
          // Ett tryck som var tänkt att skynda på ska inte starta en ny rond.
          lockedUntil = Math.max(lockedUntil, now + 400);
        }
        frame = requestAnimationFrame(tick);
        return;
      }
      const time = (now - revealed) / 1000;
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

  // Ett tryck i samma stund som rutan öppnas får inte kasta bort resultatet.
  $("end-dialog").addEventListener("click", () => {
    if (!counting || performance.now() < lockedUntil) return;
    hurry = true;
    lockedUntil = performance.now() + 400;
  });
  $("end-card").addEventListener("submit", (e) => {
    if (e.submitter?.value !== "look" && (counting || performance.now() < lockedUntil)) e.preventDefault();
  });
  $("end-dialog").addEventListener("close", (e) => {
    cancelAnimationFrame(frame);
    const choice = e.target.returnValue;
    if (choice === "again") playOn();
    else if (choice === "change") leave();
    else $("result").focus({ preventScroll: true });
  });
  $("result").addEventListener("click", () => showResult(false));

  const rules = $("rules-dialog");
  let rulesOpened = 0;
  $("rules").addEventListener("click", () => {
    rulesOpened = performance.now();
    rules.showModal();
    $("rules-text").scrollTop = 0;
    fadeRules();
  });
  // Nere vid slutet av texten ska sista raden inte tonas ut.
  function fadeRules() {
    const text = $("rules-text");
    text.classList.toggle("end", text.scrollTop + text.clientHeight >= text.scrollHeight - 4);
  }
  $("rules-text").addEventListener("scroll", fadeRules);
  addEventListener("resize", fadeRules);
  // Stängs av ett klick som både börjar och slutar utanför rutan.
  let outside = false;
  rules.addEventListener("pointerdown", (e) => { outside = e.target === rules; });
  rules.addEventListener("click", (e) => { if (outside && e.target === rules) rules.close(); });

  /* ---------- Startskärmens fält och val ---------- */

  $("go").addEventListener("click", () => start());
  $("back").addEventListener("click", back);
  $("new").addEventListener("click", leave);

  // En nedhållen tangent får aldrig trycka på nästa knapp som råkar få fokus.
  addEventListener("keydown", (e) => { if (e.repeat && e.key === "Enter") e.preventDefault(); }, true);

  addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.isComposing || playing() || document.querySelector("dialog[open]")) return;
    const typing = fields.includes(e.target);
    if (e.key === "Escape") {
      if (typing) {
        e.target.value = e.target.dataset.old; // ångra det man skrev
        e.target.blur();
      } else back();
    } else if (e.key === "Enter") {
      // I ett namnfält går Enter till Starta. Pågår ingen rond startar Enter
      // direkt, annars krävs Starta.
      if (typing) {
        e.preventDefault();
        $("go").focus();
      } else if (!ongoing() && (e.target === document.body || e.target.matches?.(".opt input"))) {
        e.preventDefault();
        start();
      }
    }
  });

  fields.forEach((field) => {
    field.addEventListener("focus", () => { field.dataset.old = field.value; });
    field.addEventListener("input", () => { save(); refresh(); });
    field.addEventListener("blur", () => { field.value = tidy(field.value); save(); refresh(); });
  });

  // Glaskulan rullar till det hål man väljer.
  function addMarble(name, color) {
    const marble = document.createElement("span");
    marble.className = "glass";
    marble.style.setProperty("--g", color);
    const settle = () => document.querySelector(`input[name=${name}]:checked`).parentElement.querySelector(".hole").append(marble);
    settle();
    document.querySelectorAll(`input[name=${name}]`).forEach((option) => option.addEventListener("change", () => {
      const a = marble.getBoundingClientRect();
      settle();
      const z = marble.getBoundingClientRect();
      if (!calm.matches) {
        marble.animate(
          [{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px) rotate(-360deg)` }, { transform: "none" }],
          { duration: 320, easing: "cubic-bezier(.3, .7, .3, 1)" }
        );
      }
      if (name === "stones") {
        const fresh = stock(Number(option.value));
        lay(false);
        drop(fresh);
      }
      save();
      refresh();
    }));
  }

  /* ---------- När sidan öppnas ---------- */

  // Har man ställt in stor text i webbläsaren läggs allt under vartannat.
  document.documentElement.classList.toggle("big", parseFloat(getComputedStyle(document.documentElement).fontSize) >= 22);
  $("word").innerHTML = [..."KALAHA"].map(glyph).join("") + "<i></i>";
  buildBoard();
  [6, 13].forEach((store) => showScore(store, 0));
  load();
  addMarble("stones", GLASS[0]);
  addMarble("mode", GLASS[3]);
  addMarble("match", GLASS[2]);
  if (game) { // ronden eller matchen som pågick när sidan stängdes
    stock(game.stones);
    setPiles();
    drawTitle();
    markLastMove(...(last ?? []));
    go("play", { glide: false });
    if (game.over) showResult(false); // mellan två ronder, eller när matchen är vunnen
  } else {
    stock(Number(picked("stones")));
    drawTitle();
    refresh();
    lay(true);
  }
  layer.getBoundingClientRect();
  stones.forEach((stone) => { stone.style.transition = ""; });
  upright.addEventListener("change", drawTitle);
  new ResizeObserver(() => {
    // Skålarna ska ha sin nya storlek innan stenarna läggs ut, utom under starten.
    board.classList.toggle("still", playing() && !opening);
    lay(true);
    board.classList.remove("still");
    fitNames();
  }).observe(board);
  document.fonts?.ready.then(fitNames);
})();
