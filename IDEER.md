# Idéer för Kalaha

Nya idéer skrivs in här. När något är klart flyttas det till "Klart".

## På gång
**Nytt utseende.** Allt är inbyggt i spelet, även matchen i bäst av tre. De tre skisserna (`.html` i `skisser/`) behövs inte längre och kan tas bort om användaren säger ja. Granskningarna (`.md`) ska vara kvar.

1. **Granska matchen**, om användaren vill: två fristående granskare tittar på startskärmen, vinstrutan i en match och slantsinglingen.

Bestämt om startskärmen:
- Typsnittet är Nunito (valt 1 januari 2027), i vanlig och fet stil. Fet stil ska vara 700, annars syns det knappt vilket val som är gjort.
- KALAHA ligger i de övre groparna. I de nedre ligger så många stenar som man har valt.
- En vanlig startknapp i färgen för den som börjar, med namnet intill.
- Valen ligger samlade i mitten under brädet, med Starta centrerad under. På liggande mobil ligger de till vänster och Starta till höger.
- Tre kolumner med val. "I varje grop": 4 stenar eller 6 stenar (inte "fyra" och "sex" med bokstäver). "Spelläge": Klassiskt eller Lavin. "Ronder": Bara en eller Bäst av tre.
- En omgång heter "rond" överallt där spelarna läser, inte "parti". Flera ronder heter "match".
- Inga beskrivningar vid valen. De står i reglerna i stället, där Klassiskt är "för strategen" och Lavin "för våghalsen".
- Loggan KALAHA är egna ritade bokstäver i mejslad stil, breda i ändarna och smalare på mitten (valt 1 januari 2027). Poängsiffrorna i bona är ritade i samma stil. Alla former, även siffrorna 1–9, finns i skissen.
- Inga kulor i bokstäverna KALAHA. Användaren har valt bort det två gånger, föreslå det inte igen.
- Vid byte mellan 4 och 6 trillar två stenar ner i varje grop eller plockas bort. De andra ligger still.
- Spelet minns namnen, antalet stenar och spelläget till nästa gång.
- "Visa antal stenar" är borttaget och ska inte tillbaka. Siffrorna hjälper för mycket, och valet gjorde startskärmen trång.
- Efter en enstaka rond startar "Spela igen" direkt med samma val, och den andra spelaren börjar. "Ändra val" går till startskärmen.
- "Nytt spel" mitt i ett parti avslutar det först när man trycker på Starta. Till dess går det att gå tillbaka.

Bestämt om rutorna:
- Regelrutan är grön duk med träkant. Vinstrutan är en träskylt med de ritade siffrorna.
- Skyltens kant lyser i vinnarens färg när poängen har räknats klart (valt 1 januari 2027, i stället för att hela skylten lyser). Vid oavgjort lyser inget. En vunnen match ska lysa starkare och pulsera.
- Vinnaren visas först när poängen har räknats klart. Innan dess står det "Räknar stenarna …".
- Granskade 2 januari 2027. De elva viktigaste fynden är rättade, finputsen som är kvar står i `skisser/granskning-rutorna.md`. Provat av användaren på Samsung Galaxy S25 FE, stående och liggande, och det fungerar bra. Inte provat i Safari.
- "Se brädet" är kvar, och "Visa resultatet" överst tar en tillbaka till vinstrutan.
- I en match heter knappen "Nästa rond", och varje vunnen rond blir en glaskula i ett hål under ställningen. "Ändra val" visas inte mitt i en match.

Bestämt om matchen (godkänt 2 januari 2027):
- Den som först vinner två ronder vinner matchen. En oavgjord rond ger ingen poäng och spelas om med samma spelare som börjar. Knappen heter då "Spela om ronden".
- Den andra börjar rond två. Rond tre börjar den som har samlat flest stenar i matchen, och det står under ställningen.
- Är det lika många stenar avgör en slantsingling på brädet, med en gul och en blå sida. Det händer ungefär i en match av tjugo. Resultatet sparas före kastet, så att det inte går att ladda om sidan och kasta igen. Ett tryck hoppar över kastet.
- Nästa match börjar den som inte började den förra.
- Alla ronder i en match spelas med samma val. Ställningen följer färgen, inte namnet.
- "Nytt spel" mitt i en match avslutar den först när man trycker på Starta. Till dess finns "Tillbaka till matchen".
- Laddas sidan om mellan två ronder kommer vinstrutan tillbaka med rätt ställning.
- Under spelet visas vilken rond det är, men inte ställningen.

