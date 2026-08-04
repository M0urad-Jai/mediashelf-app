"use client";

import { useState } from "react";
import { User, ShieldCheck, Palette, Bell, Database, Accessibility as AccessibilityIcon, HelpCircle, Code2 } from "lucide-react";
import ProfileTab from "@/components/settings/ProfileTab";
import SecurityTab from "@/components/settings/SecurityTab";
import AppearanceTab from "@/components/settings/AppearanceTab";
import NotificationsTab from "@/components/settings/NotificationsTab";
import DataPrivacyTab from "@/components/settings/DataPrivacyTab";
import AccessibilityTab from "@/components/settings/AccessibilityTab";
import HelpTab from "@/components/settings/HelpTab";
import ApiTab from "@/components/settings/ApiTab";

type SettingsTab = "profile" | "security" | "appearance" | "notifications" | "data" | "accessibility" | "help" | "api";

const TABS: { id: SettingsTab; label: string; icon: typeof User }[] = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Account & Security", icon: ShieldCheck },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "data", label: "Data & Privacy", icon: Database },
  { id: "api", label: "API", icon: Code2 },
  { id: "accessibility", label: "Accessibility", icon: AccessibilityIcon },
  { id: "help", label: "Help & Support", icon: HelpCircle },
];

export default function SettingsPage() {
  const [tab, setTab] = useState<SettingsTab>("profile");

  return (
    <div className="px-6 md:px-8 py-8 max-w-4xl mx-auto page-fade">
      <header className="mb-6">
        <h1 className="font-display text-3xl font-semibold">Settings</h1>
      </header>

      <div className="flex flex-col sm:flex-row gap-6">
        <nav className="flex sm:flex-col gap-1 sm:w-52 shrink-0 overflow-x-auto">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`nav-item flex items-center gap-2.5 text-left px-3 py-2 rounded-lg text-sm whitespace-nowrap transition-colors duration-200 ${
                  tab === t.id ? "bg-accent-soft text-accent-bright font-medium" : "text-ink-soft hover:bg-base-raised"
                }`}
              >
                <Icon size={16} />
                {t.label}
              </button>
            );
          })}
        </nav>

        <div className="flex-1 min-w-0">
          {tab === "profile" && <ProfileTab />}
          {tab === "security" && <SecurityTab />}
          {tab === "appearance" && <AppearanceTab />}
          {tab === "notifications" && <NotificationsTab />}
          {tab === "data" && <DataPrivacyTab />}
          {tab === "api" && <ApiTab />}
          {tab === "accessibility" && <AccessibilityTab onGoToAppearance={() => setTab("appearance")} />}
          {tab === "help" && <HelpTab />}
        </div>
      </div>
    </div>
  );
}
