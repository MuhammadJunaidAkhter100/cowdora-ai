import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, MessageSquare, Gift, Trophy, Bot, Settings, ScrollText } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";

const items = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Polls", url: "/polls", icon: MessageSquare },
  { title: "Rewards", url: "/rewards", icon: Gift },
  { title: "Redemptions", url: "/redemptions", icon: ScrollText },
  { title: "Leaderboard", url: "/leaderboard", icon: Trophy },
  { title: "AI", url: "/ai", icon: Bot },
  
  { title: "Settings", url: "/settings", icon: Settings },
];

export default function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();
  const currentPath = location.pathname;
  const isActivePath = (path: string) => currentPath === path;
  const base = "flex items-center gap-2 rounded-md px-2 py-2 transition-colors";
  const getNavCls = ({ isActive }: { isActive: boolean }) =>
    isActive
      ? `${base} bg-primary/10 text-primary border border-sidebar-border`
      : `${base} text-sidebar-foreground/80 hover:bg-primary/5 hover:text-primary`;

  return (
    <Sidebar collapsible="icon" role="navigation" aria-label="Main navigation">
      <SidebarContent>
        <div className="px-3 py-3 flex items-center gap-2 text-sidebar-foreground">
          <div className="h-6 w-6 grid place-items-center rounded-md bg-primary text-primary-foreground border border-sidebar-border" aria-hidden="true">CR</div>
          {!collapsed && <span className="font-semibold tracking-tight">Crowdora</span>}
        </div>
        <SidebarSeparator />
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs uppercase text-sidebar-foreground/60">Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu role="list">
              {items.map((item) => (
                <SidebarMenuItem key={item.title} role="listitem">
                  <SidebarMenuButton asChild>
                    <NavLink 
                      to={item.url} 
                      end 
                      className={getNavCls}
                      aria-current={isActivePath(item.url) ? "page" : undefined}
                    >
                      <item.icon className="mr-2 h-4 w-4" aria-hidden="true" />
                      {!collapsed && <span>{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
