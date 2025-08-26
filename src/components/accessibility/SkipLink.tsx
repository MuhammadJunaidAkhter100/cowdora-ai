import React from "react";

const SkipLink: React.FC = () => (
  <a
    href="#main-content"
    className="sr-only focus:not-sr-only fixed top-2 left-2 z-50 px-3 py-2 rounded-md bg-primary text-primary-foreground shadow focus:outline-none focus:ring-2 focus:ring-ring"
  >
    Skip to main content
  </a>
);

export default SkipLink;
