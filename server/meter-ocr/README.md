# Tellerstand aflezen met Claude (serverfunctie)

Kleine Cloudflare Worker die een foto van de urenteller naar Claude stuurt en het getal teruggeeft.
De API-sleutel staat alleen hier als geheim, nooit in de app. De foto wordt niet opgeslagen.

Afleesregels (in de prompt):

- Mechanische rolteller: de rode laatste rol (tienden) wordt weggelaten, dus `02891|2` wordt **2891**.
- Lcd-display: een zichtbare decimale punt blijft staan, dus `111.4` wordt **111,4**.
- Voorloopnullen gaan weg. Niet zeker? Dan geeft de functie `null` terug en vult de patiënt zelf in.

De app vraagt de patiënt altijd om het voorstel te bevestigen. Is de functie niet ingesteld of niet
bereikbaar, dan valt de app terug op OCR in de browser.

## Eenmalig instellen (± 10 minuten)

1. Maak een gratis account op [dash.cloudflare.com](https://dash.cloudflare.com).
2. Maak een API-sleutel op [platform.claude.com](https://platform.claude.com) (Settings > API keys).
3. In deze map:

   ```bash
   npm install
   npx wrangler login
   npx wrangler secret put ANTHROPIC_API_KEY   # plak de sleutel
   npx wrangler deploy                          # geeft een adres als https://westfalen-meter-ocr.<naam>.workers.dev
   ```

4. Zet dat adres in GitHub: repo > Settings > Secrets and variables > Actions > tabblad **Variables** >
   **New repository variable**, naam `METER_OCR_URL`. Bij de volgende deploy gebruikt de demo de functie.
5. Controleer met de testfoto's (2 API-aanroepen):

   ```bash
   METER_OCR_URL=https://westfalen-meter-ocr.<naam>.workers.dev npm run eval
   ```

## Kosten en model

Standaard `claude-opus-5-5` met `effort: low`: ongeveer $0,01 per foto. Een ander model kan via de
variabele `CLAUDE_MODEL` in `wrangler.toml` (bijv. `claude-haiku-5-5`, ongeveer 40x goedkoper; test
dan eerst met `npm run eval`).

Alleen de origins in `ALLOWED_ORIGINS` mogen de functie aanroepen. Voor productie: voeg rate limiting
toe (Cloudflare WAF-regel) en een spend limit in de Claude Console.

## Tests

`npm test` controleert de functie zonder echte API-aanroep.
