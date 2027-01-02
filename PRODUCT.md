# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
I första hand två vuxna som spelar mot varandra hemma, vid samma skärm. De kan spelet och vill ha roligt ihop.

Möjlig senare målgrupp: en bredare publik. Det är en möjlighet, inte ett beslut. Vilka det i så fall är har inte bestämts.

## Product Purpose
Kalaha är ett digitalt brädspel för två. Det ska först och främst vara roligt och dramatiskt: stölder, långa Lavin-drag och finalen ska få spelarna att reagera. Spelet lyckas när de två vill spela ett parti till.

## Positioning
Två personer delar en skärm, utan installation, konto eller server. Lavin-läget låter ett enda drag fortsätta flera varv, och partiet avslutas med en final där den som har tömt sin sida tar rubbet.

## Operating Context
- Spelas på dator eller mobil, med mus, tangentbord eller pekskärm. Båda spelarna tittar på samma skärm och turas om.
- Öppnas genom att dubbelklicka på `index.html` eller via https://sh-appar.github.io/kalaha/.
- Provat av användaren på Samsung Galaxy S25 FE, stående och liggande, 2 januari 2027 med finalen och de nya rutorna. Safari och Firefox är inte provade.

## Capabilities and Constraints
- Två lägen: Klassiskt (förvalt) och Lavin. 4 eller 6 stenar i varje grop. Reglerna är bestämda av användaren och står i `CLAUDE.md`.
- Antalet stenar i de små groparna visas inte, eftersom siffrorna hjälper för mycket. I dagens spel går det att slå på, men det valet tas bort när den nya startskärmen byggs in.
- Frivilliga spelarnamn, högst 14 tecken, som sparas i webbläsaren. Spelarna turas om att börja.
- Vanlig HTML, CSS och JavaScript utan byggsteg. Vanliga `<script>`-filer, inte moduler, annars slutar dubbelklick att fungera. Spelet får inte kräva internet.
- `rules.js` är skild från skärmen så att den kan återanvändas för spel på två enheter.
- Ord i spelet: grop, bo, sten, drag, extratur, stöld, Lavin, rubbet.
- Typsnittet är Nunito. Det är beslutat men inte inbyggt än.
- Inte beslutat: ny startskärm. Ljud, dragmärken, teman, datormotståndare, Kaos, app, fler språk och spel på två enheter är idéer i `IDEER.md`.

## Brand Commitments
- Namnet är Kalaha.
- Texterna är på svenska, korta och i klarspråk.
- Spelare 1 är gul och spelare 2 är blå. Båda färgerna ska synas tydligt, även i framtida teman.
- Den pulserande kanten på den sida som ska spela behålls. Användaren har uttryckligen gillat den.
- Finalen med bokstäverna R-U-B-B-E-T i de tomma groparna.

## Evidence on Hand
- Det färdiga spelet: `index.html`, `style.css`, `ui.js` och `rules.js`, med regeltester i `tests/rules.test.js`.
- Granskningen av utseendet i `IDEER.md`, under "Egen stil".
- Det finns inga omdömen, användarsiffror, pressklipp eller egna bilder. Hitta inte på några.

## Product Principles
1. Dramatiken kommer från spelet. Förstärk det som händer på brädet i stället för att lägga till sådant som inte hör dit.
2. Man ska hinna se vad som händer. Stenarna flyttas en och en, och även långa drag går att följa.
3. Båda spelarna ska direkt se vems tur det är och vad som just hände.
4. Brädet är huvudsaken. Inställningar och knappar ska ta så lite plats som möjligt.
5. Bygg för de två som spelar nu, men stäng inte dörren för fler.

## Accessibility & Inclusion
Inga särskilda behov är kända. Håll vanlig god nivå: läsbar text, allt går att nå med tangentbord, och mindre rörelse för den som har valt det i sin enhet.
