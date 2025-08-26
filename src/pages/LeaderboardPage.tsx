import React from "react";
import { Helmet } from "react-helmet-async";
import Leaderboard from "@/components/gamification/Leaderboard";
import { useSearchParams } from "react-router-dom";

const LeaderboardPage: React.FC = () => {
  const [params] = useSearchParams();
  const sid = params.get('sid') || undefined;
  return (
    <>
      <Helmet>
        <title>Leaderboard | Crowdora</title>
        <meta name="description" content="View top viewers and engagement leaderboard for your channel." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/leaderboard` : '/leaderboard'} />
      </Helmet>
      <section aria-labelledby="leaderboard-heading">
        <h1 id="leaderboard-heading" className="text-2xl font-semibold mb-4">Leaderboard</h1>
        <Leaderboard streamerId={sid} />
      </section>
    </>
  );
};

export default LeaderboardPage;
