# Muurvoorstel: verkoop en betaling

Een klant zet een gedicht op een foto van zijn muur, meet één afstand na en
bestelt een pdf voor de buren, de eigenaar, de gemeente en de schilder.

## Zelf proberen, zonder sleutels

```bash
npm install
npm run proefwinkel
```

Dit start de site met een nagemaakte Supabase en Mollie op je eigen computer.
Je kunt alles doorlopen, ook een mislukte betaling en een herroeping. Na het
afsluiten is alles weg. `npm test` draait dezelfde route automatisch.

## Aansluiten op je testomgeving

1. Voer `schema.sql` één keer uit in de SQL Editor van Supabase. Het maakt twee
   tabellen en een besloten bucket aan en verandert niets aan wat er al staat.
2. Maak een account bij Mollie en kopieer de **test**sleutel (`test_...`).
3. Zet in Vercel, alleen voor *Preview*:

   | Naam | Waarde |
   | --- | --- |
   | `SUPABASE_SECRET_KEY` | geheime sleutel uit Supabase (`sb_secret_...`) |
   | `MOLLIE_API_KEY` | testsleutel van Mollie |
   | `CRON_SECRET` | een lang, willekeurig wachtwoord |
   | `RESEND_API_KEY`, `MAIL_FROM` | mag later; zonder deze twee gaat er geen mail uit |

Geef deze namen nooit `VITE_` ervoor: dan komen ze in de browser terecht.

## Hoe het werkt

| Bestand | Taak |
| --- | --- |
| `shared/proposal/products.js` | Prijs. De server rekent hiermee, niet met wat de browser stuurt |
| `shared/proposal/buildPdf.js` | Het pdf, voor het gratis voorbeeld en voor de bestelling |
| `src/utils/canvas/wallMeasure.js` | Van foto naar centimeters |
| `server/orders.js` | Bestellen, betalen, leveren, herroepen, opruimen |
| `api/*.js` | De adressen die de browser, Mollie en Vercel aanroepen |
| `tools/proefwinkel.js` | De nagemaakte Supabase en Mollie |

- Klanten hebben geen account nodig. De lange code in `/bestelling/...` is hun sleutel.
- De webhook van Mollie vertrouwen we niet: hij geeft een id door en de server
  vraagt de status zelf op. De bestelpagina doet dat ook, want een preview zit
  achter de Vercel-login en daar kan Mollie niet bij.
- Downloaden en herroepen sluiten elkaar uit, ook als ze tegelijk gebeuren.
- Lukt terugbetalen niet, dan staat er `TERUGBETALEN MET DE HAND` in het logboek.

## Voor je live gaat

De code weigert een echte Mollie-sleutel (`server/config.js`). Haal dat pas weg
als dit is geregeld:

- [ ] Iemand heeft gezegd dat hij hiervoor zou betalen, en wat
- [ ] Vercel Pro of andere hosting: Hobby is alleen voor niet-commercieel gebruik
- [ ] Naam, adres, KvK-nummer en btw-nummer op de site en in de bevestigingsmail
- [ ] Uitgezocht of je btw rekent of onder de kleineondernemersregeling valt
- [ ] Bevestigingsmail aangezet: een klant hoort zijn bestelling schriftelijk te krijgen
- [ ] Voorwaarden en privacytekst nagekeken door iemand met kennis van zaken
- [ ] Afgesproken hoe lang je betaalde bestellingen en foto's bewaart
- [ ] Getest op een echte iPhone en Android, met een muur die je zelf hebt nagemeten
