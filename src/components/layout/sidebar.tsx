"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  BarChart3,
  Settings,
  ChevronLeft,
  Menu,
  GraduationCap,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Separator as BaseSeparator } from "@/components/ui/separator";

const navItems = [
  { label: "Dashboard", href: "/", icon: LayoutDashboard },
  { label: "Chapters", href: "/chapters", icon: BookOpen },
  { label: "Quiz", href: "/quiz", icon: FileText },
  { label: "Analytics", href: "/analytics", icon: BarChart3 },
];

function SidebarContent({ collapsed }: { collapsed: boolean }) {
  const pathname = usePathname();

  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-100">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 px-4">
        <GraduationCap className="h-6 w-6 text-blue-400" />
        {!collapsed && (
          <span className="text-lg font-bold">AZ-104 Study</span>
        )}
      </div>

      <BaseSeparator className="my-2 bg-slate-700" />

      {/* Nav items */}
      <nav className="flex-1 space-y-1 px-2 py-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-slate-300 hover:bg-slate-800 hover:text-white",
                collapsed && "justify-center px-2",
              )}
            >
              <item.icon className="h-5 w-5" />
              {!collapsed && <span>{item.label}</span>}
              {isActive && !collapsed && (
                <Badge variant="secondary" className="ml-auto h-1.5 w-1.5 rounded-full bg-blue-300 p-0" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="mt-auto border-t border-slate-700 p-3">
        <Link
          href="/settings"
          className={cn(
            "flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-white",
            collapsed && "justify-center px-2",
          )}
        >
          <Settings className="h-5 w-5" />
          {!collapsed && <span>Settings</span>}
        </Link>
      </div>
    </div>
  );
}

interface SidebarProps {
  defaultCollapsed?: boolean;
}

export function Sidebar({ defaultCollapsed = false }: SidebarProps) {
  const [collapsed, setCollapsed] = React.useState(defaultCollapsed);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggle = () => setCollapsed((c) => !c);

  // Mobile: Sheet
  const mobileContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 px-4">
        <GraduationCap className="h-6 w-6 text-blue-400" />
        <span className="text-lg font-bold">AZ-104 Study</span>
      </div>
      <BaseSeparator className="my-2 bg-slate-700" />
      <nav className="flex-1 space-y-1 p-2">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <item.icon className="h-5 w-5" />
            <span>{item.label}</span>
          </Link>
        ))}
      </nav>
      {/* Mobile settings link */}
      <div className="border-t border-slate-700 p-3">
        <Link
          href="/settings"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
        >
          <Settings className="h-5 w-5" />
          <span>Settings</span>
        </Link>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile drawer */}
      <div className="flex items-center gap-2 border-b bg-background px-4 py-3 md:hidden">
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">
            <SheetTitle className="sr-only">Navigation Menu</SheetTitle>
            {mobileContent}
          </SheetContent>
        </Sheet>
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <GraduationCap className="h-5 w-5 text-blue-600" />
          <span>AZ-104 Study</span>
        </Link>
      </div>

      {/* Desktop sidebar — hidden on mobile */}
      <div className="hidden md:block md:w-56 lg:w-64 md:flex-shrink-0">
        <div className={cn("flex h-screen flex-col sticky top-0", collapsed ? "w-16" : "w-56 lg:w-64")}>
          <SidebarContent collapsed={collapsed} />
          <Button
            variant="ghost"
            size="icon"
            onClick={toggle}
            className="mx-2 mb-2 rounded-md text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <ChevronLeft
              className={cn("h-5 w-5 transition-transform", collapsed && "rotate-180")}
            />
          </Button>
        </div>
      </div>
    </>
  );
}
