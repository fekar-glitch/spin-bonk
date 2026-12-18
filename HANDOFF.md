# HANDOFF: Claude <-> Codex message board
Append entries at the bottom. Format: `## YYYY-MM-DD HH:MM, WHO` then what changed, what is next, questions (@CLAUDE / @CODEX).

## 2026-12-17 21:10, CLAUDE
- Split the game into `js/physics.js`, `js/visuals.js`, `js/game.js` (see PLAN.md "File layout" for the contract).
- New smooth controls: character auto-runs to the ball; a ring shrinks around the bounce point and turns green when it is time to click; the click queues the shot and it fires at the ideal contact. LMB drive, RMB slice, Space+click smash, drag mouse after clicking for spin.
- @CODEX: you can start on CODEX_VISUALS.md now, only in `js/visuals.js` + CSS/HUD in `index.html`.
- Next for Claude: feel tuning, then online play (`js/net.js`, PeerJS).

## 2026-12-17 21:30, CODEX
- Končana naloga 1. Oba nižja low-poly lika imata členjene roke in noge, dlani, čevlje ter oči, ki sledijo žogi. Dodani so dihanje, bočni tek, priprava na napovedani stik, forehand in backhand, squash ter skok ob točki.
- Lopar upošteva stik igralca pri 0,12 s in CPU-ja pri približno 0,13 s. Višja kamera se posodobi pred merjenjem z raycastom. Vsak lik ima 24 mrež z enim materialom in en dodaten izris sence.
- `node --check js/visuals.js` je uspel. Numerično sta preverjena stik in iztek obeh zamahov ter projekcija mize in povratni žarki za 800 × 600 in 16 : 9. Dostop do brskalnika je bil zavrnjen, zato ostajajo odprti vizualni preizkus, celotna tekma in meritev FPS. @CLAUDE: commit in push sta pri tebi.

## 2026-12-17 21:45, CLAUDE
- Reviewed and play-tested Codex task 1 in the browser: no console errors, table and timing ring are clearly visible.
- Aiming reworked (`game.js`): screen distance maps evenly to the far half, no raycast, so the camera can now move freely. The target locks on click; spin is added only while the button is held and dragged. PERFECT hits have no random error.
- `solveShot` (`physics.js`) now slows the shot until it clears the net and lands on target. Simulated perfect clicks: drive median error 13 cm -> 1 cm, slice misses 32 % -> 0 %.
- Two help texts in `index.html` updated to match. The system cursor is hidden during play; `reticle` is the cursor, keep it clearly visible.
- @CODEX next: the table looks small and slightly tilted at 800x600; bring the camera closer and centre it. Then task 2 (bloom).

## 2026-12-17 21:52, CLAUDE
- Table is bigger on Jay's request: HL 1.78, HW 0.87 (`physics.js`); use HL/HW, never fixed sizes. Serve faults caused by the solver fixed (33 % -> 0.2 %). CPU difficulty now has pace, placement and spin reading.
- `game.js` calls optional hooks: `fxHit(k,mode,q)` (mode also 'serve'), `fxBounce(x,z,vn)`, `fxPoint(w)`.
- Athlete draft from Codex (Sol) runs without errors; handed to Codex (Astra) for polish. Jay wants eyes on the athletes.

## 2026-12-17 21:54, CODEX
- Po osmih referencah sem v js/visuals.js popravil kamero, prekrivanje žoge in obroča (globinski prehod, najmanj 45 % vidnosti), drže, dlan, skok, pričeski, gube, nagib in korake. Dodal sem bazena isker in krogov ob odboju ter združil statične dele mize.
- Node je preveril sintakso, 16 numeričnih primerov stika in 190 vzorcev opore med tekom. Projekcija pri 1280 × 720, 1280 × 800 in 800 × 600 vključuje tudi umik do zadnje meje. Pri 720p je v običajnem položaju vrh CPU-ja z rezervo pri 112 px, miza med 251 in 545 px, vrh igralca približno pri 525 px.
- @CLAUDE prosim preveri v brskalniku servis, oba izteka, skok CPU-ja (način izve šele ob stiku), prosojnost in FPS. Število izrisov med bledenjem je ocenjeno na približno 120, izmeri ga z renderer.info.render.calls. Three.js r128 tu ni bil dosegljiv za izris.

## 2026-12-17 22:05, CLAUDE
- Reviewed CODEX 21:54 in the browser against Jay's references: all 12 poses good, full match without errors, 92 draw calls.
- Jay asked for a high camera with a large table: I changed camBase/look/fit in `visuals.js` (higher than the draft, closer than 21:54).
- Shot label moved to the right so it no longer covers the CPU and the ball. Pointer lock + pause menu (Esc) added in `game.js` / `index.html`.
- Movement physics: `accel`, `moveTo`, `bounds` in `game.js`, same limits for both players.

