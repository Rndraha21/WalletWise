import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronRight, Tags } from "lucide-react";
import { getUserProfile, saveUserProfile, type UserProfile } from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { compressImageToDataUrl } from "../utils/image";
import { USER_PROFILE_UPDATED_EVENT } from "../hooks/useOnboarding";

const DEFAULT_AVATAR = "./default-avatar.avif";

export function SettingsPage() {
  const navigate = useNavigate();
  const [profileName, setProfileName] = useState("");
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileTouched, setProfileTouched] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  const isProfileNameValid = profileName.trim().length > 0;

  useEffect(() => {
    let active = true;

    getUserProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setProfileName(profile.name);
        setProfileAvatar(profile.avatar);
      })
      .catch((error) => {
        console.error("Gagal memuat profil:", error);
        if (active) setProfileError("Gagal memuat profil pengguna.");
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleAvatarChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setProfileError("");
    setProfileMessage("");
    try {
      setProfileAvatar(await compressImageToDataUrl(file, 256, 0.78));
    } catch (error) {
      console.error("Gagal memproses avatar:", error);
      setProfileError("Gagal memproses gambar. Coba pilih gambar lain.");
    } finally {
      input.value = "";
    }
  }

  async function handleSaveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profileSaving) return;
    if (!isProfileNameValid) {
      setProfileTouched(true);
      return;
    }

    setProfileSaving(true);
    setProfileError("");
    setProfileMessage("");
    const profile: UserProfile = {
      name: profileName.trim(),
      avatar: profileAvatar,
    };

    try {
      await saveUserProfile(profile);
      window.dispatchEvent(
        new CustomEvent(USER_PROFILE_UPDATED_EVENT, { detail: profile }),
      );
      setProfileName(profile.name);
      setProfileMessage("Profil berhasil disimpan.");
    } catch (error) {
      console.error("Gagal menyimpan profil:", error);
      setProfileError("Gagal menyimpan profil. Coba lagi.");
    } finally {
      setProfileSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 pb-8">
      <PageBackHeader title="Pengaturan" onBack={() => navigate("/")} />

      <section className="space-y-2.5">
        <h2 className="px-1 text-[11px] font-bold uppercase tracking-wider text-primary">
          Akun
        </h2>

        <form
          noValidate
          onSubmit={handleSaveProfile}
          className="overflow-hidden rounded-2xl border border-border bg-surface"
        >
          <div className="flex items-center gap-3 px-4 py-4">
            <label
              htmlFor="settings-avatar"
              className="relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-full border border-border bg-bg"
            >
              <img
                src={profileAvatar || DEFAULT_AVATAR}
                alt="Foto profil"
                className="h-full w-full object-cover"
              />
              <span className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center rounded-full bg-primary text-white">
                <Camera className="h-3.5 w-3.5" />
              </span>
              <input
                id="settings-avatar"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
            <div className="min-w-0 flex-1">
              <label
                htmlFor="settings-profile-name"
                className="block text-xs font-medium text-neutral-muted"
              >
                Nama panggilan
              </label>
              <input
                id="settings-profile-name"
                type="text"
                maxLength={40}
                value={profileName}
                onChange={(event) => {
                  setProfileName(event.target.value);
                  setProfileMessage("");
                }}
                onBlur={() => setProfileTouched(true)}
                aria-invalid={profileTouched && !isProfileNameValid}
                className={`mt-1 w-full border-0 border-b bg-transparent px-0 py-1 text-sm font-semibold text-neutral-dark focus:outline-none ${
                  profileTouched && !isProfileNameValid
                    ? "border-danger"
                    : "border-border focus:border-primary"
                }`}
              />
              {profileTouched && !isProfileNameValid && (
                <p className="mt-1 text-[11px] text-danger">
                  Nama panggilan wajib diisi.
                </p>
              )}
              {profileAvatar && (
                <button
                  type="button"
                  onClick={() => setProfileAvatar(null)}
                  className="text-[11px] font-semibold text-danger"
                >
                  Hapus foto
                </button>
              )}
            </div>
          </div>

          {(profileError || profileMessage) && (
            <div className="space-y-1 border-t border-border/70 px-4 py-2.5">
              {profileError && (
                <p className="text-xs font-medium text-danger" role="alert">
                  {profileError}
                </p>
              )}
              {profileMessage && (
                <p className="text-xs font-medium text-primary" role="status">
                  {profileMessage}
                </p>
              )}
            </div>
          )}

          <div className="border-t border-border/70 p-3">
            <button
              type="submit"
              disabled={profileLoading || profileSaving || !isProfileNameValid}
              className="w-full rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {profileSaving ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-[11px] font-bold uppercase tracking-wider text-primary">
          Konfigurasi
        </h2>

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <button
            type="button"
            onClick={() => navigate("/settings/categories")}
            className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-bg/60"
          >
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <Tags className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-neutral-dark">
                Kategori kustom
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-neutral-muted">
                Kelola daftar kategori pemasukan dan pengeluaran.
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-neutral-muted" />
          </button>
        </div>
      </section>
    </div>
  );
}