Bestämt om finalen och skyltarna:
- "Stöld!", "Extratur!" och finalens text är träskyltar med lysande kant, mitt på brädet (valt 1 januari 2027, i stället för vid spelarens kant).
- R-U-B-B-E-T är ritat i samma mejslade stil som KALAHA.
- Finalens text slumpas ur 20 texter av olika slag: retsamma, skämtsamma, äventyrliga, sportreferat, trolleri, nyheter och överdrivet artiga. Alla visas innan någon upprepas. De står i `FINALE_TEXTS` i `ui.js`.
- Ingen av texterna får låta som att ronden är vunnen, och ingen får låta som en instruktionsbok.
- "Stöld!" och "Extratur!" är alltid desamma.

## Finlir
Idéer som inte är beslutade än, med dem som troligen ger mest först.
- **Ljud.** Ett mjukt klick av glas mot trä när varje sten landar, en djupare ton i boet och något litet extra vid stöld. Tydlig av-knapp. I Lavin och Kaos hörs ett dovt muller som växer för varje nytt dragmärke och tystnar när draget är slut (se Dragmärken). Klicken från stenarna tonas ner medan mullret växer, så att det inte blir oväsen. Balansen provas ut och justeras när ljudet är byggt.
- **Ställning och ledartabell.** Kräver spelarnamnen, och att man kan välja bland tidigare namn så att samma person inte hamnar i tabellen två gånger. Partier mot datorn räknas inte. Allt sparas bara i webbläsaren på den datorn; en gemensam tabell för flera enheter hör ihop med version 2. Byggs i två steg:
  - **Ställning i vinstrutan.** Till exempel "Anna 3 – 2 Erik".
  - **Ledartabell.** Namn, vinster och spelade partier, med vunna matcher och enstaka partier räknade var för sig, via en egen knapp och i vinstrutan. Under tabellen visas rekord för varje spelläge: längsta draget (i Lavin och Kaos), största segern och flest vinster i rad.
- **Dragmärken.** I Lavin och Kaos: märken med roliga, barnvänliga namn när samma drag fortsätter flera gånger, som "killstreaks" i actionspel. Varje ny upptagen hög räknas, men inte extraturer. Namnen följer temat (se Teman med egen bakgrund), men gränserna är desamma i alla teman. Märket växer under dragets gång, täcker inte groparna och gör inte draget längre. Varje nytt märke höjer mullret ett steg (se Ljud), men märkena ska fungera även med ljudet av. Längsta draget visas i vinstrutan som en siffra, så att det går att jämföra mellan teman. Gränserna är gissningar: låt datorn spela några tusen partier först och se hur vanliga långa drag är. Namn vid 2, 3, 4, 6, 8 och 10 eller fler fortsättningar:
  - **Bergstopp och Trä.** Snöboll, Snöyra, Snöstorm, Lavin, Megalavin, Yetin vaknar.
  - **Forna Egypten.** Sandkorn, Sandvirvel, Ökenvind, Sandstorm, Faraos vrede, Mumien vaknar.
  - **Djungel.** Lövprassel, Apbus, Lianrace, Papegojfest, Gorillavrål, Djungelkungen vaknar.
  - **Rymden.** Stjärnfall, Raketstart, Ljusfart, Meteorregn, Supernova, Svarta hålet vaknar.
  - **Havsbotten.** Bubbla, Fiskstim, Strömvirvel, Valplask, Jättevåg, Kraken vaknar.

## Egen stil
Från en granskning av vad som ser AI-genererat ut. Inget är beslutat än. Förslag: gör de tre första före dragmärkena, så att märkena får rätt stil från början.