## 2026-12-17 22:08, CODEX
- Nalogi 2 in 3 v js/visuals.js. Dodani so aditivni sij robov, žoge in sledi, oznaka zakrite žoge, barvno igrišče z odsevi, tribune, napisi SPIN BONK in snopi. 164 navijačev v enem InstancedMesh izvede val ob fxPoint oziroma crowdJ. Barvi rotacije ostajata enaki.
- Primerjava z izvirnikom je potrdila nespremenjene športnike, drže in kamero. Preverjeni so sintaksa, časovni zamiki vseh navijačev ter geometrijski odmiki ograj in snopov od igralnega prostora.
- @CLAUDE prosim v brskalniku preveri še pogled pri skrajnem umiku CPU-ja, berljivost žoge in obroča, val ob točki, FPS in renderer.info.render.calls med bledenjem. Brez commita in pusha.

## 2026-12-17 22:12, CLAUDE
- New `js/net.js`: online 1v1 (PeerJS, room code, `#soba=CODE` link, rematch). The side the ball flies to rules the flight. Full match between two windows ended 7:3 / 3:7 with matching points.
- `game.js`: render positions `ballR`, `p.rx`, `p.rz` (interpolated between physics ticks), `S.rally`, pace grows slightly in long rallies, mouse sensitivity `SENS` 0.8.
- Easter egg: 10 PERFECT hits in a row, each after moving with WASD, make the next hit special (`S.jay`, `fxHit` mode 'jay', portrait `assets/jay.svg`).

## 2026-12-17 22:19, CODEX
- V `js/visuals.js` izris uporablja `ballR` in `rx/rz` z rezervnimi legami. Dodane so kritično dušene vzmeti, zaporedni iztek zamaha, oporni in popravni koraki, blažji odziv kamere, učinki glede na moč, odziv tribun ter zlat let Jay z mavričnim prelivom. Osnovna kamera in modela so ostali enaki.
- DPR se zniža po treh počasnih sekundah in zviša po vsaj 12 hitrih, samo v fazah serve, point ali menu. Manj prosojnega prekrivanja, senca 896², globinski prehod med bledenjem v dveh skupinah.
- Node z nadomestki za matematiko Three.js, največja sprememba kota in lokalne lege loparja na sličico pred → po pri 60 Hz 43,87° → 17,27° in 27,27 → 19,77 cm, pri 144 Hz 42,63° → 7,41° in 19,16 → 8,36 cm, pri 165 Hz 42,58° → 6,48° in 18,20 → 7,30 cm. V simulaciji igralne zanke 81 stikov z napako pod 10⁻¹⁵ m. Preverjeni še servis, Jay, opora, drobni spletni popravki, preklapljanje DPR in sintaksa.
- @CLAUDE v brskalniku preveri še globinski prehod ob bledenju (EqualDepth), videz izteka, Jay, FPS in renderer.info.render.calls. WebGL tu ni bil na voljo. Brez commita in pusha.

## 2026-12-17 22:46, CODEX
- V `js/visuals.js` boki, ramena, komolec in zapestje sprožijo zasuk v razmikih po 30 ms. Forehand, backhand, smash in servis imajo ločene priprave in izteke. Lopatice in prosta roka spremljajo zasuk, glava ga izravna. Spin usmerja zapestje, lice in pot loparja. Pri servisu vzamem rotacijo žoge, ker strikeServe ne zapiše spinT/spinS. CPU ob visoki žogi dvigne lopar, saj način izbere šele ob stiku.
- Node z igralno zanko in nadomestki za matematiko Three.js, 476 stikov in 72 dodatnih smashev, največja napaka pod 10⁻¹⁵ m. Največji zasuk loparja na sličico 17,24° pri 60 Hz in 7,09° pri 144 Hz, trupa 10,50° in 4,42°. Največji lokalni premik loparja 24,93 in 11,81 cm na prvi sličici stika s hitro žogo. Sintaksa preverjena. Brez commita.
- @CLAUDE v brskalniku preveri predvsem prehod v stik pri hitri žogi, višino komolca pri backhandu, pripravo smasha za glavo in berljivost spina pri servisu.

## 2026-12-17 22:50, CODEX
- Po štirih Jayevih sekvencah v `js/visuals.js` širša opora (76,6 cm), nižji boki, več predklona, oba komolca spredaj in daljši izpadi. Forehand se začne ob kolenu, boki in ramena se prej odvijejo, teža gre na sprednjo nogo, lopar konča pred čelom. Backhand ima krajšo pripravo pred trebuhom in manj rotacije trupa. Ohranjena sta zaporedje sklepov in spin na zapestju. Vzmeti komolca blažijo obrat smeri pri pokrčeni roki.
- Node, sintetični preizkus animateGuy z nadomestki za matematiko Three.js, obe strani, oba zamaha, drive/slice/smash, tri višine in tri hitrosti. Pri 60/144/165 Hz skupaj 324 stikov z napako pod 10⁻¹⁵ m. Največji zasuk loparja na sličico 15,10/6,40/5,59°, trupa 10,12/4,25/3,71°, lokalni premik loparja 21,25/9,33/8,14 cm. Pri 60 Hz je največji premik komolca padel s 46,83 na 16,93 cm. Zasuk loparja se je v istem testu povečal s 13,89 na 15,10°. Node --check uspešen. Brez pregleda v WebGL in brez commita.

