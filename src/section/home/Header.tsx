import { Bell } from "lucide-react";
import { NavLink } from "react-router-dom";
import type { UserProfile } from "../../db";

interface HeaderSectionProps extends UserProfile {
  unreadSummaryCount?: number;
}

export function HeaderSection({
  name,
  avatar,
  unreadSummaryCount = 0,
}: HeaderSectionProps) {
  return (
    <section className="flex items-center justify-between">
      <div className="flex flex-col">
        <h1 className="text-xl font-semibold text-neutral-dark">
          Halo, <span className="capitalize">{name}</span> 👋
        </h1>
        <p className="text-xs text-neutral-muted">
          Kelola pengeluaranmu dengan bijak!
        </p>
      </div>
      <div className="flex items-center gap-3">
        <NavLink
          to="/notifications"
          data-tour="notifications-btn"
          aria-label={
            unreadSummaryCount > 0
              ? `Riwayat notifikasi, ${unreadSummaryCount} belum dibaca`
              : "Riwayat notifikasi"
          }
          className="relative grid h-9 w-9 place-items-center rounded-full border border-border bg-surface text-neutral-dark transition-colors hover:bg-bg"
        >
          <Bell className="h-5 w-5" />
          {unreadSummaryCount > 0 && (
            <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-bg bg-danger" />
          )}
        </NavLink>
        <NavLink to="/settings" aria-label="Buka pengaturan">
          <div className="h-9 w-9 overflow-hidden rounded-full border border-border">
            <img
              src={avatar || "default-avatar.avif"}
              alt="Avatar"
              className="h-full w-full object-cover"
            />
          </div>
        </NavLink>
      </div>
    </section>
  );
}
