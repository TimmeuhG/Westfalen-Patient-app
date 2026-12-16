# Westfalen Medical – patiëntenapp (prototype)

Klikbaar en functioneel prototype van een Nederlandstalige webapp voor patiënten met zuurstoftherapie thuis.
Mobiel eerst, werkt ook op tablet en desktop. **Bevat uitsluitend fictieve gegevens.**

Belangrijkste functies:

- **Tellerstand doorgeven voor de stroomkostenvergoeding**: apparaat kiezen (automatisch bij één apparaat), laatste stand met afleesdatum, invoer in uren met komma als decimaalteken, controle bij een lagere stand per apparaat, samenvatting vóór verzending, ontvangstbevestiging en historie. Dubbel versturen wordt voorkomen (knopblokkade + idempotency-sleutel in de datalaag).
- **Monteursbezoeken** (eerste controle, jaarcontrole, onderhoud): kaart op het startscherm, overzicht en detailscherm met geplande datum, verwachte aankomsttijd en bezoekadres. Toont ook gewijzigde en geannuleerde bezoeken en een knop ‘Bel Westfalen Medical’.
- **Apparatuur zoals Westfalen Medical die levert** (stationaire concentrator en mobiele Inogen Rove 6) met passende accessoires uit de vergoede zorg (neusbril, zuurstofslang, connector, masker, draagtas), elk met een afbeelding.
- Zuurstofleveringen, mijn apparatuur, accessoires bestellen, contact en profiel (adreswijziging).

## Demo lokaal starten

Vereist: Node.js 20 of hoger.

```bash
npm install
npm run dev
```

Open daarna <http://localhost:5173>. Op een telefoon in hetzelfde netwerk: gebruik het `Network`-adres dat Vite toont.

Productiebuild (statische bestanden in `dist/`, te hosten op elke webserver):

```bash
npm run build
npm run preview
```

### Pitch-demo (automatisch, met voice-over)