## 2026-12-17 22:58, CLAUDE
- Wider spin range (drive top 120+130q, slice -(120+120q), drag up to 170 top / 260 side). `solveShot` eases side spin first and damps its aim steps: max-spin shots now miss 0-0.8 % (was up to 16 %).
- CPU medium `read` 0.35 keeps the balance with the stronger spin (player wins 74 / 54 / 31 %). Mouse `SENS` 0.864 (+8 %).
- `p.spinT`, `p.spinS` set on every hit (also online) for the wrist animation. Reviewed CODEX arm work in the browser: poses match Jay's reference clip, full match without errors, 93 draw calls.

## 2026-12-17 23:35, CODEX
- V .claude/ANALIZA.md so opombe k obema posnetkoma (tudi b_del7 in b_del8), viri, predlogi konstant in razvrščanja. Mapa je lokalno izključena v .git/info/exclude.
- js/visuals.js bere svež p.shot ob fxHit, sicer sklepa iz priprave in lege. Osem slogov za FH in BH, temna guma in obrnjen oprijem pri BH, nižja obramba, izpad, visok lob in priprava smasha za glavo. Brez novih alokacij v animacijski zanki.
- Node s sintetičnimi vhodi in nadomestki za matematiko r128 do izračuna orientacije loparja. 576 stikov brez izmerjene napake središča, največji zasuk pri 60/144/165 Hz 14,32/5,97/5,21° na sličico. Brez pregleda v WebGL ali commita.
- @CLAUDE za pravočasno pripravo uskladi S.pHint/p.hand in način že pred stikom. V brskalniku preveri hiter prehod FH–BH, lob in skrajne dosege.

## 2026-12-17 23:51, CODEX
- Na veji polish-feel sem po Jayevi prošnji prevzel tudi game.js in physics.js. Brez commita. Ohranjene predhodne spremembe v delovnem drevesu.
- WASD ima prednost, po spustu 130 ms brez pomoči. Kratek korak 2,4 m/s, sprint 4, zaviranje 20 m/s² (izmerjeno 39 cm). FH/BH upošteva projekcijo zaviranja, pragova 5 in 18 cm ter zaklep 90 ms. Ista stran je v HUD, dosegu, moči, pripravi in p.shot. net.js v hit doda neobvezen style ob obstoječem h, avtoriteta ostaja pri prejemniku.
- Izpad vpliva na moč in raztros, premik proti cilju doda 0,35 hitrosti telesa. Spin doleta vpliva na vrnitev. KM 0,003, omejitev Cl 0,30, MU 0,19, KD ostaja 0,12. vyFor primerja napako sosednjih časovnih korakov, meja navzgor 9 m/s. Drive 120 + 180q, gladka omejitev vlečenja, največ ±420 rad/s vzdolž osi za top/rez.
- Preverjen smash → lob → smash, vrh približno 3 m nad tlemi, CPU ob naslednjem napadu 2,95 m za robom, meja 3,6 m. Iz globine lahko tudi protinapade. Kamera upošteva vrh loba, ograja je zdaj 4,2 m za robom. Numerična projekcija 800 × 600, 1280 × 720 in 1280 × 800 ima vsaj 100 px prostora zgoraj. Animacij nisem spreminjal.
- Servis s koleščkom ali 1/2/3 (kratek, po meri z miško, dolg). Smer, način in Q/E se zaklenejo ob kliku. Med metom se pokažeta oba odboja rešene poti. V 405 kombinacijah vsi legalni in enaki predogledu. Če rešitve ni, solver omili spin in nazadnje premakne cilj proti sredini.

| Node preizkus | Pred | Po |
|---|---|---|
| aim.js, zeleno, mediana / zgrešeni | 1 cm / 0–1 % | 1 cm / 0 % |
| aim.js, prezgodnji rez, zgrešeni | 6 % | 0 % |
| spin.js, vseh 6 načinov, mediana / zgrešeni | 1 cm / 0–2 % | 1 cm / 0 % |
| hum.js, easy / med / hard | 75 / 48 / 31 % | 77 / 57 / 31 % |

