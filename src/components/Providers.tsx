"use client";

import { SessionProvider } from "next-auth/react";
import ThemeProvider from "./ThemeProvider";
import ToastProvider from "./ToastProvider";
import PreferencesProvider from "./PreferencesProvider";
import { UserProfileProvider } from "./UserProfileProvider";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <UserProfileProvider>
        <ThemeProvider>
          <PreferencesProvider>
            <ToastProvider>{children}</ToastProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </UserProfileProvider>
    </SessionProvider>
  );
}
