"use client";

import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import MobileNav from "./MobileNav";
import MobileFab from "./MobileFab";

const AUTH_ROUTES = ["/login", "/register"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { status } = useSession();
  const isAuthRoute = AUTH_ROUTES.includes(pathname);

  if (isAuthRoute || status !== "authenticated") {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <div className="flex-1 min-w-0 flex flex-col">
        <Header />
        <main className="flex-1 min-w-0 pb-20 md:pb-0">
          <div key={pathname} className="page-fade">
            {children}
          </div>
        </main>
      </div>
      <MobileNav />
      <MobileFab />
    </div>
  );
}
