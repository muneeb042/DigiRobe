import Link from "next/link";
import { env } from "@/server/env";
/** A page of plain reading, open to everyone: privacy and support. */
export function PlainPage({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl px-5 pt-7 pb-24 sm:px-8">
      <Link href="/" className="display text-[1.75rem]">DigiRobe</Link>
      <main><h1 className="display mt-14 text-[2.6rem] sm:text-[3.4rem]">{title}</h1><p className="mt-3 text-soft">{sub}</p>
        <div className="mt-10 grid gap-9 text-[16px] [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-[18px] [&_h2]:font-semibold [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">{children}</div>
      </main>
    </div>
  );
}
export function Contact() {
  const email = env.supportEmail;
  return email ? <a href={`mailto:${email}`}>{email}</a> : <a href="https://github.com/muneeb042/DigiRobe/issues">the DigiRobe help page on GitHub</a>;
}
