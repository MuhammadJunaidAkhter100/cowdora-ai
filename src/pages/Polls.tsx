import React from "react";
import { Helmet } from "react-helmet-async";
import PollManager from "@/components/polls/PollManager";

const PollsPage: React.FC = () => {
  return (
    <>
      <Helmet>
        <title>Polls | Crowdora</title>
        <meta name="description" content="Manage live polls for your Twitch stream with Crowdora." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/polls` : '/polls'} />
      </Helmet>
      <section>
        <h1 className="text-2xl font-semibold mb-4">Polls</h1>
        <PollManager />
      </section>
    </>
  );
};

export default PollsPage;
