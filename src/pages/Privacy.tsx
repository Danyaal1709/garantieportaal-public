import { SiteHeader, SiteFooter } from "@/components/SiteHeader";
import { useSettings, getText } from "@/hooks/use-settings";

const Privacy = () => {
  const { settings } = useSettings();
  const company = getText(settings, "company_name", "Voorbeeld Autobedrijf");
  const contactEmail = getText(settings, "contact_email", "claims@example.com");
  const address = getText(settings, "company_address", "");

  return (
    <>
      <SiteHeader />
      <main className="container mx-auto max-w-3xl px-4 py-12">
        <h1 className="mb-2 font-display text-3xl font-bold">Privacyverklaring</h1>
        <p className="mb-8 text-sm text-muted-foreground">
          Laatst bijgewerkt: {new Date().toLocaleDateString("nl-NL")}
        </p>

        <div className="prose prose-slate max-w-none space-y-6 text-sm leading-relaxed">
          <section>
            <h2 className="font-display text-xl font-semibold">1. Verwerkingsverantwoordelijke</h2>
            <p>
              {company}{address ? `, ${address}` : ""}, is verantwoordelijk voor de verwerking van uw persoonsgegevens
              zoals beschreven in deze privacyverklaring.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">2. Welke gegevens verwerken wij?</h2>
            <ul className="list-disc pl-6">
              <li>Naam, e-mailadres, telefoonnummer</li>
              <li>Voertuiggegevens (merk, model, kenteken)</li>
              <li>Factuurnummer en gerelateerde aankoopdocumentatie</li>
              <li>Inhoud van uw claim en bijlagen (foto's, video's, PDF's)</li>
              <li>Communicatie via chat of e-mail</li>
              <li>Technische gegevens: IP-adres (alleen voor misbruikpreventie)</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">3. Doelen van verwerking</h2>
            <ul className="list-disc pl-6">
              <li>Behandeling van uw claim of garantieverzoek</li>
              <li>Communicatie en statusupdates per e-mail of chat</li>
              <li>Inplannen van afspraken (chat en aftersales)</li>
              <li>Wettelijke verplichtingen (boekhouding, garantierecht)</li>
              <li>Beveiliging en fraudepreventie</li>
            </ul>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">4. Grondslag</h2>
            <p>
              Wij verwerken uw gegevens op basis van uitvoering van de overeenkomst, wettelijke verplichtingen
              en ons gerechtvaardigd belang om claims efficiënt en eerlijk af te handelen.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">5. Bewaartermijn</h2>
            <p>
              Claimdossiers bewaren wij maximaal 7 jaar na afhandeling, in lijn met fiscale en
              juridische verplichtingen. Daarna worden gegevens geanonimiseerd of verwijderd.
              Logbestanden van inlogpogingen worden na 7 dagen automatisch verwijderd.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">6. Cookies</h2>
            <p>
              Wij gebruiken uitsluitend functionele cookies/local storage voor de werking van het
              statusportaal en de medewerker-login. Wij plaatsen geen tracking- of advertentiecookies.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">7. Derden</h2>
            <p>
              Wij delen uw gegevens alleen met verwerkers die nodig zijn voor de dienstverlening
              (hosting, e-mail, Google Calendar voor afspraken). Deze partijen zijn contractueel
              gebonden aan vertrouwelijkheid en AVG-conforme verwerking.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">8. Uw rechten</h2>
            <p>
              U heeft recht op inzage, rectificatie, verwijdering, beperking en bezwaar. Stuur een
              verzoek aan{" "}
              <a className="text-primary underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>.
              U heeft ook het recht een klacht in te dienen bij de Autoriteit Persoonsgegevens.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">9. Beveiliging</h2>
            <p>
              Toegang tot uw dossier is beveiligd met factuurnummer én kenteken. Medewerker-accounts
              gebruiken sterke wachtwoorden en gecontroleerde toegang. Bijlagen worden versleuteld
              opgeslagen.
            </p>
          </section>

          <section>
            <h2 className="font-display text-xl font-semibold">10. Contact</h2>
            <p>
              Vragen? Mail{" "}
              <a className="text-primary underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
};

export default Privacy;