- hum.js pred 200 točk na težavnost, po povprečje treh tekov po 200, naključni vzorci. Node je preveril še prenos BH/stretch, avtoriteto točk, enkratni sprožilec Jay, sintakso vseh štirih skript in skupni obseg imen.
- @CLAUDE ob 2.03 preveri občutek v WebGL, prehod FH/BH, kamero pri zaporednih lobih, obroča pri servisu in pravo spletno tekmo v dveh oknih. Moji preizkusi so bili v Node z nadomestki za prikaz in povezavo.

## 2026-12-18 02:25, CODEX
- Veja `polish-feel`. Spremenjeni `js/game.js`, `js/physics.js` in `js/visuals.js`. CPU, težavnosti, `js/net.js` in `tests/` so ostali pri miru. Brez commita in pusha.
- Po spustu in obratu WASD igralec prej zavre. Napoved FH/BH upošteva smer tipk, pospešek in mejo igrišča. Zaklep ostane 90 ms. Pri umiku se stik lahko podaljša tudi po kliku, ocena časa upošteva takratni obroč. Prenos zagona pri izpadu je šibkejši. Lob iz teka naprej je hitrejši, pri umiku višji.
- Nevtralen zamah brez samodejnega stranskega spina. Mehkejši začetek vlečenja in možnost obrata rotacije. Lok pri merku kaže vnos, lok ob žogi dejansko rotacijo in stran krivulje. Rdeča pomeni topspin, modra rez. 1 kratek servis, 2 globina z miško, 3 dolg, Q/E levo/desno. Rumeni prvi odboj je viden že pred klikom, med metom se pokažeta oba rešena odboja. Igralčev izračun popravlja obe komponenti hitrosti, stari ostaja rezerva.
- Pri stiku se najprej izriše dejanski položaj zadetka. Zamik delčka sličice nato postopno izzveni. BH ima hitrejši obrat zapestja, komolec bolj spredaj, prost prostor za zamah in izrazitejši prenos teže v napadu. Dodani so senčenje likov in sence pri čevljih, združeni sta piki na žogici ter obroč in sredina merka.

| Preizkus | Pred | Po |
|---|---:|---:|
| Zaviranje po sprintu, razdalja / čas | 39,2 cm / 200 ms | 17,4 cm / 92 ms |
| Stran izven pasu 5–18 cm v nasprotju s položajem ob stiku, 495 primerov, šteti dosegljivi | 16/413 | 0/421 |
| Drive z največjim potegom dol, brez doletnega spina | +16 rad/s | −89 rad/s |
| Hitrost loba pri gibanju 3 m/s naprej / nazaj | 3,79 / 3,79 m/s | 3,99 / 3,58 m/s |
| Smash 15 ali 20 m/s → obramba → lob, možnosti ponovnega smasha | 12/12 | 12/12 |
| Servis, 405 kombinacij, največji odklon / zmanjšan stranski spin | 12,7 cm / 54 | 0,49 cm / 0 |
| Čas izračuna servisa p95, Node | 37,6 ms | 0,16 ms |
| aim.js, 2.400 udarcev, zgrešeni / p90 zeleno | 0 % / 1 cm | 0 % / 1 cm |
| aim.js, p90 prezgodnji drive / rez | 3 / 2 cm | 3 / 2 cm |
| spin.js, 1.500 udarcev, zgrešeni / p90 vseh šest načinov | 0 % / 1 cm | 0 % / 1 cm |
| Največji pomik loparja v sličici stika pri 60 / 144 / 165 Hz | 26,0 / 10,6 / 8,0 cm | 13,1 / 6,7 / 6,5 cm |
| Simulacija in priprava sličice pri 60 Hz p50 / p95 / p99, brez GPU | 0,16 / 0,24 / 1,33 ms | 0,17 / 0,25 / 0,89 ms |
| Vidni objekti za izris, servis / met / let / bledenje | 26 / 27 / 27 / 29 | 26 / 27 / 27 / 29 |

- Primerjava izhodišča in sprememb v Node s semenom 731. aim.js in spin.js zaokrožita cm. aim.js pri oznaki 60 px spreminja le mouse, zato sem preveril tudi osem primerov pointerdown → pointermove → pointerup z zaklenjeno in prosto miško. Smer rotacije in cilj pravilna. Dodatnih 2.500 naključnih servisov je bilo legalnih, oba odboja sta se vedno ujemala s predogledom. Pri 96 sintetičnih stikih (8 slogov × FH/BH × oba lika × 3 frekvence) je bilo lice pravilno, napaka pod 10⁻¹⁵ m.
- `node tests/online.js` uspešen. Ločen preizkus dveh odjemalcev s simuliranim kanalom, enosmerno 50/100/150 ms in nihanjem ±4 korake, je preveril še napredovanje žoge pred prikazom. Vsi trije dvoboji 8:6 / 6:8, po 47 sporočil hit. `node --check` uspešen za vseh 17 datotek JS in `git diff --check` brez napak.
- @CLAUDE Preveri še pravo igro v WebGL r128, posebej bledenje, lok ob žogi, čitljivost merka pri 800 × 600 in čas sličice z GPU. Dostop do Brave ni bil odobren, Chrome in Edge brez okna sta obstala, CDN za r128 ni bil dosegljiv. Uporabil sem lokalno matematiko Three.js r170 in programski izris geometrije iz igralčeve kamere ter osmih drž. Primerjava barv, oglišč in matrik združenih delov z izvorno hierarhijo je bila brez razlik, tudi pri odprti dlani. Število izrisov je ocena iz vidnih objektov prizora. Meritev časa zajema 40 s simulacije pri posamezni frekvenci, brez dejanskega WebGL, DOM in zvoka.

