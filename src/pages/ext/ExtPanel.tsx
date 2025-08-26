import React from "react";
import { Helmet } from "react-helmet-async";
import { ViewerPanel } from "@/components/viewer/ViewerPanel";
import SkipLink from "@/components/accessibility/SkipLink";

const ExtPanel: React.FC = () => {
  return (
    <>
      <Helmet>
        <title>Twitch Extension Panel | Crowdora</title>
        <meta name="description" content="Interactive Crowdora panel for Twitch viewers." />
        <meta name="robots" content="noindex, nofollow" />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/ext/panel` : '/ext/panel'} />
      </Helmet>
      <SkipLink />
      <main id="main-content" role="main" aria-label="Twitch Extension Panel" className="min-h-screen bg-background">
        <section aria-label="Twitch Extension Panel" className="mx-auto max-w-md">
          <h1 className="sr-only">Twitch Extension Panel</h1>
          <ViewerPanel />
        </section>
      </main>
    </>
  );
};

export default ExtPanel;
