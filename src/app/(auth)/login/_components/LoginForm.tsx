"use client";

import { useActionState } from "react";
import { login } from "@/data/auth-actions";

const INPUT = "mt-1 block min-h-11 w-full rounded-lg border border-[#cfcac4] bg-card px-3 text-base text-ink";

export function LoginForm() {
  const [state, submit, pending] = useActionState(login, { error: "", email: "" });

  return (
    <form action={submit} className="space-y-4">
      <label className="block font-medium text-muted">
        Email
        <input name="email" type="email" autoComplete="username" required defaultValue={state.email} className={INPUT} />
      </label>
      <label className="block font-medium text-muted">
        Password
        <input name="password" type="password" autoComplete="current-password" required className={INPUT} />
      </label>
      <p role="alert" className="min-h-5 font-medium text-accent-dark">
        {state.error}
      </p>
      <button
        type="submit"
        disabled={pending}
        className="min-h-11 w-full cursor-pointer rounded-lg bg-accent font-semibold text-white hover:bg-accent-dark disabled:cursor-default disabled:opacity-60"
      >
        {pending ? "Memeriksa..." : "Masuk"}
      </button>
    </form>
  );
}