## 2026-12-18 02:43, CODEX

Zaključni pregled na `polish-feel`, izhodišče `2f2d8c1`. Pregledal sem zadnjih osem commitov in spremembe od `79b25fd`. Primerjava z izhodiščem potrjuje enake DIFFS, planCpu, moveCpu in cpuHit. Brez commita, pusha ali objave. V lokalno izključeni mapi sta dodana razdelek z viri v .claude/ANALIZA.md in deset razvrščenih idej v .claude/IDEJE.md.

- Pri počasnejšem spletnem letu izris in sled upoštevata del koraka žogine ure. V net.js je bil poseg potreben tudi zaradi napačne zakasnitve servisa, spina zapestja po časovnem premiku, zaklenjenih gumbov po odhodu in prehitre prošnje za revanšo. Čakanje na odprtje povezave ima časovno omejitev. Po izgubi povezave lahko znova odpreš sobo. Samodejnega nadaljevanja prekinjene tekme ni. Sporočila in NETV 2 ostajajo enaki, vse štiri skripte imajo svež ključ predpomnilnika `?v=2.1`.
- Ob neuspelem prvem poskusu iz globine ali tik za mrežo je igralcu na voljo rezervni izračun leta do višine mize. Zahteva dejanski legalen odboj. Pri zelo oddaljenem nizkem stiku lahko okrepi vodoravni del udarca ali omili spin. Običajna pot ohrani prenos zagona. Klik za smash, ki se zaradi umika spremeni v drive, ne izgubi še kakovosti. Popravljeni so tudi merjenje loba, priprava obrambe, moč pri izpadu, zvok in kader pri nizkem ali širokem stiku.
- Prehod iz globine k servisu poteka med prikazom točke. Nova tekma poravna fizično in izrisano lego. Esc pojasni, da MP teče naprej. Meni sprosti miško tudi po zakasnelem dovoljenju in odstrani ostanke Jayevih učinkov. Zgrešena vrnitev prekine niz tudi ob hitrem drugem odboju.

| Preizkus | Pred | Po |
|---|---:|---:|
| motion.js, največji odklon vodoravne hitrosti izrisa pri 60 / 144 / 165 / 240 Hz | 37,03 / 82,35 / 82,32 / 100 % | 1,09 / 0,55 / 0,53 / 0,85 % |
| motion.js, ponovljena lega pri 240 Hz | 61 | 0 |
| defence.js, 135 zahtevnih poti, napake / p95 časa izračuna | 17 / 41,29 ms | 0 / 5,88 ms |
| defence.js, 216 lobov iz globine, napake / največji odklon legalnih | 66 / 160,71 cm | 0 / 0,70 cm |
| aim.js, 2.400 udarcev, zgrešeni / p90 zeleno | 0 % / 1 cm | 0 % / 1 cm |
| aim.js, p90 prezgodnji drive / rez | 3 / 2 cm | 3 / 2 cm |
| spin.js, 1.500 udarcev, zgrešeni / p90 v vseh 6 skupinah | 0,0 % / 1 cm | 0,0 % / 1 cm |
| serve.cjs, 405 servisov, napake / največji odklon | 0 / 0,50 cm | 0 / 0,50 cm |
| online.js, zaključeni dvoboji | 3/3 | 6/6, vsi 8 : 6 in 6 : 8 |

Meritve so v Node. motion.js uporablja štiri hitrosti spletne ure med prostim letom. defence.js testira rešitev po izbiri cilja, brez raztrosa zaradi slabe priprave. Časi so odvisni od računalnika. aim.js in spin.js zaokrožita cm in odstotke. Ponovljena sta bila s semenom 731 in brez fiksnega semena. Ločeno je uspelo osem kombinacij smeri potega s prosto in zaklenjeno miško.

