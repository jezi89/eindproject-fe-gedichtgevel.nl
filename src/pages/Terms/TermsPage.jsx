import { useEffect } from 'react';

/**
 * TermsPage Component
 *
 * The Terms and Conditions page for the gedichtgevel.nl application.
 * Displays the terms of use and privacy policy.
 *
 * @module pages/Terms/TermsPage
 */

/**
 * TermsPage component
 *
/**
 * TermsPage Component
 *
 * The Terms and Conditions page for the gedichtgevel.nl application.
 * Displays the terms of use and privacy policy.
 *
 * @module pages/Terms/TermsPage
 */

/**
 * TermsPage component
 *
 * @component
 * @returns {JSX.Element} Terms page component
 */
export function TermsPage() {
  // De pagina laadt pas na de link; spring daarom zelf naar het juiste kopje
  useEffect(() => {
    if (window.location.hash) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
    }
  }, []);

  return (
    <div className="page-terms">
      <h1 className="page-title">Algemene Voorwaarden</h1>
      <p className="page-subtitle">Gebruiksvoorwaarden en privacybeleid</p>

      <section className="terms-section">
        <h2>Gebruiksvoorwaarden</h2>
        <p>
          Door GedichtGevel.nl te gebruiken, ga je akkoord met de volgende
          voorwaarden:
        </p>
        <ul>
          <li>
            De gedichten op deze site zijn alleen voor persoonlijk gebruik
          </li>
          <li>Respecteer de auteursrechten van dichters</li>
          <li>
            Commercieel gebruik is niet toegestaan zonder toestemming. Voor een
            besteld muurvoorstel of een poster gelden de voorwaarden hieronder.
          </li>
        </ul>
      </section>

      <section className="terms-section" id="muurvoorstel">
        <h2>Muurvoorstel kopen</h2>
        <p>
          <strong>Concept.</strong> Bestellen staat nog in de testfase. Er wordt
          geen echt geld afgeschreven.
        </p>
        <ul>
          <li>
            Je koopt een pdf voor één muur en één gedicht. Je mag het voorstel
            zo vaak printen en delen als je wilt. De prijs is inclusief btw.
          </li>
          <li>
            Na betaling download je het voorstel meteen op je bestelpagina.
          </li>
          <li>
            Je hebt veertien dagen bedenktijd. Herroepen kan met de knop op je
            bestelpagina. De bedenktijd vervalt zodra je het voorstel
            downloadt; daar vragen we bij het bestellen je akkoord voor.
          </li>
          <li>
            De maten zijn berekend vanaf jouw foto en jouw meting. Ze zijn
            bedoeld om over te beslissen, niet om zonder inmeten op te
            schilderen.
          </li>
          <li>
            Jij zorgt dat je het gedicht en de foto mag gebruiken. Het voorstel
            is geen vergunning of toezegging van een gemeente of eigenaar.
          </li>
          <li>
            Klopt er iets niet aan het voorstel? Laat het weten via de
            contactpagina, dan maken we het in orde.
          </li>
        </ul>
      </section>

      <section className="terms-section" id="poster">
        <h2>Poster kopen</h2>
        <p>
          <strong>Concept.</strong> Bestellen staat nog in de testfase. Er wordt
          geen echt geld afgeschreven en niets gedrukt.
        </p>
        <ul>
          <li>
            Je koopt een poster van 40 bij 60 cm op mat papier, zonder lijst. De
            prijs is inclusief btw en verzending in Nederland en België.
          </li>
          <li>
            Je poster wordt speciaal voor jou gemaakt, van jouw foto en jouw
            gedicht. Daarom heb je geen bedenktijd en kun je de bestelling niet
            herroepen.
          </li>
          <li>
            Komt je poster beschadigd aan of klopt de druk niet? Laat het weten
            via de contactpagina. Je krijgt dan een nieuwe poster of je geld
            terug.
          </li>
          <li>
            Kleuren op papier zijn iets minder fel dan op een scherm.
          </li>
          <li>
            Jij zorgt dat je het gedicht en de foto mag gebruiken.
          </li>
        </ul>
      </section>

      <section className="terms-section">
        <h2>Privacy</h2>
        <p>
          Wij respecteren je privacy en verkopen je gegevens niet. De site
          draait op de servers van Vercel en Supabase. Bestel je iets, dan
          verwerkt Mollie de betaling.
        </p>
        <p>
          Bestel je een poster, dan krijgt drukkerij Prodigi het printbestand, je
          naam, je adres en je e-mailadres. Prodigi werkt vanuit het Verenigd
          Koninkrijk. Wij bewaren dezelfde gegevens bij je bestelling.
        </p>
        <p>
          Bij een muurvoorstel bewaren we je e-mailadres, je naam, het adres van
          de muur en het beeld van de muur. Een bestelling die je niet betaalt,
          wissen we na een week. Een betaalde bestelling bewaren we, zodat je
          het voorstel opnieuw kunt downloaden. Wil je dat we je foto en
          gegevens wissen, of heb je een andere vraag? Neem dan contact op via
          de contactpagina.
        </p>
      </section>
    </div>
  );
}
