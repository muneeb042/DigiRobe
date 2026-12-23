"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, ApiError, messageOf } from "@/lib/api";
import { useTimezoneCookie } from "./shell";
import { Button, Field, useUi } from "./ui";

export function AuthForm({ mode, demo }: { mode: "signin" | "signup"; demo: boolean }) {
  useTimezoneCookie();
  const up = mode === "signup";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; fields: Record<string, string> } | null>(null);
  const [show, setShow] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await api(`auth/${mode}`, { json: Object.fromEntries(new FormData(e.currentTarget)) }); location.assign(up ? "/welcome" : "/dashboard"); }
    catch (x) { setError({ text: messageOf(x), fields: x instanceof ApiError ? x.fields : {} }); setBusy(false); }
  }
  return (
    <>
      <h1 className="display text-[2.6rem]">{up ? "Start your wardrobe" : "Welcome back"}</h1>
      <form onSubmit={submit} className="mt-8 grid gap-4" noValidate>
        {error && <p role="alert" className="rounded-md bg-bad-soft px-4 py-3 text-[14px] text-bad">{error.text}</p>}
        {up && <Field label="Your name" error={error?.fields.name}>{(p) => <input {...p} name="name" className="field" autoComplete="given-name" required maxLength={60} />}</Field>}
        <Field label="Email" error={error?.fields.email}>{(p) => <input {...p} name="email" type="email" inputMode="email" className="field" autoComplete="email" required />}</Field>
        <Field label="Password" error={error?.fields.password} hint={up ? "At least 10 characters. There is no reset by email yet, so keep it somewhere safe." : undefined}>{(p) => <span className="relative block"><input {...p} name="password" type={show ? "text" : "password"} className="field pr-16" autoComplete={up ? "new-password" : "current-password"} required /><button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 px-4 text-[13px] text-soft hover:text-ink">{show ? "Hide" : "Show"}</button></span>}</Field>
        <Button type="submit" size="lg" busy={busy} className="mt-2 w-full">{up ? "Create account" : "Sign in"}</Button>
      </form>
      <p className="mt-6 text-soft">{up ? "Already have an account? " : "New here? "}<Link href={up ? "/signin" : "/signup"} className="font-medium text-ink underline underline-offset-4">{up ? "Sign in" : "Create an account"}</Link></p>
      {demo && <div className="mt-8 border-t border-line pt-6"><DemoButton look="line" className="w-full">Look around a demo wardrobe</DemoButton></div>}
    </>
  );
}
export function DemoButton({ children, look = "solid", className }: { children: React.ReactNode; look?: "solid" | "line"; className?: string }) {
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  return <Button look={look} size="lg" busy={busy} className={className} onClick={async () => { setBusy(true); try { await api("auth/demo", { method: "POST" }); location.assign("/dashboard"); } catch (e) { toast(messageOf(e), { bad: true }); setBusy(false); } }}>{busy ? "Hanging the clothes" : children}</Button>;
}