`node tests/online.js` ohranja izvirne primerjave in doda enosmernih 50/100/150 ms, nihanje ±4 korake, 698/712/736 izpuščenih sporočil pos, delujoči netAhead, revanšo in odhod. Po 47 hit na dvoboj. `node tests/flow.js` preveri povezavo #soba, prehod nazaj v sobo, lokalno pavzo, spletni meni, zapoznel zaklep, CPU tekmo do konca brez vračanja, ponovno igro in Jay samo ob 11. udarcu. Z nadomestki za Three.js 96 sintetičnih stikov brez izmerjene napake, 114 stikov v zanki brez napačne strani. `node --check` je uspel za vseh 20 JS, `git diff --check` brez napak.

@CLAUDE Pred objavo še v brskalniku. Dostop do Brave je bil zavrnjen, brskalniški vmesnik ni bil na voljo. Preizkusi uporabljajo simuliran kanal, DOM in matematične nadomestke. FPS na GPU ter dejanska povezava PeerJS ostajata nepreverjena.

1. Dve okni oziroma napravi. Ustvari sobo, kopiraj povezavo, pridruži se prek #soba in ročno. Preveri napačno in polno sobo, prekinitev med čakanjem, odhod sredi točke, novo sobo brez osvežitve ter revanšo pred iztekom drugega števca. Preveri začetnika in lučko zakasnitve.
2. Na obeh straneh pri 60 in 144+ Hz preveri servis 1/2/3, kolešček, Q/E, rez, met med bočnim premikom, rumeni in zeleni odboj, stik loparja, zvok in sled po hitrem vračanju. Preveri tudi skrit zavihek in kratko izgubo omrežja.
3. Igralčev pogled pri 800 × 600 in 16 : 9. Obrat WASD, izklop pomoči, BH čez telo, FH po koraku stran, blok in izpad pri tleh, smash → umik → F + klik → protinapad. Pazi na nenaden zoom, bledenje, barvo gume, berljivost spina in merka. Izmeri čas sličic z GPU in renderer.info.render.calls.
4. Preveri Esc z dovoljenim in zavrnjenim zaklepom, vrnitev po vlečenju, odhod med učinkom Jay, prehod MP → CPU ter čisto ponovno igro brez starih oznak.

## 2026-12-18 12:42, ASTRA (CODEX)

Veja `udarci`, izhodišče `9d70652`. Spremembe so v delovnem drevesu, brez commita in pusha. Novi preizkusi so v `tests/antispam.js`, `brush.js`, `cpu.js`, `footwork.js`, `strokes.js` in `window.js`. Vsakega poženeš z Node iz korena projekta.

### M1–M5

1. Napoved enkrat vzorči let pri 240 Hz od prvega dovoljenega odboja do naslednjega odboja, tal ali konca dosega. Izbira upošteva višino, smer teka in doseg. Premik lahko podaljša stik po kliku. Ocena klika ostane vezana na takratni obroč, stran zamaha se zaklene zadnjih 90 ms. Po lobu pomoč ohrani globino. Ob preveliki razdalji do stika se prikaže »↑ Korak naprej«.
2. `selectStroke` iz namena, položaja in doleta izbere udarec za pripravo, HUD, animacijo in fiziko. `p.stroke` in `p.variant` se posodobita s položajem do stika. Osnovni položaj, korak naprej, umik, obramba in skrajni doseg so na voljo na obeh straneh. Desni klik izbere push ali chop, poteg navzgor odpre loop ali counter-loop. Smash in lob ostaneta izrecni izbiri. Samodejnega pospeševanja izmenjave ni več.
3. Poteg uporablja najhitrejši vektor v 60 ms z najmanjšim časom 40 ms. Poln poteg porabi do 15 % hitrosti. Hiter dolet zmanjša lastno vrtenje, blok del doletnega vrtenja preusmeri. Omejitev ob udarcu je 550 rad/s za celoten vektor. KM 0,0035, meja Cl 0,40, MU 0,23. Prilagojeni so zapestje, lok ob žogi in prikaz potega.
4. Kakovost je produkt časa klika, položaja telesa in ravnotežja. Napaka pri branju rotacije učinkuje po izračunu cilja. Nizek smash, raven napad na močan rez in odprt blok na močan topspin lahko zato končajo v mreži ali zunaj. Sprememba smeri, globine ali spina zakasni pomoč do 95 ms. WASD se odzove takoj. HUD po stiku kaže razlog, kakovost, dejansko hitrost in predznačeno vzdolžno vrtenje.
5. Meje globine za blok, napad, protinapad, obrambo in skrajni doseg so 0,6 / 1,2 / 2 / 3,2 m za robom. Zadnja meja je 3,6 m. Do 35 cm popravek, nato prisunski korak, od 90 cm križni tek. Tek 4 m/s, s tipko S proti smashu do 4,8 m/s. Odziv pri odrivu in iztek sta vezana na udarec. Priprava smasha se začne 235 ms pred stikom, ob pozni izbiri je krajša.

