"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, signup, type AuthState } from "./actions";

export function LoginForm() {
  const [loginState, loginAction, loggingIn] = useActionState<AuthState, FormData>(login, {});
  const [signupState, signupAction, signingUp] = useActionState<AuthState, FormData>(signup, {});
  const state = signupState.error || signupState.message ? signupState : loginState;
  const busy = loggingIn || signingUp;

  return (
    <form className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          minLength={6}
          required
        />
      </div>

      {state.error && <p className="text-sm text-destructive">{state.error}</p>}
      {state.message && <p className="text-sm text-primary">{state.message}</p>}

      <div className="flex gap-2">
        <Button formAction={loginAction} disabled={busy} className="flex-1">
          Log in
        </Button>
        <Button formAction={signupAction} disabled={busy} variant="outline" className="flex-1">
          Create account
        </Button>
      </div>
    </form>
  );
}
