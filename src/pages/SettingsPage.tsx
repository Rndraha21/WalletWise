import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlarmClock,
  Camera,
  Check,
  ChevronRight,
  Palette,
  RefreshCw,
  Tags,
} from "lucide-react";
import { getUserProfile, saveUserProfile, type UserProfile } from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import {
  cancelDailyReminder,
  getDailyReminderSettings,
  openDailyReminderAlarmSettings,
  restoreDailyReminderSchedule,
  saveDailyReminderSettings,
  scheduleDailyReminder,
  type DailyReminderSettings,
} from "../utils/dailyReminder";
import { compressImageToDataUrl } from "../utils/image";
import { getThemeMode, saveThemeMode, type ThemeMode } from "../utils/theme";
import {
  APP_VERSION,
  checkForAppUpdate,
  publishAppUpdate,
} from "../utils/appUpdate";
import { USER_PROFILE_UPDATED_EVENT } from "../hooks/useOnboarding";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import { navigateBackOrFallback } from "../utils/navigation";

const DEFAULT_AVATAR = "./default-avatar.avif";

export function SettingsPage() {
  const navigate = useNavigate();
  const [profileName, setProfileName] = useState("");
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [savedProfile, setSavedProfile] = useState<UserProfile>({
    name: "",
    avatar: null,
  });
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [profileTouched, setProfileTouched] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");
  const [dailyReminder, setDailyReminder] = useState<DailyReminderSettings>(
    getDailyReminderSettings,
  );
  const [dailyReminderError, setDailyReminderError] = useState("");
  const [exactAlarmPermissionRequired, setExactAlarmPermissionRequired] =
    useState(false);
  const [themeMode, setThemeMode] = useState<ThemeMode>(getThemeMode);
  const [isThemeDialogOpen, setIsThemeDialogOpen] = useState(false);
  const [updateCheckState, setUpdateCheckState] = useState<
    "idle" | "checking" | "latest" | "unsupported" | "error"
  >("idle");
  const [updateError, setUpdateError] = useState("");

  const isProfileNameValid = profileName.trim().length > 0;
  const hasUnsavedProfileChanges =
    !profileLoading &&
    (profileName.trim() !== savedProfile.name ||
      profileAvatar !== savedProfile.avatar);

  useUnsavedBackGuard({
    when: hasUnsavedProfileChanges || profileSaving,
    onAttemptLeave: () => {
      if (!profileSaving) setShowCancelModal(true);
    },
  });

  async function handleDailyReminderToggle() {
    const nextSettings = {
      ...dailyReminder,
      enabled: !dailyReminder.enabled,
    };
    setDailyReminder(nextSettings);
    setDailyReminderError("");
    setExactAlarmPermissionRequired(false);

    try {
      saveDailyReminderSettings(nextSettings);
      if (!nextSettings.enabled) {
        await cancelDailyReminder();
      } else if (nextSettings.time) {
        const scheduled = await scheduleDailyReminder(nextSettings.time);
        if (!scheduled) {
          setExactAlarmPermissionRequired(true);
          setDailyReminderError(
            "Akses alarm tepat diperlukan agar pengingat muncul sesuai waktu pilihan.",
          );
        }
      }
    } catch (error) {
      console.error("Gagal mengubah pengingat harian:", error);
      setDailyReminderError(
        error instanceof Error
          ? error.message
          : "Gagal mengubah pengingat harian.",
      );
    }
  }

  async function handleDailyReminderTimeChange(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const nextSettings = {
      ...dailyReminder,
      time: event.currentTarget.value,
    };
    setDailyReminder(nextSettings);
    setDailyReminderError("");
    setExactAlarmPermissionRequired(false);

    try {
      saveDailyReminderSettings(nextSettings);
      if (nextSettings.enabled) {
        if (nextSettings.time) {
          const scheduled = await scheduleDailyReminder(nextSettings.time);
          if (!scheduled) {
            setExactAlarmPermissionRequired(true);
            setDailyReminderError(
              "Akses alarm tepat diperlukan agar pengingat muncul sesuai waktu pilihan.",
            );
          }
        } else {
          await cancelDailyReminder();
        }
      }
    } catch (error) {
      console.error("Gagal mengatur waktu pengingat harian:", error);
      setDailyReminderError(
        error instanceof Error
          ? error.message
          : "Gagal mengatur waktu pengingat harian.",
      );
    }
  }

  async function handleOpenAlarmSettings() {
    try {
      await openDailyReminderAlarmSettings();
    } catch (error) {
      console.error("Gagal membuka pengaturan alarm tepat:", error);
      setDailyReminderError(
        error instanceof Error
          ? error.message
          : "Gagal membuka pengaturan alarm tepat.",
      );
    }
  }

  useEffect(() => {
    let active = true;

    getUserProfile()
      .then((profile) => {
        if (!active || !profile) return;
        setProfileName(profile.name);
        setProfileAvatar(profile.avatar);
        setSavedProfile(profile);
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

  useEffect(() => {
    const handleResume = () => {
      if (!dailyReminder.enabled || !dailyReminder.time) return;

      void restoreDailyReminderSchedule()
        .then((scheduled) => {
          if (scheduled) {
            setExactAlarmPermissionRequired(false);
            setDailyReminderError("");
          }
        })
        .catch((error) => {
          console.error("Gagal memulihkan pengingat harian:", error);
          setDailyReminderError("Gagal menjadwalkan pengingat harian.");
        });
    };

    document.addEventListener("resume", handleResume, false);
    return () => document.removeEventListener("resume", handleResume, false);
  }, [dailyReminder.enabled, dailyReminder.time]);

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
    const nameChanged = profile.name !== savedProfile.name;

    try {
      await saveUserProfile(profile);
      window.dispatchEvent(
        new CustomEvent(USER_PROFILE_UPDATED_EVENT, { detail: profile }),
      );
      setProfileName(profile.name);
      setSavedProfile(profile);

      if (nameChanged && dailyReminder.enabled && dailyReminder.time) {
        setDailyReminderError("");
        try {
          const scheduled = await scheduleDailyReminder(dailyReminder.time);
          if (!scheduled) {
            setExactAlarmPermissionRequired(true);
            setDailyReminderError(
              "Profil berhasil disimpan, tetapi pengingat belum diperbarui karena akses alarm tepat belum aktif.",
            );
          } else {
            setExactAlarmPermissionRequired(false);
          }
        } catch (reminderError) {
          console.error(
            "Gagal memperbarui nama pengingat harian:",
            reminderError,
          );
          setDailyReminderError(
            reminderError instanceof Error
              ? `Profil tersimpan, tetapi pengingat gagal diperbarui: ${reminderError.message}`
              : "Profil tersimpan, tetapi pengingat gagal diperbarui.",
          );
        }
      }

      setProfileMessage("Profil berhasil disimpan.");
    } catch (error) {
      console.error("Gagal menyimpan profil:", error);
      setProfileError("Gagal menyimpan profil. Coba lagi.");
    } finally {
      setProfileSaving(false);
    }
  }

  function handleBackRequest() {
    if (profileSaving) return;
    if (hasUnsavedProfileChanges) {
      setShowCancelModal(true);
      return;
    }
    navigateBackOrFallback(navigate, "/");
  }

  function handleConfirmLeave() {
    setShowCancelModal(false);
    navigateBackOrFallback(navigate, "/");
  }

  async function handleCheckUpdate() {
    if (updateCheckState === "checking") return;

    setUpdateCheckState("checking");
    setUpdateError("");

    const result = await checkForAppUpdate({ force: true });

    if (result.status === "available") {
      publishAppUpdate(result.update);
      setUpdateCheckState("idle");
      return;
    }

    if (result.status === "error" && result.update) {
      publishAppUpdate(result.update);
      setUpdateCheckState("idle");
      return;
    }

    if (result.status === "unsupported") {
      setUpdateCheckState("unsupported");
      return;
    }

    if (result.status === "error") {
      setUpdateError(result.message);
      setUpdateCheckState("error");
      return;
    }

    setUpdateCheckState("latest");
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 pb-8">
      <PageBackHeader title="Pengaturan" onBack={handleBackRequest} />

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-primary">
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
                className={`mt-1 w-full border-0 border-b bg-transparent px-0 py-1 text-sm font-semibold text-neutral-dark focus:outline-none ${profileTouched && !isProfileNameValid
                    ? "border-danger"
                    : "border-border focus:border-primary"
                  }`}
              />
              {profileTouched && !isProfileNameValid && (
                <p className="mt-1 text-xs text-danger">
                  Nama panggilan wajib diisi.
                </p>
              )}
              {profileAvatar && (
                <button
                  type="button"
                  onClick={() => setProfileAvatar(null)}
                  className="text-xs font-semibold text-danger"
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
              disabled={
                profileLoading ||
                profileSaving ||
                !isProfileNameValid ||
                !hasUnsavedProfileChanges
              }
              className="w-full rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {profileSaving ? "Menyimpan..." : "Simpan perubahan"}
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-primary">
          Konfigurasi
        </h2>

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <div className="border-b border-border/70">
            <div className="flex items-center gap-3 p-4">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <AlarmClock className="h-5 w-5" />
              </div>
              <h3 className="min-w-0 flex-1 text-sm font-semibold text-neutral-dark">
                Pengingat harian
              </h3>
              <button
                type="button"
                role="switch"
                aria-checked={dailyReminder.enabled}
                aria-label="Pengingat harian"
                onClick={() => void handleDailyReminderToggle()}
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${dailyReminder.enabled
                    ? "bg-primary"
                    : "border border-border bg-bg"
                  }`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${dailyReminder.enabled ? "left-6" : "left-1"
                    }`}
                />
              </button>
            </div>
            {dailyReminder.enabled && (
              <div className="flex items-center justify-between gap-3 px-4 pb-4 pl-18">
                <label
                  htmlFor="daily-reminder-time"
                  className="text-xs text-neutral-muted"
                >
                  Pilih waktu pengingat
                </label>
                <input
                  id="daily-reminder-time"
                  type="time"
                  lang="id-ID"
                  value={dailyReminder.time}
                  onChange={(event) =>
                    void handleDailyReminderTimeChange(event)
                  }
                  className="rounded-lg border border-border bg-bg px-2.5 py-2 text-xs font-semibold text-primary focus:outline-none focus:border-primary"
                />
              </div>
            )}
            {dailyReminderError && (
              <div className="space-y-1 px-4 pb-3">
                <p className="text-xs text-danger" role="alert">
                  {dailyReminderError}
                </p>
                {exactAlarmPermissionRequired && (
                  <button
                    type="button"
                    onClick={() => void handleOpenAlarmSettings()}
                    className="text-xs font-semibold text-primary underline"
                  >
                    Buka pengaturan Alarms & reminders
                  </button>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setIsThemeDialogOpen(true)}
            className="flex w-full items-center gap-3 border-b border-border/70 p-4 text-left transition-colors hover:bg-bg/60"
          >
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <Palette className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-neutral-dark">Tema</h3>
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-muted">
                {themeMode === "light"
                  ? "Terang"
                  : themeMode === "dark"
                    ? "Gelap"
                    : "Ikuti sistem"}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-neutral-muted" />
          </button>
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
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-muted">
                Kelola daftar kategori pemasukan dan pengeluaran.
              </p>
            </div>
            <ChevronRight className="h-5 w-5 shrink-0 text-neutral-muted" />
          </button>
        </div>
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-bold uppercase tracking-wider text-primary">
          Tentang
        </h2>

        <div className="overflow-hidden rounded-2xl border border-border bg-surface">
          <button
            type="button"
            onClick={() => void handleCheckUpdate()}
            disabled={updateCheckState === "checking"}
            className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-bg/60 disabled:cursor-wait disabled:opacity-80"
          >
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
              <RefreshCw
                className={`h-5 w-5 ${updateCheckState === "checking" ? "animate-spin" : ""
                  }`}
              />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-neutral-dark">
                Versi aplikasi
              </h3>
              <p className="mt-0.5 text-xs leading-relaxed text-neutral-muted">
                Wallet Wise v{APP_VERSION}
              </p>
            </div>
            <span className="shrink-0 text-xs font-semibold text-primary">
              {updateCheckState === "checking" ? "Memeriksa..." : "Cek update"}
            </span>
          </button>

          {updateCheckState === "latest" && (
            <p
              className="border-t border-border/70 px-4 py-2.5 text-xs font-medium text-primary"
              role="status"
            >
              Anda sudah menggunakkan versi terbaru.
            </p>
          )}

          {updateCheckState === "unsupported" && (
            <p
              className="border-t border-border/70 px-4 py-2.5 text-xs font-medium text-neutral-muted"
              role="status"
            >
              Pengecekan update tersedia di aplikasi Android.
            </p>
          )}

          {updateCheckState === "error" && (
            <p
              className="border-t border-border/70 px-4 py-2.5 text-xs font-medium text-danger"
              role="alert"
            >
              Gagal memeriksa update. {updateError}
            </p>
          )}
        </div>
      </section>

      {isThemeDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Tutup pilihan tema"
            onClick={() => setIsThemeDialogOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="theme-dialog-title"
            className="relative w-full max-w-sm rounded-2xl border border-border bg-surface p-4 shadow-xl"
          >
            <h2
              id="theme-dialog-title"
              className="mb-3 text-sm font-bold text-neutral-dark"
            >
              Pilih tema
            </h2>
            {(
              [
                ["light", "Terang"],
                ["dark", "Gelap"],
                ["system", "Sistem"],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={themeMode === mode}
                onClick={() => {
                  saveThemeMode(mode);
                  setThemeMode(mode);
                  setIsThemeDialogOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left text-sm font-medium text-neutral-dark transition-colors hover:bg-bg"
              >
                {label}
                {themeMode === mode && (
                  <Check className="h-4 w-4 text-primary" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      <CancelTransactionModal
        open={showCancelModal}
        kindLabel="perubahan profil"
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={handleConfirmLeave}
      />
    </div>
  );
}
