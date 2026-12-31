import { logout } from "@/data/auth-actions";

export function LogoutButton() {
  return (
    <form action={logout}>
      <button type="submit" className="cursor-pointer rounded-lg border border-line px-3 py-1.5 font-semibold hover:border-muted">
        Keluar
      </button>
    </form>
  );
}
