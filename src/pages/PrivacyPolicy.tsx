import React from "react";
import { Helmet } from "react-helmet-async";

const PrivacyPolicy: React.FC = () => {
  const canonical = typeof window !== 'undefined' ? `${window.location.origin}/privacy` : '/privacy';
  const lastUpdated = "2025-08-09";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": "Privacy Policy | Crowdora",
    "url": canonical,
    "dateModified": lastUpdated,
    "description": "Privacy Policy explaining how Crowdora collects, uses, and protects personal data, and your rights.",
    "publisher": {
      "@type": "Organization",
      "name": "Crowdora"
    }
  };

  return (
    <>
      <Helmet>
        <title>Privacy Policy | Crowdora</title>
        <meta name="description" content="Read Crowdora's Privacy Policy: what we collect, how we use data, and your rights. Updated 2025-08-09." />
        <link rel="canonical" href={canonical} />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <main className="container mx-auto max-w-4xl px-4 py-8">
        <header>
          <h1 className="text-3xl font-bold mb-4">Privacy Policy</h1>
          <p className="text-sm text-muted-foreground">Last updated: {lastUpdated}</p>
        </header>

        <article className="prose prose-neutral dark:prose-invert max-w-none">
          <section aria-labelledby="intro">
            <h2 id="intro">Introduction</h2>
            <p>
              This Privacy Policy explains how Crowdora ("we", "us", "our") collects, uses, discloses, and protects
              information relating to identified or identifiable individuals ("personal data") when you use our web
              application and related services (collectively, the "Services"). By accessing or using the Services, you
              acknowledge this Policy. If you do not agree, please discontinue use.
            </p>
          </section>

          <section aria-labelledby="controller">
            <h2 id="controller">Controller and Contact</h2>
            <p>
              Crowdora acts as the data controller for personal data processed through the Services. For any privacy
              inquiries or to exercise your rights, contact us via the in-app support channel or at:
            </p>
            <p>
              <strong>Privacy Team</strong><br />
              Crowdora<br />
              Contact: privacy@crowdora.app
            </p>
          </section>

          <section aria-labelledby="collection">
            <h2 id="collection">Information We Collect</h2>
            <ul>
              <li>
                Account Data: email, authentication identifiers, and profile details you provide (e.g., display name).
              </li>
              <li>
                Usage Data: log data, device and browser information, approximate location (derived from IP), and
                interaction events within the app (e.g., feature usage, error diagnostics).
              </li>
              <li>
                Content You Provide: chat messages, poll votes, reward redemptions, and other inputs you submit as part
                of engagement features.
              </li>
              <li>
                Third-Party Integrations: if you connect external services (e.g., Twitch), we receive identifiers and
                configuration data required to provide the integration.
              </li>
            </ul>
          </section>

          <section aria-labelledby="sources">
            <h2 id="sources">Sources of Personal Data</h2>
            <p>
              We collect data directly from you, automatically through your use of the Services, and from third-party
              providers when you authorize integrations.
            </p>
          </section>

          <section aria-labelledby="use">
            <h2 id="use">How We Use Personal Data</h2>
            <ul>
              <li>Provide, operate, and maintain the Services and core functionality.</li>
              <li>Authenticate users, secure accounts, and prevent fraud or abuse.</li>
              <li>Measure and improve performance, reliability, and user experience.</li>
              <li>Provide analytics, engagement features, and AI-powered suggestions.</li>
              <li>Comply with legal obligations and enforce our terms.</li>
            </ul>
          </section>

          <section aria-labelledby="legal-bases">
            <h2 id="legal-bases">Legal Bases (EEA/UK)</h2>
            <p>
              Where applicable, we process personal data under the following legal bases: (i) performance of a contract
              (to provide the Services), (ii) legitimate interests (e.g., security, analytics, product improvement),
              (iii) compliance with legal obligations, and (iv) consent where required.
            </p>
          </section>

          <section aria-labelledby="sharing">
            <h2 id="sharing">Sharing and Disclosure</h2>
            <p>
              We share personal data with service providers who process data on our behalf (e.g., hosting, databases,
              analytics, error monitoring). We may disclose data to comply with law, protect rights and safety, or in
              connection with a business transaction (e.g., merger or acquisition). We do not sell personal data.
            </p>
          </section>

          <section aria-labelledby="transfers">
            <h2 id="transfers">International Data Transfers</h2>
            <p>
              We may transfer personal data to jurisdictions that may not provide the same level of data protection as
              your home country. Where required, we implement appropriate safeguards (e.g., standard contractual
              clauses) to protect such transfers.
            </p>
          </section>

          <section aria-labelledby="retention">
            <h2 id="retention">Data Retention</h2>
            <p>
              We retain personal data for as long as necessary to fulfill the purposes described in this Policy, comply
              with legal obligations, resolve disputes, and enforce agreements. Retention periods vary based on data
              type and use.
            </p>
          </section>

          <section aria-labelledby="security">
            <h2 id="security">Security</h2>
            <p>
              We employ technical and organizational measures designed to protect personal data (e.g., access controls,
              encryption in transit, monitoring). No system is 100% secure; you are responsible for keeping your
              credentials confidential and using strong, unique passwords.
            </p>
          </section>

          <section aria-labelledby="rights">
            <h2 id="rights">Your Rights</h2>
            <p>
              Depending on your location, you may have rights to access, correct, delete, restrict, or object to the
              processing of your personal data, and to data portability. Where processing is based on consent, you may
              withdraw consent at any time. To exercise rights, contact us using the details above. You may also lodge a
              complaint with a supervisory authority.
            </p>
          </section>

          <section aria-labelledby="children">
            <h2 id="children">Children's Privacy</h2>
            <p>
              The Services are not directed to children under 13 (or the age required by local law). We do not knowingly
              collect personal data from children. If you believe a child has provided personal data, contact us to
              request deletion.
            </p>
          </section>

          <section aria-labelledby="preferences">
            <h2 id="preferences">Your Choices and Preferences</h2>
            <ul>
              <li>Account settings: manage integrations and preferences in the application.</li>
              <li>Cookies and similar technologies: adjust browser settings to manage cookies; some features may not work.</li>
              <li>Marketing: unsubscribe using provided links or contact us to opt out.</li>
            </ul>
          </section>

          <section aria-labelledby="changes">
            <h2 id="changes">Changes to This Policy</h2>
            <p>
              We may update this Policy periodically. Material changes will be indicated by updating the “Last updated”
              date and, where required, by additional notice. Continued use of the Services after an update constitutes
              acceptance of the revised Policy.
            </p>
          </section>

          <section aria-labelledby="california">
            <h2 id="california">California Privacy Notice</h2>
            <p>
              For California residents, we provide the categories of personal information collected, sources, business
              purposes, and disclosures as described above. We do not sell or “share” personal information as defined by
              the CCPA/CPRA. You may exercise applicable rights using the methods in the “Your Rights” section.
            </p>
          </section>

          <section aria-labelledby="contact">
            <h2 id="contact">Contact Us</h2>
            <p>
              If you have questions about this Policy or our data practices, contact privacy@crowdora.app.
            </p>
          </section>
        </article>
      </main>
    </>
  );
};

export default PrivacyPolicy;
