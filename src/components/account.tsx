"use client";
import { Download } from "lucide-react";
import { useState } from "react";
import { ApiError } from "@/lib/api";
import { CURRENCIES } from "@/lib/domain";
import { useAct, useData } from "./data";
import { SignOutButton } from "./shell";
import { Button, Chip, Dialog, Field, LinkButton, PageHead, SectionTitle } from "./ui";

export function Account() {
  const { user, profile, services } = useData();
  const { act, api, busy } = useAct();
  const [name, setName] = useState(user.name), [pw, setPw] = useState({ current: "", next: "" }), [errors, setErrors] = useState<Record<string, string>>({}), [leaving, setLeaving] = useState(false), [pass, setPass] = useState("");
  const row = (label: string, on: boolean, yes: string, no: string) => <li className="flex items-start gap-3 border-b border-line py-3"><span className={`mt-2 size-2 shrink-0 rounded-full ${on ? "bg-good" : "bg-ink/25"}`} aria-hidden /><span><b className="font-medium">{label}</b><span className="block text-[14px] text-soft">{on ? yes : no}</span></span></li>;
  return (
    <div className="max-w-2xl">
      <PageHead title="Account"><SignOutButton /></PageHead>
      <div className="grid gap-12">
        <form onSubmit={(e) => { e.preventDefault(); void act("name", () => api("account", { method: "PATCH", json: { name } }), "Saved"); }}><SectionTitle>You</SectionTitle><div className="flex items-end gap-2"><Field label="Name" className="flex-1">{(p) => <input {...p} className="field" value={name} maxLength={60} autoComplete="given-name" onChange={(e) => setName(e.target.value)} />}</Field><Button type="submit" look="line" busy={busy === "name"} disabled={!name.trim() || name === user.name}>Save</Button></div>{!user.isDemo && <p className="mt-3 text-[14px] text-soft">Signed in as {user.email}</p>}</form>
        <section><SectionTitle>Units</SectionTitle><div className="flex flex-wrap items-end gap-6"><Field label="Currency" hint="Changes the symbol. It does not convert prices.">{(p) => <select {...p} className="field w-32" value={profile.currency} onChange={(e) => act("cur", () => api("profile", { method: "PATCH", json: { currency: e.target.value } }), "Saved")}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>}</Field><fieldset className="self-start"><legend className="mb-1.5 text-[13px] font-medium">Temperature</legend><div className="flex gap-2">{(["C", "F"] as const).map((u) => <Chip key={u} className="h-11!" on={profile.units === u} onClick={() => act("u", () => api("profile", { method: "PATCH", json: { units: u } }))}>°{u}</Chip>)}</div></fieldset></div></section>
        <section><SectionTitle>What powers this site</SectionTitle><ul>
          {row("AI stylist and photo tagging", services.claude, "Connected to Claude. Your message, your closet list and new photos are sent to it when you use them.", "No AI model is connected. Built-in rules do the styling, and photos are read for colour only.")}
          {row("Background removal", true, services.removeBg ? "Photos go to remove.bg, with this device as a backup." : "Runs on your own device. Photos are not sent anywhere for it.", "")}
          {row("Weather", profile.latitude != null, "Forecasts from Open-Meteo for your city, with seasonal estimates when it cannot be reached.", "Seasonal estimates only, until you set your city in My Style.")}</ul></section>
        {!user.isDemo && <form onSubmit={async (e) => { e.preventDefault(); setErrors({}); const ok = await act("pw", async () => { try { return await api("account", { method: "PATCH", json: pw }); } catch (x) { if (x instanceof ApiError) setErrors(x.fields); throw x; } }, "Password changed. Other devices are signed out."); if (ok) setPw({ current: "", next: "" }); }}><SectionTitle>Password</SectionTitle><div className="grid gap-4 sm:grid-cols-2"><Field label="Current password" error={errors.current}>{(p) => <input {...p} type="password" className="field" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />}</Field><Field label="New password" hint="At least 10 characters">{(p) => <input {...p} type="password" className="field" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />}</Field></div><Button type="submit" look="line" className="mt-4" busy={busy === "pw"} disabled={!pw.current || pw.next.length < 10}>Change password</Button></form>}
        <section><SectionTitle>Your data</SectionTitle><p className="mb-4 text-soft">{user.isDemo ? "This demo and anything you add to it is deleted after two days." : "Take a copy of everything you have entered, or delete it all."} <a href="/privacy" className="underline underline-offset-4 hover:text-ink">Privacy policy</a></p><div className="flex flex-wrap gap-2"><a href="/api/account/export" download className="inline-flex h-11 items-center gap-2 rounded-md border border-ink/25 px-4.5 text-[14px] font-medium hover:border-ink hover:bg-paper"><Download className="size-4" aria-hidden />Export as JSON</a>{user.isDemo && <LinkButton href="/signup">Create your own account</LinkButton>}<Button look="danger" onClick={() => setLeaving(true)}>{user.isDemo ? "Delete demo" : "Delete account"}</Button></div></section>
      </div>
      <Dialog open={leaving} onClose={() => setLeaving(false)} title={user.isDemo ? "Delete this demo?" : "Delete your account?"} footer={<><Button look="quiet" onClick={() => setLeaving(false)}>Cancel</Button><Button look="danger" busy={busy === "bye"} disabled={!user.isDemo && !pass} onClick={async () => { const ok = await act("bye", () => api("account", { method: "DELETE", json: { password: user.isDemo ? null : pass } })); if (ok) location.assign("/"); }}>Delete everything</Button></>}><p className="text-soft">Your closet, photos, outfits, calendar and conversations are deleted for good. There is no way to bring them back.</p>{!user.isDemo && <Field label="Your password" className="mt-5">{(p) => <input {...p} type="password" autoComplete="current-password" className="field" value={pass} onChange={(e) => setPass(e.target.value)} />}</Field>}</Dialog>
    </div>
  );
}