**Skiss av punkt 1–3.** Två tidigare skisser valdes bort: en med valen i groparna och en med STARTA på glaskulor. Det som gäller nu står under På gång.

**Syns mest**
1. **Rutorna.** Klart: startskärmen ligger på brädet, och rutorna är av duk och trä.
2. **Eget typsnitt.** Valt: Nunito, gratis och får följa med spelet. Inbyggt i spelet.
3. **Mindre glöd.** Fyra saker visar samtidigt vems tur det är: ringar runt groparna, lysande kant, färgad namnskylt och "Din tur". Behåll den pulserande kanten och namnskylten, och tona ner ringarna.

**Syns en del**
4. **Mindre piller och rundade hörn.** Knappar, skyltar, kort och rutor har samma mjuka form, oavsett vad de är till för.
5. **Toppraden.** Ser ut som en webbplats, med namn till vänster och ljus knapp till höger.
6. **Kulorna.** Alla har samma blänk och jämn färg. Riktiga glaskulor har slingor, bubblor och olika genomskinlighet.
7. **Träet.** Ränderna går rakt igenom, utan kvistar eller ådring som böjer sig runt groparna.

**Mindre**
8. **Bakgrunden.** En tom grön toning. Den kunde vara ett bord eller en duk.
9. **Reglerna.** Bara text. Små bilder av brädet skulle förklara stölden bättre.
10. **Vinsttexterna.** Nya 2 januari 2027, tre per nivå (`VERDICTS` i `ui.js`). Användaren tycker att de fortfarande är lite platta och vill jobba vidare med dem senare.

Kulorna, träet och bakgrunden hör ihop med temana (se Teman med egen bakgrund) och kan vänta till dess.

**Behåll:** brädets form, bokstäverna i groparna, kulregnet, stenarna som flyger en och en och de enkla texterna.

## Senare
- **Spela mot datorn.** En datormotståndare, så att man kan spela även när man är ensam. Behöver ingen server och är enklare att bygga än spel på två enheter. Olika svårighetsgrader, förslagsvis Lätt, Medel och Svår, där Lätt gör rimliga drag men missar saker ibland. Ska finnas i både Klassiskt och Lavin.
- **Nytt läge: Kaos.** Slumpmässiga händelser som bryter upp partier som annars kan bli upprepande. Bygger på reglerna i Lavin, men Klassiskt och Lavin finns kvar oförändrade som egna lägen. Händelsen visas ett par drag i förväg så att man kan planera för den, och stenar som redan ligger i ett bo rörs aldrig. Förslag: en händelse ungefär var sjätte till åttonde drag. Alla händelser nedan ska provas, med en av- och påknapp för varje så att de kan testas en i taget. Sedan behåller vi dem som fungerar:
  - **Jordbävning.** Stenarna i de små groparna skakas om och hamnar i nya gropar på samma sida.
  - **Snurren.** Brädet vrids ett halvt varv, så att spelarna byter sida men behåller sina bon.
  - **Motvind.** Nästa drag delas ut åt andra hållet. Risk: kan bli förvirrande.
  - **Guldsten.** En sten blir guld och är värd 3 poäng för den som får den i sitt bo.
  - **Istid.** En grop fryser och kan inte spelas på två drag.
  - **Skatan.** En fågel tar en sten ur den fullaste gropen och släpper den i en annan.
  - **Blixtrunda.** Båda spelarna måste göra sina nästa två drag under tidspress, förslagsvis 5 sekunder per drag. Klockan går bara när man ska välja grop, inte medan stenarna flyttas, och syns tydligt, till exempel som en brinnande stubin längs brädets kant. Tar tiden slut väljer spelet en slumpmässig grop. Risk: vana spelare får en fördel, särskilt mot barn.
