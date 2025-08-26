import React from "react";
import { Outlet } from "react-router-dom";
import AppSidebar from "@/components/app-sidebar";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import SkipLink from "@/components/accessibility/SkipLink";
import { Helmet } from "react-helmet-async";

const AppLayout: React.FC = () => {
  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <SidebarProvider>
        <div className="min-h-screen flex w-full">
          <AppSidebar />
          <SidebarInset id="main-content" role="main" aria-label="Main content">
            <header className="sticky top-0 z-40 h-12 flex items-center border-b px-2 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
              <SkipLink />
              <SidebarTrigger 
                className="ml-1" 
                aria-label="Toggle navigation sidebar"
              />
            </header>
            <div className="p-4">
              <Outlet />
            </div>
          </SidebarInset>
        </div>
      </SidebarProvider>
    </>
  );
};

export default AppLayout;
