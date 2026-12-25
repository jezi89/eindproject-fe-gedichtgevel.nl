# Verkoop en betaling

Er zijn twee producten:

- **Muurvoorstel**: een klant zet een gedicht op een foto van zijn muur, meet één
  afstand na en bestelt een pdf voor de buren, de eigenaar, de gemeente en de
  schilder.
- **Poster** (40 x 60 cm): een gedicht op een muur, in verf of in 3D-letters.
  Na betaling gaat het printbestand vanzelf naar drukker Prodigi.

## Zelf proberen, zonder sleutels

```bash
npm install
npm run proefwinkel
```

Dit start de site met een nagemaakte Supabase, Mollie en drukker op je eigen
computer. Je kunt alles doorlopen, ook een mislukte betaling en een herroeping.
Na het afsluiten is alles weg. `npm test` draait dezelfde route automatisch.

## Aansluiten op je testomgeving

1. Voer `schema.sql` één keer uit in de SQL Editor van Supabase. Het maakt twee
   tabellen en een besloten bucket aan en verandert niets aan wat er al staat.
2. Maak een account bij Mollie en kopieer de **test**sleutel (`test_...`).
3. Alleen voor posters: maak een account bij Prodigi en kopieer de **sandbox**sleutel
   (`sandbox_...`). Daarmee wordt er niets gedrukt en niets afgerekend. Zonder
   deze sleutel staan alleen de posters uit.
4. Zet in Vercel, alleen voor *Preview*:

   | Naam | Waarde |
   | --- | --- |
   | `SUPABASE_SECRET_KEY` | geheime sleutel uit Supabase (`sb_secret_...`) |
   | `MOLLIE_API_KEY` | testsleutel van Mollie |
   | `PRODIGI_API_KEY` | sandboxsleutel van Prodigi, voor posters |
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
| `server/prodigi.js` | Poster doorgeven aan de drukker en de stand opvragen |
| `src/services/canvas/reliefRenderer.js` | 3D-letters op een foto, met Pixi 3D (open bèta) |
| `src/services/poster/printFile.js` | Het printbestand van 3200 x 4800 pixels, op het toestel van de klant |
| `api/*.js` | De adressen die de browser, Mollie en Vercel aanroepen |
| `tools/proefwinkel.js` | De nagemaakte Supabase, Mollie en Prodigi |

- Klanten hebben geen account nodig. De lange code in `/bestelling/...` is hun sleutel.
- De webhook van Mollie vertrouwen we niet: hij geeft een id door en de server
  vraagt de status zelf op. De bestelpagina doet dat ook, want een preview zit
  achter de Vercel-login en daar kan Mollie niet bij.
- Lukt doorgeven aan de drukker niet, dan blijft de poster betaald staan. De
  bestelpagina en de dagelijkse opruimtaak proberen het opnieuw. Het id
  van de bestelling gaat mee als `Idempotency-Key`, dus er komt nooit een tweede
  poster.
- Downloaden en herroepen sluiten elkaar uit, ook als ze tegelijk gebeuren.
- Lukt terugbetalen niet, dan staat er `TERUGBETALEN MET DE HAND` in het logboek.

## Voor je live gaat

De code weigert een echte sleutel van Mollie en van Prodigi (`server/config.js`). Haal dat pas weg
als dit is geregeld:

- [ ] Iemand heeft gezegd dat hij hiervoor zou betalen, en wat
- [ ] Vercel Pro of andere hosting: Hobby is alleen voor niet-commercieel gebruik
- [ ] Naam, adres, KvK-nummer en btw-nummer op de site en in de bevestigingsmail
- [ ] Uitgezocht of je btw rekent of onder de kleineondernemersregeling valt
- [ ] Bevestigingsmail aangezet: een klant hoort zijn bestelling schriftelijk te krijgen
- [ ] Voorwaarden en privacytekst nagekeken door iemand met kennis van zaken
- [ ] Afgesproken hoe lang je betaalde bestellingen en foto's bewaart
- [ ] Getest op een echte iPhone en Android, met een muur die je zelf hebt nagemeten

Alleen voor posters:

- [ ] Prijs van druk en verzending opgevraagd bij Prodigi. De € 59 is een aanname
- [ ] Een echte proefdruk besteld en bekeken: kleur, scherpte, verpakking
- [ ] Levertijd op de site gezet
- [ ] Verwerkersovereenkomst met Prodigi, want zij krijgen naam en adres
- [ ] Afgesproken wie kijkt als een poster in het logboek blijft hangen
- [ ] Postermaker getest op een oudere iPhone: het printbestand vraagt veel geheugen
