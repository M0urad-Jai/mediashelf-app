"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import MobileNav from "./MobileNav";
import MobileFab from "./MobileFab";
import EmailVerificationBanner from "./EmailVerificationBanner";
import NotificationPoller from "./NotificationPoller";

const BARE_LAYOUT_ROUTES = ["/login", "/register", "/verify-email", "/onboarding"];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, data: session } = useSession();
  const isBareLayoutRoute = BARE_LAYOUT_ROUTES.includes(pathname);
  const scrollRef = useRef<HTMLDivElement>(null);

  // This inner div is the real scrolling element now (not window/document),
  // so Next's default scroll-to-top-on-navigate — which only ever resets
  // window/document scroll — has nothing to act on here. Do it ourselves.
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [pathname]);

  // First-run wizard — send a freshly-registered user there once, before
  // anything else. Settings has a "Redo setup" link back to it later.
  useEffect(() => {
    if (status === "authenticated" && session?.user?.hasCompletedOnboarding === false && pathname !== "/onboarding") {
      router.replace("/onboarding");
    }
  }, [status, session, pathname, router]);

  if (isBareLayoutRoute || status !== "authenticated") {
    return <main className="min-h-screen">{children}</main>;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div 
        ref={scrollRef} 
        className="flex-1 min-w-0 flex flex-col h-screen overflow-y-auto"
        data-scroll-container // This is what the header looks for
      >
        <Header />
        <EmailVerificationBanner />
        <main className="flex-1 min-w-0 pb-20 md:pb-0">
          <div key={pathname} className="page-fade">
            {children}
          </div>
        </main>
      </div>
      <MobileNav />
      <MobileFab />
      <NotificationPoller />
    </div>
  );
}
