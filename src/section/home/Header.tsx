import { NavLink } from "react-router-dom";
import type { UserProfile } from "../../db";

export function HeaderSection({ name, avatar }: UserProfile) {
  return (
    <section className="flex justify-between items-center mb-8">
      <div className="flex flex-col">
        <h1 className="text-xl font-semibold text-neutral-dark">
          Halo, <span className="capitalize">{name}</span> 👋
        </h1>
        <p className="text-xs text-neutral-muted">
          Kelola pengeluaranmu dengan bijak!
        </p>
      </div>
      <NavLink to="/settings" aria-label="Buka pengaturan">
        <div className="w-12 h-12 rounded-full overflow-hidden border border-border">
          <img
            src={avatar || "default-avatar.avif"}
            alt="Avatar"
            className="w-full h-full object-cover"
          />
        </div>
      </NavLink>
    </section>
  );
}
