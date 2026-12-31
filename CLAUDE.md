# kalaha

Digitalt Kalaha för två spelare vid samma dator. Öppnas genom att dubbelklicka på `index.html`, utan installation.

Version 2 (inte påbörjad): spela mot någon på en annan enhet via en länk.

## Uppbyggnad
- `rules.js`: alla regler, helt utan koppling till skärmen. Ska kunna återanvändas för onlinespel.
- `ui.js`: brädet, animationerna och rutorna. Alla drag går genom `performMove`.
- `style.css`: utseendet.
- `tests/rules.test.js`: regeltester, körs med `node --test`.
- Använd vanliga `<script>`-filer, inte moduler, annars slutar dubbelklick att fungera.

## Regler
- Texter som användaren ser är på svenska.
- Spara en version i Git när något har ändrats.
- Projektet ska inte in i idélistan (`BACKLOG.md`). Användaren har sagt nej, fråga inte igen.
