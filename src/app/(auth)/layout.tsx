import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/auth";
/* eslint-disable @next/next/no-img-element */
const RAIL = ["coat-camel", "shirt-blue", "blazer-navy", "cable-cream", "dress-teal"];
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (user && !user.isDemo) redirect("/dashboard");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-7 sm:px-12"><Link href="/" className="display text-[1.75rem]">DigiRobe</Link><div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">{children}</div></div>
      <div aria-hidden className="relative hidden overflow-hidden bg-tile lg:block"><div className="absolute inset-x-0 top-[22%] h-px bg-ink/50" /><div className="absolute inset-x-[4%] top-[22%] flex justify-center">{RAIL.map((s, i) => <span key={s} className="-mx-[4.5%] w-[27%] pt-9" style={{ zIndex: 5 - Math.abs(2 - i) }}><img src={`/demo/${s}.webp`} alt="" className="w-full drop-shadow-xl" /></span>)}</div></div>
    </div>
  );
}