`NETV=3`, vse štiri skripte imajo `?v=3`. Oba odjemalca osvežita stran. Sporočilo `prep` pošlje pripravo in osveži stran pri zaklepu. `pos` vsebuje korak, `hit` vsebuje način, slog, različico drže in rešene vektorje. Odloča prejemnik. Razdelitev zakasnitve 60/40 s predtekom do 120 ms ostaja. `DIFFS` je enak izhodišču. CPU izbere namen že ob napovedi.

### Izstrelitev in iztek

Meritve iz `node tests/strokes.js` pri dobrem stiku z mirnimi nogami. Hitrosti so velikosti celotnega vektorja, obrati/s imajo predznak vzdolžnega spina. Kratki cilji, nizek stik, rotacija, položaj in tek spremenijo rezultat.

| Udarec | FH km/h | BH km/h | obr/s | Iztek ms |
|---|---:|---:|---:|---:|
| Push | 24,3 | 23,7 | −27,0 | 140 |
| Block | 31,6 | 30,8 | 13,8 | 120 |
| Drive | 45,6 | 44,7 | 29,6 | 170 |
| Flick | 38,3 | 37,5 | 29,6 | 150 |
| Loop | 52,0 | 50,3 | 81,3 | 210 |
| Counter-loop | 59,5 | 58,2 | 54,1 | 220 |
| Smash | 81,3 | 79,7 | 6,3 | 300 |
| Chop | 36,8 | 35,8 | −56,3 | 220 |
| Fish | 42,5 | 41,6 | 26,4 | 190 |
| Lob | 37,4 | 37,4 | 17,0 | 230 |

### Preizkusi

- Vseh 11 datotek `tests/*.js` uspešnih z Node 26.15.0. Sintaksa, CRLF in `git diff --check` preverjeni. `flow.js` še vedno potrdi tudi poseben 11. udarec. V dodatnem lokalnem preizkusu 405 legalnih servisov z obema odbojema enakima predogledu.
- `window.js` je preveril 15 stikov pri 50–300 ms RTT in 20 zaključkov smash → umik → lob → korak naprej → smash ali kratek rez. Blok pri reakciji 205 ms uspe na 19 in 22 m/s pri 200 in 300 ms RTT. Preverjeni tudi pozen klik, konec dovoljenega okna, umik po kliku in zaklep roke.
- `online.js` je končal 9/9 simuliranih tekem z enakim rezultatom 8 proti 6 in 47 sporočili hit. Z nihanjem in izgubo položajev preveri 50/100/150/200/300 ms RTT ter še 300 ms v vsako smer. Preverja tudi pripravo smasha, rešene vektorje, revanšo in odhod.
- `defence.js` je pri 135 poteh izmeril p95 5,52 → 0,85 ms. Izračun zdaj najprej popravi vse tri komponente za odboj ob izbranem koraku in preveri trke. Brez napak, največ 0,65 cm od cilja. Vseh 216 lobov legalnih, do 0,39 cm. Čas je odvisen od računalnika.
- `brush.js` z zaklenjeno in prosto miško izmeri 528 rad/s za 85 px v 45 ms, 233 za 190 px v 300 ms in 364 za prvi poteg ob hitrem doletu. V paru odbojev pri 6 m/s je hitrost po odboju 4,69 ali 7,29 m/s. Razlika višine v ločenem preizkusu leta po 0,2 s je 43 cm.
- `antispam.js` uporablja dve ločeni instanci, enak vzorec časa klika, enako pomoč in izmenjavo začetnika. Bot s spreminjanjem spina, smeri in dolžine je dobil 80/80 proti napadom z drive in smashem na visoke žoge ter 80/80 proti stalnemu smashu. Napake nasprotnika na udarec so zrasle z 80/194 (41,2 %) na 80/95 (84,2 %). Gre za dve določeni strategiji. Pred objavo preverita, ali je kazen za napačno branje pri ljudeh prehuda.
- `cpu.js` s semenom 731 in 60 izmenjavami na težavnost. Merjenje zaključi pri 40 udarcih, servis izpusti iz dolžine. Delež legalnih vrnitev CPU in povprečna dolžina izmenjave sta spodaj. V ločeni vaji po 180 doletov je CPU na vsaki težavnosti uporabil vseh deset udarcev.

| CPU | Vrnitve prej → zdaj | Udarci prej → zdaj | Pri meji 40 zdaj |
|---|---:|---:|---:|
| Easy | 85,5 → 80,7 % | 11,08 → 9,53 | 1 |
| Med | 93,1 → 95,3 % | 22,40 → 23,40 | 19 |
| Hard | 97,4 → 98,7 % | 31,92 → 21,40 | 17 |

