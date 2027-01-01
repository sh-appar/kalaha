# Granskning av skisser/startskarm.html (commit dab7265), 1 januari 2027
Två fristående granskare. 26 av 36 (punkt 9 ej tillämplig). 1 P1, 7 P2, 21 P3. Rättat i en omgång samma dag, se nedan. Ingen ny granskning är gjord, så poängen gäller före rättningarna. Radnummer gäller dab7265.

P1
- F1 Enter på ett val eller på bakgrunden startar ny rond mitt i en pågående (rad 267, 270-273). Spärra när game finns, ignorera e.repeat, fokus på "Tillbaka till ronden".
P2
- F2 Hållen Enter på Starta spelar också första gropen (263-264). Brädet låst tills stenarna landat.
- F3 Klick i regelrutans kant stänger den (92, 269).
- F4 200 % textstorlek spräcker layouten (18-20, 31, 99, 105, 109, 114).
- F5 Reglerna: "skålen i din färg", men bona är bruna (152).
- F6 Lägesförklaring och Stäng ligger långt ner i reglerna; fokus hamnar utanför bild (151-171, 268).
- F7 Omladdning förlorar ronden (185, 264). Gäller även dagens ui.js.
- F8 t,u,v odeklarerade (217), kraschar med "use strict" i ui.js.
P3
- F9 liggande mobil: Spelare 1-fältet ovanför brädet, penna saknas <=650. F10 stenar i bona ser ut som poäng. F11 "Din tur" dold i stående. F12 motståndarens gropar är tabbstopp. F13 dubbeltryck på Nytt spel öppnar Regler på mobil. F14 vem som börjar sparas inte och växlar utan drag. F15 brädet slutar växa vid 1310 px. F16 stående surfplatta tom. F17 låga fönster: Spelare 1-fältet vid Starta. F18 14 W i namn kapas. F19 lika namn. F20 Esc i namnfält lämnar skärmen. F21 högkontrast döljer valen. F22 fokusring över texten ovanför Starta i stående.
- F23 svag fokusmarkering på namnfält (31-34). F24 gul poäng på trä i stående 3,41 snitt, 2,86 lägst. F25 valrader 42 px på 320x568 (131). F26 #live har kvar gammal text efter Nytt spel (267). F27 "Spelare 1Din tur" utan mellanslag (253). F28 tabbordning nerifrån och upp i stående. F29 ensamma sista ord i reglerna: text-wrap:pretty.

## Poäng per kriterium (av 4), och fynden som höjer
Man ser vad som händer 3 (F7, F11, F14). Talar spelarnas språk 3 (F5, F10). Lätt att ångra och backa 3 (F1, F3, F7). Enhetligt 3 (F5, F9, F13). Förebygger misstag 2 (F1, F2, F3). Inget att komma ihåg 3 (F6, F9). Snabbt för vana spelare 3 (F1, F12). Inget onödigt 3 (F10, F15, F16). Hjälp när något blir fel: ej tillämpligt. Hjälp när man behöver 3 (F3, F6).

Förslag som inte är beslutade: knappen heter "Starta ny rond" när en rond pågår, och stenarna i bona (F10) får vara kvar eftersom de rinner ut därifrån vid start.

## Efter rättningarna
Rättat och testat i Edge: F1–F6, F8, F9 (pennan; platsen är kvar), F11 (visas när namnet lämnar plats), F12–F14, F18–F27 och F29.

Kvar med flit:
- F7 (ronden försvinner vid omladdning): görs när startskärmen byggs in i spelet.
- F10 (stenar i bona): behålls, eftersom de rinner ut därifrån vid start.
- F15, F16, F17 (stora skärmar, surfplatta, låga fönster): väntar tills någon störs av det.
- F28 (tabbordning nerifrån och upp i stående): samma ordning som stenarna delas ut.

Att ta med vid inbyggnaden: brädet är låst tills stenarna har landat, en nedhållen Enter ignoreras, och vem som börjar växlar först när ett drag är gjort.
