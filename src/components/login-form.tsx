"use client";

import { useActionState } from "react";
import { LogIn } from "lucide-react";
import { login, type LoginState } from "@/app/actions/auth";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="card space-y-4">
      <input type="hidden" name="next" value={next} />
      <div>
        <label className="label" htmlFor="username">Username</label>
        <input
          id="username"
          name="username"
          defaultValue={state.username}
          key={state.username ?? ""}
          className="input"
          autoComplete="username"
          autoCapitalize="none"
          required
          autoFocus={!state.username}
        />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input
          id="password"
          name="password"
          type="password"
          className="input"
          autoComplete="current-password"
          required
          autoFocus={Boolean(state.username)}
        />
      </div>
      {state.error && <p className="text-sm text-red-400" role="alert">{state.error}</p>}
      <button className="btn-primary w-full py-3" disabled={pending}>
        <LogIn className="h-4 w-4" /> {pending ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
