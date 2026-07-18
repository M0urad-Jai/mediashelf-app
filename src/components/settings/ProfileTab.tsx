"use client";

import { useRef, useState } from "react";
import { User as UserIcon, Upload } from "lucide-react";
import { useToast } from "@/components/ToastProvider";
import { useUserProfile } from "@/components/UserProfileProvider";
import { fileToAvatarDataUrl } from "@/lib/resizeImage";
import { Field, SectionCard } from "./shared";

const MAX_SOURCE_FILE_SIZE = 8 * 1024 * 1024; // 8MB — the original photo, before we resize it down

export default function ProfileTab() {
  const toast = useToast();
  const { profile, loading, updateProfile } = useUserProfile();
  const [name, setName] = useState(profile?.name ?? "");
  const [nameDirty, setNameDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Keep the input in sync with the shared profile until the user starts
  // typing — after that, their in-progress edit wins until they save.
  if (!nameDirty && profile && name !== (profile.name ?? "")) {
    setName(profile.name ?? "");
  }

  async function save() {
    setSaving(true);
    try {
      await updateProfile({ name });
      setNameDirty(false);
      toast.push("Profile saved", "success");
    } catch (err) {
      toast.push(err instanceof Error ? err.message : "Couldn't save", "error");
    } finally {
      setSaving(false);
    }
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
      await updateProfile({ avatarUrl: dataUrl });
      toast.push("Profile photo updated", "success");
    } catch (err) {
      toast.push(err instanceof Error ? err.message : "Couldn't upload photo", "error");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function removeAvatar() {
    setUploadingAvatar(true);
    try {
      await updateProfile({ avatarUrl: null });
      toast.push("Profile photo removed", "success");
    } catch {
      toast.push("Couldn't remove photo", "error");
    } finally {
      setUploadingAvatar(false);
    }
  }

  const avatarUrl = profile?.avatarUrl ?? null;

  return (
    <div className="flex flex-col gap-6">
      <SectionCard title="Profile photo">
        {loading ? (
          <div className="skeleton w-20 h-20 rounded-full" />
        ) : (
          <div className="flex items-center gap-4">
            <div className="relative group w-20 h-20">
              {/* Gradient border container */}
              <div className="w-20 h-20 rounded-full p-[2px] bg-accent-gradient">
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
                <input
                  className="input flex-1"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setNameDirty(true);
                  }}
                />
                <button onClick={save} disabled={saving} className="btn-primary shrink-0">
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </Field>

            <Field label="Email" hint="Email changes aren't supported yet — that would need a verification flow.">
              <div className="input bg-base-raised text-ink-soft">{profile?.email}</div>
            </Field>

            {profile?.createdAt && (
              <div className="text-[11px] text-ink-faint">
                Member since {new Date(profile.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long" })}
              </div>
            )}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
