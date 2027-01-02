# Granskning av rutorna och skyltarna (commit 4f3d0b2), 2 januari 2027
Gäller regelrutan, vinstrutan, finalen, "Stöld!" och "Extratur!". Två fristående granskare med Impeccable: en designgranskning och en automatisk kontroll med mätningar. 24 av 36 (punkt 9 ej tillämplig). 2 P1, 9 P2, 18 P3. Radnummer och poäng gäller 4f3d0b2, före rättningarna.

Rättat och testat i webbläsare 2 januari 2027: R1–R7, R9, R11–R14 och R25. R8 och R10 väntar på att texterna godkänns. Övriga är kvar. Känd rest av R5: på 320 px breda skärmar täcker finalens skylt fortfarande poängen när texten blir två rader.

P1
- R1 Ett tryck i samma ögonblick som vinstrutan öppnas startar en ny rond, och resultatet går inte att få tillbaka (ui.js:853, 958). Spärra "Spela igen" och "Ändra val" tills poängen räknats klart; ett tidigt tryck räknar klart direkt.
- R2 Vinnaren står i rubriken innan poängen räknats upp (ui.js:842). Neutral rubrik först, sedan namn, färg och omdöme samtidigt som kanten tänds. Skärmläsare och mindre rörelse får slutläget direkt.

P2
- R3 Finalens text syns 1,97 s med en sten kvar och 2,80 s med åtta (ui.js:822, style.css:509). Låt väntan följa textens längd.
- R4 "Stöld!" täcker 32–47 % av groparna i mitten, och stenarna flyger under skylten (ui.js:808). Låt stenarna flyga när skylten tonat bort.
- R5 Stående mobil: finalens skylt täcker förlorarens poäng (style.css:796). Flytta den utåt mot brädets ände.
- R6 Finalen går inte att hoppa över: 4,6 s plus 1,9 s uppräkning (ui.js:817).
- R7 Öppnar man reglerna under finalen stängs de av sig själva när vinstrutan kommer (ui.js:851).
- R8 Regelrutan är 1,55 skärmar på 390x780 och 2,82 på 320x568. Extratur, stöld och rondens slut ligger längst ner. Flytta upp dem och korta texten.
- R9 Stölden förklaras bara med ord. En liten bild räcker.
- R10 Vinsttexterna är platta efter finalens texter (ui.js:858). Flera varianter per nivå.
- R11 Windows högkontrast: brädet syns igenom regelrutan (style.css:384, 395, 783). Ge rutorna och skyltarna bakgrunden Canvas.

P3
- R12 Finalens texter låter konstigt med "Spelare 1", t.ex. "Kapten Spelare 1" (ui.js:659). Använd Gul och Blå när namn saknas.
- R13 "Utfärdad varning: X är lös!" är inte idiomatisk. "Varning! X är lös!"
- R14 "Kapten X tar skatten!" kan låta som en vinst. "Kapten X bordar skeppet!", och då "X plundrar lastrummet!"
- R15 Finalens skylt skymmer kulornas överkant på breda skärmar (style.css:499).
- R16 Skylt och bokstäver försvinner tvärt (ui.js:739). Tona ut.
- R17 "Nytt spel" överst gör samma sak som "Ändra val" när ronden är slut (ui.js:989).
- R18 Kulornas färg i reglerna stämmer inte med startskärmen, där läget alltid har blå kula.
- R19 Reglerna visar inte vilket läge man spelar.
- R20 Textleken blandas om vid omladdning (ui.js:691).
- R21 Vinnarens namn under skålen har lägst kontrast, 4,6–5,3:1 i mitten och 3,6–5,2:1 där det är ljusast (style.css:557).
- R22 Skärmläsare kan missa poäng och omdöme: #live är avstängd när rutan är öppen. aria-describedby på #end-dialog.
- R23 Regelrutan är 17 px smalare än tänkt på mobil (style.css:379). max-width: none.
- R24 200 % text på liten mobil: vinstrutan öppnas nedrullad förbi vinnaren (ui.js:853).
- R25 Finalens text på mobil är 18,4 px fet, strax under gränsen för stor text (style.css:796). 1.2rem.
- R26 200 % text på mobil: finalens skylt täcker R och ett namn.
- R27 200 % text: långa namn bryts mitt i ordet under skålarna (style.css:557).
- R28 Fokusringen runt regeltexten tonas bort nertill av masken (style.css:406).
- R29 Webbläsare utan color-mix (Safari före 16.2, Firefox före 113): knapparna tappar bakgrund och kulorna försvinner (style.css:264, 337).

## Poäng per kriterium (av 4), och fynden som höjer
Man ser vad som händer 3 (R2, R3, R4, R16). Talar spelarnas språk 3 (R10, R12–R14). Lätt att ångra och backa 2 (R1, R6, R7). Enhetligt 3 (R5, R17, R18, R20). Förebygger misstag 2 (R1). Inget att komma ihåg 3 (R19). Snabbt för vana spelare 2 (R6). Inget onödigt 3 (R15, R21). Hjälp när något blir fel: ej tillämpligt. Hjälp när man behöver 3 (R8, R9).

## Den automatiska kontrollen
Inga riktiga fel i utseendet. Träffarna gällde spelarnas egna färger, glöden och studsen, som är avsiktliga. Allt ligger rakt. Inget rullar i sidled, och alla knappar är minst 44 px höga.

## Inte kontrollerat
Riktig telefon, Safari, Firefox, riktig skärmläsare och läget Lavin.
