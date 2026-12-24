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
            besteld muurvoorstel gelden de voorwaarden hieronder.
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

      <section className="terms-section">
        <h2>Privacy</h2>
        <p>
          Wij respecteren je privacy en verkopen je gegevens niet. De site
          draait op de servers van Vercel en Supabase. Bestel je iets, dan
          verwerkt Mollie de betaling.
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
