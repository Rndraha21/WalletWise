import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Pencil, Plus, Trash2 } from "lucide-react";
import {
  getUserProfile,
  saveUserProfile,
  type UserProfile,
} from "../db";
import { PageBackHeader } from "../components/PageBackHeader";
import { compressImageToDataUrl } from "../utils/image";
import {
  getCustomCategories,
  saveCustomCategories,
} from "../utils/customCategories";
import type { CustomCategoryItem } from "../utils/transactionFormType";
import { USER_PROFILE_UPDATED_EVENT } from "../hooks/useOnboarding";

const DEFAULT_AVATAR = "./default-avatar.avif";

type CategoryKind = CustomCategoryItem["kind"];

const CATEGORY_KINDS: { value: CategoryKind; label: string }[] = [
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
];

function readInitialCategories() {
  try {
    return { categories: getCustomCategories(), error: "" };
  } catch (error) {
    console.error("Gagal memuat kategori kustom:", error);
    return {
      categories: [],
      error: "Kategori kustom gagal dimuat dari penyimpanan.",
    };
  }
}

export function SettingsPage() {
  const navigate = useNavigate();
  const [initialCategoryData] = useState(readInitialCategories);
  const [profileName, setProfileName] = useState("");
  const [profileAvatar, setProfileAvatar] = useState<string | null>(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileTouched, setProfileTouched] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  const [categories, setCategories] = useState(
    initialCategoryData.categories,
  );
  const [categoryName, setCategoryName] = useState("");
  const [categoryKind, setCategoryKind] = useState<CategoryKind>("expense");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(
    null,
  );
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [categoryToDelete, setCategoryToDelete] =
    useState<CustomCategoryItem | null>(null);
  const [categoryError, setCategoryError] = useState("");
  const [categoryStorageError] = useState(initialCategoryData.error);

  const isProfileNameValid = profileName.trim().length > 0;
  const isCategoryNameValid = categoryName.trim().length > 0;
  const duplicateCategory = categories.some(
    (category) =>
      category.id !== editingCategoryId &&
      category.kind === categoryKind &&
      category.name.trim().toLowerCase() ===
        categoryName.trim().toLowerCase(),
  );
  const isCategoryFormValid =
    isCategoryNameValid && !duplicateCategory && !categoryStorageError;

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

  function resetCategoryForm() {
    setCategoryName("");
    setCategoryKind("expense");
    setEditingCategoryId(null);
    setCategoryTouched(false);
    setCategoryError("");
  }

  function startEditingCategory(category: CustomCategoryItem) {
    setCategoryName(category.name);
    setCategoryKind(category.kind);
    setEditingCategoryId(category.id);
    setCategoryTouched(false);
    setCategoryError("");
  }

  function handleSaveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCategoryFormValid) {
      setCategoryTouched(true);
      if (!isCategoryNameValid) setCategoryError("Nama kategori wajib diisi.");
      else if (duplicateCategory)
        setCategoryError("Kategori dengan nama ini sudah ada.");
      return;
    }

    const cleanName = categoryName.trim();
    const updatedCategories = editingCategoryId
      ? categories.map((category) =>
          category.id === editingCategoryId
            ? { ...category, name: cleanName, kind: categoryKind }
            : category,
        )
      : [
          ...categories,
          {
            id: crypto.randomUUID
              ? crypto.randomUUID()
              : `category-${Date.now()}-${Math.random()}`,
            name: cleanName,
            kind: categoryKind,
          },
        ];

    try {
      saveCustomCategories(updatedCategories);
      setCategories(updatedCategories);
      resetCategoryForm();
    } catch (error) {
      console.error("Gagal menyimpan kategori kustom:", error);
      setCategoryError("Gagal menyimpan kategori. Coba lagi.");
    }
  }

  function handleDeleteCategory() {
    if (!categoryToDelete) return;
    const updatedCategories = categories.filter(
      (category) => category.id !== categoryToDelete.id,
    );

    try {
      saveCustomCategories(updatedCategories);
      setCategories(updatedCategories);
      if (editingCategoryId === categoryToDelete.id) resetCategoryForm();
      setCategoryToDelete(null);
      setCategoryError("");
    } catch (error) {
      console.error("Gagal menghapus kategori kustom:", error);
      setCategoryError("Gagal menghapus kategori. Coba lagi.");
      setCategoryToDelete(null);
    }
  }

  return (
    <div className="min-h-screen bg-bg pt-[calc(4rem+env(safe-area-inset-top))] pb-8 space-y-4">
      <PageBackHeader title="Pengaturan" onBack={() => navigate("/")} />

      <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-dark">Profil</h2>
          <p className="text-xs text-neutral-muted mt-0.5">
            Atur nama dan foto profil yang tampil di aplikasi.
          </p>
        </div>

        <form noValidate onSubmit={handleSaveProfile} className="space-y-3">
          <div className="flex items-center gap-3">
            <label
              htmlFor="settings-avatar"
              className="relative h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-full border border-border bg-bg"
            >
              <img
                src={profileAvatar || DEFAULT_AVATAR}
                alt="Foto profil"
                className="h-full w-full object-cover"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white opacity-0 transition-opacity hover:opacity-100">
                <Camera className="h-5 w-5" />
              </span>
              <input
                id="settings-avatar"
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
            <div className="space-y-1">
              <p className="text-xs font-semibold text-neutral-dark">
                Foto profil
              </p>
              <p className="text-[11px] text-neutral-muted">
                Ketuk foto untuk memilih gambar.
              </p>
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

          <div className="space-y-1">
            <label
              htmlFor="settings-profile-name"
              className="block text-xs font-semibold text-neutral-dark"
            >
              Nama panggilan <span className="text-danger">*</span>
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
              className={`w-full rounded-xl bg-bg border px-3 py-2.5 text-xs text-neutral-dark focus:outline-none focus:border-primary ${
                profileTouched && !isProfileNameValid
                  ? "border-danger"
                  : "border-border"
              }`}
            />
            {profileTouched && !isProfileNameValid && (
              <p className="text-[11px] text-danger">
                Nama panggilan wajib diisi.
              </p>
            )}
          </div>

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

          <button
            type="submit"
            disabled={profileLoading || profileSaving || !isProfileNameValid}
            className="w-full rounded-xl bg-primary px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            {profileSaving ? "Menyimpan..." : "Simpan Profil"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl bg-surface border border-border p-4 shadow-sm space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-dark">
            Kategori Kustom
          </h2>
          <p className="text-xs text-neutral-muted mt-0.5">
            Kelola kategori tambahan untuk transaksi pemasukan dan pengeluaran.
            Menghapus kategori tidak mengubah transaksi yang sudah dicatat.
          </p>
        </div>

        <form
          noValidate
          onSubmit={handleSaveCategory}
          className="rounded-xl bg-bg border border-border p-3 space-y-3"
        >
          <h3 className="text-xs font-semibold text-neutral-dark">
            {editingCategoryId ? "Ubah Kategori" : "Tambah Kategori"}
          </h3>
          <input
            type="text"
            value={categoryName}
            onChange={(event) => {
              setCategoryName(event.target.value);
              setCategoryError("");
            }}
            onBlur={() => setCategoryTouched(true)}
            placeholder="Nama kategori"
            aria-label="Nama kategori"
            aria-invalid={
              categoryTouched && (!isCategoryNameValid || duplicateCategory)
            }
            className="w-full rounded-lg bg-surface border border-border px-3 py-2 text-xs text-neutral-dark focus:outline-none focus:border-primary"
          />
          {categoryTouched && !isCategoryNameValid && (
            <p className="text-[11px] text-danger">
              Nama kategori wajib diisi.
            </p>
          )}
          {categoryTouched && isCategoryNameValid && duplicateCategory && (
            <p className="text-[11px] text-danger">
              Kategori dengan nama ini sudah ada.
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            {CATEGORY_KINDS.map((kind) => (
              <button
                key={kind.value}
                type="button"
                onClick={() => {
                  setCategoryKind(kind.value);
                  setCategoryError("");
                }}
                aria-pressed={categoryKind === kind.value}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                  categoryKind === kind.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-surface text-neutral-muted"
                }`}
              >
                {kind.label}
              </button>
            ))}
          </div>
          {categoryError && (
            <p className="text-xs font-medium text-danger" role="alert">
              {categoryError}
            </p>
          )}
          {categoryStorageError && (
            <p className="text-xs font-medium text-danger" role="alert">
              {categoryStorageError}
            </p>
          )}
          <div className="flex justify-end gap-2">
            {editingCategoryId && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-neutral-dark"
              >
                Batal
              </button>
            )}
            <button
              type="submit"
              disabled={!isCategoryFormValid}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {!editingCategoryId && <Plus className="h-3.5 w-3.5" />}
              {editingCategoryId ? "Simpan Perubahan" : "Tambah Kategori"}
            </button>
          </div>
        </form>

        <div className="space-y-4">
          {CATEGORY_KINDS.map((kind) => {
            const group = categories.filter(
              (category) => category.kind === kind.value,
            );
            return (
              <div key={kind.value} className="space-y-2">
                <h3 className="text-xs font-semibold text-neutral-dark">
                  {kind.label} ({group.length})
                </h3>
                {group.length === 0 ? (
                  <p className="rounded-xl bg-bg px-3 py-3 text-center text-xs text-neutral-muted">
                    Belum ada kategori kustom.
                  </p>
                ) : (
                  <div className="divide-y divide-border/70 rounded-xl border border-border px-3">
                    {group.map((category) => (
                      <div
                        key={category.id}
                        className="flex items-center justify-between gap-3 py-2.5"
                      >
                        <span className="min-w-0 truncate text-xs font-medium text-neutral-dark">
                          {category.name}
                        </span>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEditingCategory(category)}
                            aria-label={`Ubah kategori ${category.name}`}
                            className="rounded-lg p-2 text-neutral-muted hover:bg-bg hover:text-primary"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setCategoryToDelete(category)}
                            aria-label={`Hapus kategori ${category.name}`}
                            className="rounded-lg p-2 text-neutral-muted hover:bg-danger/10 hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {categoryToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-surface border border-border p-5 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h2
                id="delete-category-title"
                className="text-sm font-semibold text-neutral-dark"
              >
                Hapus Kategori?
              </h2>
              <p className="text-xs text-neutral-muted leading-relaxed">
                Kategori{" "}
                <span className="font-semibold text-neutral-dark">
                  "{categoryToDelete.name}"
                </span>{" "}
                akan dihapus dari daftar kategori. Transaksi lama tetap
                tersimpan.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCategoryToDelete(null)}
                className="flex-1 rounded-xl border border-border bg-bg py-2.5 text-xs font-semibold text-neutral-dark"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleDeleteCategory}
                className="flex-1 rounded-xl bg-danger py-2.5 text-xs font-semibold text-white"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