Open `#/pitch` (live: https://timmeuhg.github.io/Westfalen-Patient-app/#/pitch) of kies *Pitch-demo afspelen* op de inlogpagina of onder Profiel > Demo-instellingen. Na *Start* klikt de app zichzelf in ongeveer twee minuten door inloggen, startscherm, tellerstand, accessoires, de AI-assistent en het contactformulier. Een verteller legt uit wat er gebeurt (ondertitels in beeld); de assistent spreekt met een eigen stem. Spatiebalk = pauze, Esc = stoppen. Gebruik Microsoft Edge voor de natuurlijkste stemmen. Teksten en stappen staan in `src/pitch/pitchScript.ts`.

### Demo-instellingen

Onder **Profiel → Demo-instellingen** staan knoppen om tijdens een demonstratie te laten zien:

- **Verwerk openstaande wijzigingen (backoffice)**: zet profielwijzigingen op ‘Verwerkt’ en accessoireaanvragen op ‘In behandeling’.
- **Simuleer een verbindingsstoring**: alle schermen tonen hun foutmelding met ‘Opnieuw proberen’ en een belknop.
- **Toon lege situatie**: patiënt zonder afspraken, apparaten en aanvragen (lege schermen).
- **Toon patiënt met één apparaat**: het apparaat wordt bij de tellerstand automatisch gekozen.
- **Demo opnieuw beginnen**: terug naar de beginsituatie.

Alle invoer wordt bewaard in `localStorage` van de browser en blijft dus staan na vernieuwen.

### Telefoonnummer configureren

Kopieer `.env.example` naar `.env.local` en pas aan:

```
VITE_CONTACT_PHONE_DISPLAY=0800 123 45 67
VITE_CONTACT_PHONE_TEL=+31800123456
VITE_CONTACT_HOURS=Maandag t/m vrijdag van 8.00 tot 17.00 uur.
```

## Testen

End-to-end tests met Playwright (mobiel formaat Pixel 7, plus layoutcontrole op tablet en desktop):

```bash
npm run test:e2e:install   # eenmalig: Chromium downloaden
npm run test:e2e
```

`tests/tellerstand-monteur.spec.ts` test op mobiel formaat:

- de twee hoofdacties zijn direct zichtbaar op het startscherm;
- tellerstand: apparaat kiezen, laatste stand + datum, foutmeldingen, komma als decimaalteken, controle bij lagere stand (met belknop), samenvatting, ‘Uw tellerstand is ontvangen’, dubbel tikken levert één registratie op, historie blijft na vernieuwen;
- vergelijking per apparaat en automatische keuze bij één apparaat;
- monteursbezoek met tijdvak, met alleen een datum, met alleen een verwachte maand, gewijzigd, geannuleerd en ‘Er is nog geen monteursbezoek gepland’.

`tests/kernflows.spec.ts` controleert of een patiënt zelfstandig:

1. een afspraak kan bekijken;
2. (tellerstand: zie hierboven)
3. een accessoire kan aanvragen (aantal, adrescontrole, aanvraagnummer, status ‘Aanvraag ontvangen’);
4. een vraag kan stellen via het contactformulier;
5. een adreswijziging kan doorgeven (huidig adres blijft zichtbaar tot verwerking);

en dat alles na vernieuwen van de pagina terug te zien is. Daarnaast worden lege schermen en storingsmeldingen getest.

## Opbouw

```
src/
  config.ts                 configuratie (telefoonnummer, openingstijden, databron)
  data/
    types.ts                domeinmodel: contract tussen schermen en systemen
    DataService.ts          interface per domein (afspraken, apparatuur, bestellingen, contact, patiënt)
    DataContext.tsx         levert de service aan de schermen + useAsync-hook
    demo/seed.ts            fictieve demopatiënt en catalogus
    demo/DemoDataService.ts demo-implementatie op localStorage
    validation.ts, format.ts
  screens/                  één bestand per scherm, praten alleen met DataService
  components/               layout, navigatie, gedeelde UI-bouwstenen
tests/                      Playwright-tests
```

### Koppelen met Westfalen-systemen

De schermen kennen alleen de interface `DataService` (`src/data/DataService.ts`), opgesplitst per domein:

| Domein | Interface | Mogelijke bron |
|---|---|---|
| Afspraken (leveringen + monteursbezoeken) | `AppointmentService` | planning / routeplanning; tijdvak = indicatieve aankomsttijd uit de planning |
| Apparatuur + tellerstanden | `DeviceService` | asset- / servicebeheer |
| Accessoires + aanvragen | `OrderService` | orderverwerking / ERP |
| Contactvragen | `ContactService` | klantenservice / CRM |
| Patiëntgegevens + wijzigingen | `PatientService` | patiëntadministratie / CRM |

Een koppeling maken:

1. Schrijf een klasse die `DataService` implementeert (bijv. `src/data/westfalen/WestfalenDataService.ts`) en de API's aanroept. Per domein mag een andere bron gebruikt worden.
2. Vertaal API-antwoorden naar de types in `types.ts` en gooi bij fouten een `DataError` met een patiëntvriendelijke tekst.
3. Kies de implementatie in `createDataService()` in `DataContext.tsx`, bijvoorbeeld op basis van `VITE_DATA_SOURCE`.

Aandachtspunten voor productie: authenticatie (bijv. DigiD of eigen inlog), AVG/NEN 7510 rond medische gegevens, logging, en een echte statusflow voor aanvragen en wijzigingen.

## App-weergave en portaal

- Op de telefoon gedraagt de site zich als een app: vaste bovenbalk met ‘Terug’, eigen scrollgebied, tabbalk onderin met veilige marges voor de notch en het thuisbalkje, en schermovergangen (uit bij ‘beweging verminderen’).
- **Installeerbaar (PWA):** `manifest.webmanifest`, app-iconen in `public/icons/` en een service worker (`public/sw.js`, alleen in de productiebuild). Onder Profiel staat uitleg ‘Zet de app op uw beginscherm’.
- **Demo op laptop:** rechtsboven staat een schakelaar **App / Portaal**. ‘App’ toont de app in een telefoonframe, ‘Portaal’ de volledige laptopweergave met navigatie links. De keuze wordt onthouden.

| App op telefoon | Laptop: app | Laptop: portaal |
|---|---|---|
| ![](docs/screenshots/18-app-start.png) | ![](docs/screenshots/19-desktop-app.png) | ![](docs/screenshots/20-desktop-portaal.png) |

## Afbeeldingen van apparatuur

De mobiele concentrator (Inogen Rove 6) gebruikt de foto van westfalenmedical.nl, met toestemming van Westfalen Medical. Laadt die foto niet, dan valt de app terug op de illustratie (`fallbackSrc`). Voor de overige producten staat op westfalenmedical.nl geen productfoto; daarvoor gebruikt de app eigen SVG-illustraties in `public/img/apparatuur/`. Vervangen kan zonder codewijziging: zet een foto met dezelfde bestandsnaam in die map, of geef in `src/data/demo/seed.ts` (later: de productcatalogus) een ander `image.src` op. Dat mag ook een volledige URL zijn.

## Toegankelijkheid en ontwerp

Huisstijl afgeleid van westfalenmedical.nl (december 2026): Westfalen-rood `#DA0025` voor primaire knoppen, rechte knoppen van 56px hoog met halfvette tekst, zwarte koppen en leigrijze lopende tekst (`#3D4750`), lichtgrijze vlakken, dunne lijniconen met pijl naar rechts, en een warme u-vorm (‘Wij helpen u graag verder’). Het eigen lettertype ‘Westfalen News Sans’ wordt niet meegeleverd (licentie); het wordt gebruikt als het op het apparaat staat, anders het systeemlettertype. Voor leesbaarheid gebruikt de app normaal gewicht in plaats van light.

- Basisletter 18px, knoppen en invoervelden minimaal 56px hoog, iconen altijd met tekstlabel.
- Hoog contrast, zichtbare focusrand, ‘Direct naar de inhoud’-link, foutmeldingen gekoppeld aan velden (`aria-describedby`, `aria-invalid`).
- Vaste navigatie onderaan op mobiel en tablet, zijbalk op desktop.
- Eenvoudig Nederlands met u-vorm.

## Tellerstand met foto

De patiënt vult de stand zelf in en kan een foto van het display meesturen als bewijs voor de backoffice. Automatisch uitlezen (OCR in de browser en een Claude-serverfunctie) is geprobeerd en bewust weggelaten: echte tellerfoto's werden in de browser niet gelezen. De code staat in de git-geschiedenis (PR #12 en #20) als het later toch nodig is.

## Visuele poetsronde (voor / na)

- Startscherm: vier gelijke tegels met korte uitleg in plaats van twee grote rode blokken.
- Afspraakkaarten met een kalenderblok (dag, datum, maand), "Over 5 dagen" groot in beeld en het tijdvak in een eigen vak.
- Rustiger kaarten (zachte schaduw, ronde hoeken), apparaatfoto boven de tekst op de telefoon, tabblad "Apparatuur" op één regel.

| | Start | Afspraken | Apparatuur |
|---|---|---|---|
| Voor | ![](docs/screenshots/polish-voor-start.png) | ![](docs/screenshots/polish-voor-afspraken.png) | ![](docs/screenshots/polish-voor-apparatuur.png) |
| Na | ![](docs/screenshots/polish-na-start.png) | ![](docs/screenshots/polish-na-afspraken.png) | ![](docs/screenshots/polish-na-apparatuur.png) |

## Service-verbeteringen

Toegevoegd na een vergelijking met de apps van andere zuurstofleveranciers:

- **Foto van de teller meesturen** bij de tellerstand (niet verplicht), zodat de backoffice kan controleren. Ook een foto bij een vraag via Contact.
- **"Hoe was het bezoek?"** met drie grote smileys na een afgerond monteursbezoek, op het startscherm en bij het bezoek.
- **Uitleg per apparaat** (voorbeeldteksten): plaatsing, filter, accu, reizen.
- **"Bel mij terug"** met voorkeur voor ochtend of middag. "Backoffice verwerken" in de demo-instellingen zet het verzoek op gebeld.

| Hoe was het bezoek? | Foto van de teller | Uitleg per apparaat | Bel mij terug |
|---|---|---|---|
| ![](docs/screenshots/21-bezoek-smileys.png) | ![](docs/screenshots/22-tellerstand-foto.png) | ![](docs/screenshots/23-uitleg-apparaat.png) | ![](docs/screenshots/24-terugbellen.png) |

## Seniorvriendelijk ontwerp (voor / na)

- Grotere basistekst (19px) met knop **AA** rechtsboven: normaal, groot, extra groot (onthouden op het apparaat).
- Knoppen en invoervelden minimaal 60px hoog, tabbalk 70px, ruimere aanraakvlakken.
- Startscherm: vier grote tegels (Tellerstand, Monteursbezoek, Accessoires, Contact) en een vaste "Hulp nodig?"-kaart met belknop.
- Stappenbalk "Stap X van 3" in de tellerstand- en accessoireflow.

| | Start | Tellerstand | Accessoires | Monteursbezoek |
|---|---|---|---|---|
| Voor | ![](docs/screenshots/voor-start.png) | ![](docs/screenshots/voor-tellerstand.png) | ![](docs/screenshots/voor-accessoires.png) | ![](docs/screenshots/voor-monteursbezoek.png) |
| Na | ![](docs/screenshots/na-start.png) | ![](docs/screenshots/na-tellerstand.png) | ![](docs/screenshots/na-accessoires.png) | ![](docs/screenshots/na-monteursbezoek.png) |

## Screenshots (mobiel)

| Start | Tellerstand: samenvatting | Ontvangen | Monteursbezoek | Gewijzigd bezoek |
|---|---|---|---|---|
| ![](docs/screenshots/01-start-boven.png) | ![](docs/screenshots/06-tellerstand-samenvatting.png) | ![](docs/screenshots/07-tellerstand-ontvangen.png) | ![](docs/screenshots/09-bezoek-met-tijdvak.png) | ![](docs/screenshots/10-bezoek-gewijzigd.png) |

| Mijn apparatuur | Accessoires |
|---|---|
| ![](docs/screenshots/15-apparatuur.png) | ![](docs/screenshots/16-accessoires.png) |

Let op: de demo-opslag heeft een versienummer. Na deze update start de demo eenmalig opnieuw met de beginsituatie.
