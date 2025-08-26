import React from "react";
import { Helmet } from "react-helmet-async";
import { AIEngagementSuggestions } from "@/components/dashboard/AIEngagementSuggestions";

const AIPage: React.FC = () => {
  return (
    <>
      <Helmet>
        <title>AI Suggestions | Crowdora</title>
        <meta name="description" content="AI-powered engagement suggestions to boost your stream with Crowdora." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/ai` : '/ai'} />
      </Helmet>
      <section>
        <h1 className="text-2xl font-semibold mb-4">AI Suggestions</h1>
        <AIEngagementSuggestions />
      </section>
    </>
  );
};

export default AIPage;