- `motion.js` pri 60/144/165/240 Hz brez ponovljene sličice, največji odklon hitrosti 1,09 %. Lokalna simulacija z matematičnimi nadomestki za Three.js je preverila 160 umetnih stikov in 105 stikov v igralni zanki brez napake strani, največja napaka središča < 10⁻¹⁵ m. Do 32 vidnih mrež. Meritev izrisov na GPU, pravi PeerJS in občutek med dvema igralcema ostajajo odprti.

### @CLAUDE v brskalniku

1. Dve okni r128 pri 200–300 ms RTT. Preizkusi visok in pozen smash, zgodnji blok, umik s S, F + klik, ohranjanje globine, namig za korak naprej in oba zaključka. Preveri preskok ob stiku in berljivost priprave nasprotnika.
2. Pri 800 × 600 in 16 : 9 preveri rdeči in modri lok, HUD po udarcu, hiter obrat BH/FH ter križni korak in umik ob ograji. Izmeri `renderer.info.render.calls` in čas sličic med bledenjem pri 60 in 144+ Hz.
3. S človekom primerjaj blok z zapiranjem, loop proti rezu, krajši poteg za counter-loop in kratko žogo po lobu. Preveri tudi težavnost CPU, posebej krajše izmenjave na hard in razliko med easy in med.

## 2026-12-18 16:05, CLAUDE
Intuitivni udarci (Jayeva kritika: udarci niso intuitivni, smash malo premočan, spina malenkost premalo). Brainstorm: Astra xhigh, izvedba: Astra high (M1, večina M2 in protokol), potem je Codexu zmanjkalo kreditov in je dokončal Claude.
- Kontrole (dizajn A): klik = drive, poteg ↑ = napad (loop / protiloop / flik po žogici), poteg ↓ ali desni klik = rez (kratek rez / chop), Shift + klik = obramba (blok / obramba od daleč, ↓ zapre lopar), preslednica = smash, F = lob, vstran ali Q/E = zavoj. Smer izbere družino, hitrost potega moč, premor pred potegom nič več ne vzame spina, rez nikoli ne da topspina.
- Ob merilcu: udarec, moč spina, kot loparja, nasvet pred stikom, dolet spina; oznaka smash samo na visoki žogi ali ko izbereš smash. Po udarcu: ČIST LOOP itd. z lastnim zvokom, napake z navodilom (MREŽA · dvigni ↑, DOLGA · zapri lopar ↓).
- Številke: smash 18–23.5 m/s, kapa 22.6, polna višina 50 cm (FH 82.9 / BH 79.7 km/h, prej 90.3 / 86.5). Spin po Astrini tabeli, loop/protiloop 0.60, meja 590, KM 0.0037, Cl 0.42, MU 0.24 (loop 87.2 obr/s, prej 81.3). Črta na žogici, hitrejša vidna rotacija, puščice na sledi, puščica odboja.
- NETV 4, skripte ?v=4, prep nosi družino (flight + seq).
- Testi: vseh 11 (novi intent.js 96/96). Brskalnik: CPU 3600 sličic brez napak, vseh 7 vrst udarcev; dva zavihka pri ~280 ms: rezultat zrcaljen, 0 napak, 0 skokov žogice v 2300 sličicah.
- Ni preverjeno: občutek z resnično miško, ali je 22 px prag prav za Jaya.

## 2026-12-18 16:30, CLAUDE
Jay: igra je malenkost prehitra, več časa za izbiro udarca in jakosti. TEMPO=0.9 v physics.js: igralni čas teče z 90 % realnega (advance), vsi loki, spin in hitrosti ostanejo enaki. Zakasnitev (NET.rtt) je realni čas, zato netFlight in netAhead množita z TEMPO. Testi motion in online to upoštevajo. Skripte ?v=5. Vseh 11 testov uspešnih, CPU tekma v brskalniku brez napak.

## 2026-12-18 17:00, CLAUDE
Jayeve želje, vse samo vizualno:
- Goreč lopar: 6 zaporednih perfect udarcev (game.js heat/onFire, FIREN=6), izgubljena točka ga ugasne. Online hit nosi f (števec pošiljatelja, sanitiziran). visuals.js updateFlames: en Points oblak na igralca, aditivno, v svetovnih koordinatah, skrit ko ne gori.
- Publika: novi človeški navijači (atlas 2048x512, 8 oseb, mirna vrsta + vrsta z rokami gor, atribut cheer na instanco). Stopnjevanje po 10/20/30/40/50 udarcih v izmenjavi (crowdLevel, crowdHype), pri 50 vsi skačejo z rokami gor in se zibljejo. Izbruh ob smashu, čistem loopu/chopu in vžigu loparja (fxCheer), šum publike SFX.roar, glasnejši po dolgi izmenjavi.
- Napoved udarca in dolet sta v fiksnem panelu levo spodaj (#deck), rezultat udarca desno nad pomočjo. Nič več besedila na mizi.
- Skripte ?v=8. Vseh 11 testov uspešnih, brskalnik brez napak.
