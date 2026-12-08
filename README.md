# Gasilski večer iger — PGD Trebija

Statična spletna aplikacija (React + Vite) za vodenje gasilskega večera iger brez lastnega strežnika. Vsi podatki turnirja se shranjujejo lokalno v brskalniku (`localStorage`), po želji pa lahko voditelj vklopi deljenje stanja v živo za gledalce.

## Funkcionalnosti

- **Člani:** dodajanje, urejanje, brisanje, preprečevanje praznih in podvojenih imen, abecedno razvrščanje po slovenščini.
- **Igre:** seznam potrjenih iger večera, ki lahko potekajo hkrati na več mizah.
- **Skupine:** naključno razporejanje s prilagodljivo velikostjo skupine in izbiro za preostale člane (dodatna manjša skupina ali razporeditev v obstoječe), urejanje imen skupin, ročno prestavljanje članov (povleci in spusti na računalniku, meni »Prestavi« na telefonu), dodajanje zamudnikov v obstoječe skupine s prednostjo za nepolne skupine ter animirano razdeljevanje.
- **Turnir in lestvica:** sistem »vsak z vsakim« (round-robin) za vsako igro, zgornjetrikotne tabele rezultatov (zmaga, izenačenje, poraz, čiščenje), hkratno urejanje vseh iger, lestvica v živo in razčlenitev točk po igrah.
- **Razrešitev neodločenega izida in slavje:** žreb igre z animiranim bobnom, ločen krog samo med izenačenimi skupinami in celozaslonsko slavje zmagovalca.
- **Deljenje v živo in posnetek stanja:** 6-mestna koda sobe, QR koda, neposredna povezava za gledalce (`Samo za ogled`) ter statična povezava do posnetka stanja brez spletne povezave v živo.
- **Orodja:** nastavljivo točkovanje (privzeto 1 / 0,5 / 0), izvoz in uvoz varnostne kopije JSON, ponastavitev turnirja ali vseh podatkov, tiskanje lestvice in stikalo za animacije (spoštuje tudi sistemsko nastavitev `prefers-reduced-motion`).

---

## Lokalni zagon

Zahteve: **Node.js 20+** in **npm**.

```bash
# 1. Namesti odvisnosti
npm install

# 2. Zaženi razvojni strežnik
npm run dev
```

Aplikacija bo na voljo na lokalnem naslovu, ki ga izpiše Vite (običajno `http://localhost:5173`).

### Zagon testov

```bash
npm test
```

---

## Gradnja produkcijske različice

```bash
npm run build
```

Statične datoteke se zgradijo v mapo `dist/`. Produkcijski rezultat lahko lokalno predogledaš z:

```bash
npm run preview
```

### Namestitev na telefon in uporaba brez povezave

Aplikacijo lahko v podprtem brskalniku namestiš na začetni zaslon kot progresivno spletno aplikacijo. Na Androidu uporabi gumb **Namesti aplikacijo** v glavi ali namestitveno možnost brskalnika. Na iPhonu/iPadu v Safariju izberi **Deli → Dodaj na začetni zaslon**. Namestitev in servisni delavec delujeta na varni povezavi HTTPS; GitHub Pages jo zagotavlja samodejno.

Po prvem obisku aplikacija predpomni svoj uporabniški vmesnik in ga lahko ponovno odpreš brez povezave. Podatki turnirja ostanejo v lokalni shrambi brskalnika; deljenje v živo še vedno zahteva internet in ni na voljo brez povezave.

Če aplikacijo gostiš v podmapi (npr. GitHub Pages `/ime-repozitorija/`), nastavi osnovno pot z okoljsko spremenljivko `VITE_BASE` (ali uredi privzeto vrednost v datoteki `vite.config.js`):

```bash
VITE_BASE=/gamenight-pgd-trebija/ npm run build
```

---

## Objava na GitHub Pages

Projekt že vključuje delovni tok GitHub Actions v `.github/workflows/deploy.yml`, ki samodejno zgradi in objavi aplikacijo ob vsakem potisku (`push`) na vejo `main` ali ob ročnem zagonu.

### Korak za korakom za vklop GitHub Pages

1. Odpri repozitorij na GitHubu.
2. Klikni **Settings** (Nastavitve) v zgornjem meniju repozitorija.
3. V levem stranskem meniju izberi **Pages**.
4. Pod razdelkom **Build and deployment** nastavi **Source** na **GitHub Actions**.
5. Potisni spremembe na vejo `main` (ali v zavihku **Actions** izberi delovni tok **Deploy to GitHub Pages** in klikni **Run workflow**).
6. Po končani gradnji bo na vrhu strani **Settings → Pages** prikazan javni spletni naslov aplikacije, npr.:
   `https://<uporabnik>.github.io/gamenight-pgd-trebija/`

Ker aplikacija uporablja hash usmerjanje (`#/watch/<KODA>` in `#/snapshot/<PODATKI>`), osveževanje strani in neposredne povezave delujejo brez napak 404 na GitHub Pages.

---

## Deljenje z gledalci v živo

1. Na napravi voditelja klikni gumb **Deli** v glavi aplikacije in nato **Začni deljenje v živo**.
2. Aplikacija ustvari 6-mestno **kodo sobe** in **QR kodo** s povezavo za gledalce.
3. Gledalci lahko poskenirajo QR kodo, odprejo kopirano povezavo ali na začetnem zaslonu kliknejo **Pridruži se kot gledalec** ter vnesejo kodo sobe.
4. Gledalci vidijo turnir v načinu **Samo za ogled** — vsi gumbi za urejanje so skriti, naprava voditelja pa tudi tehnično zavrača vsa sporočila, ki bi želela spremeniti stanje.
5. Ko voditelj klikne **Ustavi deljenje**, se vsi gledalci odklopijo in koda sobe preneha veljati.

### Znane omejitve deljenja v živo

- **Naprava voditelja mora ostati odprta v ospredju:** deljenje poteka neposredno med napravami (WebRTC prek PeerJS brez lastnega strežnika). Aplikacija na napravi voditelja samodejno uporablja **Screen Wake Lock API**, ki prepreči samodejno ugašanje zaslona (podprto v sodobnih brskalnikih Chrome, Edge, Safari 16.4+ in Firefox 126+ prek HTTPS), vseeno pa mobilni brskalniki prekinejo povezave, če aplikacijo zapreš v ozadje ali ročno zakleneš zaslon. Če voditelj osveži stran, aplikacija ponudi nadaljevanje deljenja z isto kodo.
- **Potrebna je internetna povezava:** vse naprave (voditelj in gledalci) potrebujejo dostop do interneta za vzpostavitev WebRTC povezave prek javnega signalnega strežnika PeerJS. Brez vklopa deljenja aplikacija deluje popolnoma brez povezave (offline).
- **Omejitev števila gledalcev:** največ **30 hkratnih gledalcev** na eno sobo, da naprava voditelja ostane odzivna.
- **Stroga mobilna omrežja ali požarni zidovi:** nekatera omrežja blokirajo neposredne povezave WebRTC. V takem primeru v pogovornem oknu **Deli** uporabi gumb **Kopiraj povezavo do posnetka**, ki trenutno stanje stisne neposredno v URL (`#/snapshot/...`) in deluje povsod brez povezave v živo.
