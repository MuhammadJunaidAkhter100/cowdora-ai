import React from 'react';
import { Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

const Index = () => {
  return (
    <>
      <Helmet>
        <title>Crowdora | Dashboard</title>
        <meta name="description" content="Access your Crowdora dashboard." />
        <link rel="canonical" href={typeof window !== 'undefined' ? `${window.location.origin}/` : '/'} />
      </Helmet>
      <Navigate to="/dashboard" replace />
    </>
  );
};

export default Index;