- **Teman med egen bakgrund.** Man väljer själv tema, oberoende av spelläge, men Bergstopp kan föreslås när man väljer Lavin. Bakgrunderna är stiliserade och animerade och ritas direkt i koden. Brädet och stenarna byter också utseende. Rörelserna ska vara lugna, stenarna ska gå att räkna och spelarnas gula och blå färger ska synas tydligt i alla teman. Animationerna ska kunna stängas av. Dragmärkena får egna namn i varje tema (se Dragmärken). Vid det fjärde märket, sex fortsättningar, visas en kort bakgrundseffekt, olika för varje tema. Den är bara för stämningen och påverkar inte spelet, till skillnad från händelserna i Kaos. Börja med Bergstopp och Forna Egypten. Förslag:
  - **Trä.** Dagens utseende, förvalt. Ingen bakgrundseffekt, så att det finns ett lugnt tema.
  - **Bergstopp.** Snö och kall luft, med stenar som ser ut som is. Snön faller sakta och moln driver förbi. Vid märket Lavin rasar en lavin nerför berget.
  - **Forna Egypten.** Sand och pyramider, med stenar som ädelstenar. Sand blåser över dynerna, solen flimrar och ibland går en kamelkaravan förbi långt bort. Vid märket Sandstorm kommer en sandstorm.
  - **Djungel.** Grönska och gamla ruiner. Vid märket Papegojfest lyfter en flock papegojor.
  - **Rymden.** Mörkt med stjärnor, och stenar som små planeter. Vid märket Meteorregn kommer ett meteorregn.
  - **Havsbotten.** Blått ljus, med pärlor som stenar. Vid märket Valplask glider en val förbi.
- **App och fler språk.** Spelet som app på Google Play och App Store, med andra språk än svenska. Alla texter i spelet behöver då översättas. Finalens ord får ha högst sex tecken, en bokstav per tom grop, och behöver inte vara en översättning av "rubbet". Förslag som någon som talar språket bör godkänna:
  - **Engelska.** SWEEP!
  - **Tyska.** ALLES!
  - **Spanska.** ¡TODO!
  - **Finska.** KAIKKI
  - **Arabiska, hindi och andra språk där bokstäverna sitter ihop.** En vanlig skylt i stället för bokstäver.
- **Version 2: spela på två enheter.** Spela mot någon på en annan enhet via en länk.

## Att kontrollera
- Känns de långa dragen i Lavin lagom långa? Tempot är sänkt så att man hinner följa med, och dragen tar nu högst cirka 25 sekunder.
- Är kulregnet i vinstrutan lagom mycket och lagom långt?
- Prova i Safari på iPhone och i Firefox. Provat och fungerar bra: Chrome på Samsung Galaxy S25 FE (31 december 2026).

## Klart
- Match i bäst av tre ronder, med ställning i vinstrutan och slantsingling när det är lika inför rond tre.
- Finalen, "Stöld!" och "Extratur!" i samma stil som resten, med 20 slumpade texter när någon tar rubbet.
- Regelrutan och vinstrutan i samma stil som startskärmen. Skyltens kant lyser i vinnarens färg, "Spela igen" startar direkt och "Visa resultatet" tar fram vinstrutan igen.
- Ny startskärm på själva brädet, med egen logga, egna poängsiffror, typsnittet Nunito och ny regeltext. Valet "Visa antal stenar" är borttaget.
- Ronden finns kvar om sidan laddas om eller stängs.
- Final: när en sida är tom faller bokstäverna R-U-B-B-E-T ner i de tomma groparna, innan de sista stenarna flyger till boet.
- Senaste draget markeras: streckad ring där det började, hel ring där sista stenen hamnade.
- Tydligare turbyte: brädets kant glöder på den sida som ska spela.
- Mer tyngd i stölden: stenarna flyger en och en till boet medan siffran tickar upp. Gäller även när kvarvarande stenar samlas in i slutet.
- Stenarna ligger lite slumpvis och varierar något i storlek.
- Spelarnamn: två frivilliga namnfält i "Nytt spel". Namnen används överallt och sparas i webbläsaren till nästa gång.
- Ny vinstruta med vinnarens färg, uppräknad poäng och regn av glaskulor.
- Två spellägen: Klassiskt och Lavin.
