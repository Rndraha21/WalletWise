import React, { useState } from "react";
import type { UserProfile } from "../hooks/useOnboarding";
import { WalletWiseHub } from "./WalletWiseHub";
import { compressImageToDataUrl } from "../utils/image";
import { saveUserProfile } from "../db";

const DEFAULT_AVATAR = "./default-avatar.avif";

interface OnboardingFlowProps {
  onComplete: (profile: UserProfile) => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const [name, setName] = useState("");
  const [avatarPreview, setAvatarPreview] = useState(DEFAULT_AVATAR);
  const [customAvatar, setCustomAvatar] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isNameEmpty = name.trim().length === 0;

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (!file) return;

    try {
      const compressed = await compressImageToDataUrl(file, 256, 0.78);
      setAvatarPreview(compressed);
      setCustomAvatar(compressed);
    } catch (error) {
      console.error("Gagal memproses gambar:", error);
    } finally {
      e.target.value = "";
    }
  };

  const handleProfileSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    const trimmedName = name.trim();
    if (!trimmedName || isSubmitting) return;

    setIsSubmitting(true);

    try {
      const profile: UserProfile = {
        name: trimmedName,
        avatar: customAvatar,
      };

      await saveUserProfile(profile);
      onComplete(profile);
    } catch (error) {
      console.error("Gagal menyimpan profil:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="h-dvh text-neutral-dark flex flex-col justify-center p-5">
      <div className="space-y-8">
        <div className="flex justify-center mt-4">
          <p className="text-md text-center text-neutral-muted px-8 max-w-lg">
            Satu sentuhan untuk mencatat, memantau anggaran dan mencapai tujuan
            finansialmu
          </p>
        </div>

        <WalletWiseHub />

        <form onSubmit={handleProfileSubmit} noValidate className="mt-8">
          <div className="rounded-2xl shadow px-4 py-4 bg-surface flex flex-col justify-between items-center text-sm space-y-2">
            <label className="w-12 h-12 mb-8 rounded-full overflow-hidden cursor-pointer relative group border border-border">
              <img
                src={avatarPreview}
                alt="Profile Avatar"
                className="w-full h-full object-cover"
              />
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />
            </label>
            <div className="w-full flex justify-between">
              <h3 className="font-semibold">Siapa nama panggilanmu?</h3>
              <p className="text-primary font-semibold">Personalisasi</p>
            </div>
            <input
              id="profile-name"
              type="text"
              required
              value={name}
              maxLength={8}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-bg border border-border text-sm text-neutral-dark placeholder:text-neutral-muted outline-none focus:border-primary"
            />
          </div>

          <button
            type="submit"
            disabled={isNameEmpty || isSubmitting}
            className="flex-1 p-4 w-full mt-10 flex justify-center rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-primary"
          >
            <span>{isSubmitting ? "Menyimpan..." : "Mulai sekarang"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
