"use client";

import { useEffect, useRef, useState } from "react";
import { User as UserIcon, Upload, Trash2 } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { fileToAvatarDataUrl } from "@/lib/resizeImage";
import { Field, SectionCard } from "./shared";

const MAX_SOURCE_FILE_SIZE = 8 * 1024 * 1024; // 8MB — the original photo, before we resize it down

export default function ProfileTab() {
  const toast = useToast();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        setName(d.user?.name || "");
        setEmail(d.user?.email || "");
        setAvatarUrl(d.user?.avatarUrl || null);
        setMemberSince(d.user?.createdAt || null);
      })
      .finally(() => setLoading(false));
  }, []);

  function notifyAvatarChanged(next: string | null) {
    window.dispatchEvent(new CustomEvent("mediashelf:avatar-updated", { detail: next }));
  }

  async function save() {
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    setSaving(false);
    toast.push(res.ok ? "Profile saved" : "Couldn't save", res.ok ? "success" : "error");
  }

  async function handleAvatarFile(file: File) {
    if (!file.type.startsWith("image/")) {
      toast.push("Please choose an image file", "error");
      return;
    }
    if (file.size > MAX_SOURCE_FILE_SIZE) {
      toast.push("That image is too large — try one under 8MB", "error");
      return;
    }

    setUploadingAvatar(true);
    try {
      const dataUrl = await fileToAvatarDataUrl(file);
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: dataUrl }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't upload photo");
      setAvatarUrl(data.user.avatarUrl);
      notifyAvatarChanged(data.user.avatarUrl);
      toast.push("Profile photo updated", "success");
    } catch (err) {
      toast.push(err instanceof Error ? err.message : "Couldn't upload photo", "error");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function removeAvatar() {
    setUploadingAvatar(true);
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ avatarUrl: null }),
    });
    setUploadingAvatar(false);
    if (!res.ok) {
      toast.push("Couldn't remove photo", "error");
      return;
    }
    setAvatarUrl(null);
    notifyAvatarChanged(null);
    toast.push("Profile photo removed", "success");
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Profile photo">
        {loading ? (
          <div className="skeleton w-20 h-20 rounded-full" />
        ) : (
          <div className="flex items-center gap-4">
            <div className="relative group w-20 h-20">
              {/* Gradient border container */}
              <div className="w-20 h-20 rounded-full p-[2px] bg-gradient-to-r from-accent to-accent-secondary">
                <div className="w-full h-full rounded-full bg-accent-gradient flex items-center justify-center overflow-hidden">
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon size={28} className="text-white" />
                  )}
                </div>
              </div>
              
              {/* Upload overlay button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingAvatar}
                className="absolute inset-0 w-full h-full rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center"
              >
                <Upload size={20} className="text-white" />
              </button>
              
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAvatarFile(file);
                  e.target.value = "";
                }}
              />
            </div>
            
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-ink">
                {avatarUrl ? "Change photo" : "Add photo"}
              </span>
              {avatarUrl && (
                <button
                  onClick={removeAvatar}
                  disabled={uploadingAvatar}
                  className="text-xs text-ink-faint hover:text-danger transition-colors duration-200 text-left"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Profile">
        {loading ? (
          <div className="skeleton h-24 max-w-sm" />
        ) : (
          <div className="flex flex-col gap-4 max-w-sm">
            <Field label="Display name">
              <div className="flex gap-2">
                <input className="input flex-1" value={name} onChange={(e) => setName(e.target.value)} />
                <button onClick={save} disabled={saving} className="btn-primary shrink-0">
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </Field>

            <Field label="Email" hint="Email changes aren't supported yet — that would need a verification flow.">
              <div className="input bg-base-raised text-ink-soft">{email}</div>
            </Field>

            {memberSince && (
              <div className="text-[11px] text-ink-faint">
                Member since {new Date(memberSince).toLocaleDateString(undefined, { year: "numeric", month: "long" })}
              </div>
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
}