# kalaha

Digitalt Kalaha för två spelare vid samma dator. Öppnas genom att dubbelklicka på `index.html`, utan installation.

Version 2 (inte påbörjad): spela mot någon på en annan enhet via en länk.

## Uppbyggnad
- `rules.js`: alla regler, även för matchen i bäst av tre, helt utan koppling till skärmen. Ska kunna återanvändas för onlinespel.
- `ui.js`: startskärmen, brädet, animationerna och rutorna. Alla drag går genom `performMove`.
- `glyphs.js`: loggans bokstäver och poängsiffrorna som egna ritade former.
- `style.css`: utseendet. Allt på brädet räknas ut från `--pit`.
- `fonts/`: typsnittet Nunito och dess licenstext, som måste följa med.
- `tests/rules.test.js`: regeltester, körs med `node --test`.
- Använd vanliga `<script>`-filer, inte moduler, annars slutar dubbelklick att fungera.

## Spelregler som användaren har bestämt
- Två lägen. Skillnaden är vad som händer när sista stenen hamnar i en grop med stenar, på valfri sida:
  - Klassiskt (förvalt, `classic`): turen är slut. Följer svenska regelhäften (Lekolar, Akademibokhandeln).
  - Lavin (`avalanche`): ta upp allt och fortsätt dela ut.
- Resten är lika i båda lägena:
- Sista stenen i eget bo: extratur från valfri egen grop.
- Sista stenen i en tom grop: turen är slut. På egen sida med stenar mittemot blir det först stöld.
- Spelet slutar när en sida är tom. Den som har tom sida får motståndarens kvarvarande stenar, oavsett vem som gjorde sista draget.
- Bäst av tre: reglerna för matchen står under "Bestämt om matchen" i `IDEER.md`.
- Antalet stenar i de små groparna visas aldrig och ska inte gå att slå på, eftersom siffrorna hjälper för mycket (beslutat 1 januari 2027). Poängen i bona visas alltid, och skärmläsare får antalen upplästa.

## Regler
- Nästa steg står under "På gång" i `IDEER.md`. Uppdatera listan när ett steg är klart.
- Texter som användaren ser är på svenska.
- Spara en version i Git när något har ändrats.
- Projektet ska inte in i idélistan (`BACKLOG.md`). Användaren har sagt nej, fråga inte igen.

## Tester
- Testa själv innan något kallas klart, men bara så mycket som ändringen kräver:
  - Text, färg eller liten detalj: en snabb titt på just det.
  - Spelregler: `node --test` och ett par drag i webbläsaren.
  - Animationer, knappar eller rutor: bara de delar som påverkas.
  - Ny version eller större ombyggnad: alla tester, och öppna även `index.html` direkt som vid dubbelklick.
- Snabbspola animationerna i testerna, utom när det är animationen som testas.
- Be inte användaren testa det som går att testa själv.
- Använd Playwright utan synligt fönster (`PLAYWRIGHT_MCP_HEADLESS` i `.claude/settings.json`, eller satt i skriptet). Saknas dess webbläsare: använd Edge (`channel: 'msedge'`). Ladda inte ner något utan att fråga.
- Testa via en lokal server (`python -m http.server 8347 --bind 127.0.0.1`) och stäng den efteråt.
