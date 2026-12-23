/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoButton } from "@/components/auth-form";
import { LinkButton } from "@/components/ui";
import { currentUser } from "@/server/auth";
import { env } from "@/server/env";
import { autoLayout } from "@/lib/layout";

const RAIL = ["trench-stone", "shirt-stripe", "blazer-navy", "cable-cream", "pheran-plum", "jacket-denim", "dress-teal", "coat-camel", "shirt-flannel"];
const LOOKS = [
  { name: "Monday, sorted", ground: "#d7e2ec", p: [["blazer-navy", "Blazer"], ["shirt-blue", "Shirt"], ["trousers-grey", "Trousers"], ["loafers-brown", "Loafers"], ["briefcase-brown", "Briefcase"], ["watch-tan", "Watch"]] },
  { name: "First snow", ground: "#f4f6f6", p: [["coat-camel", "Overcoat"], ["cable-cream", "Sweater"], ["tee-white", "T-shirt"], ["jeans-indigo", "Jeans"], ["boots-tan", "Boots"], ["scarf-check", "Scarf"]] },
  { name: "Eid morning", ground: "#e9e1d3", p: [["nehru-burgundy", "Nehru jacket"], ["kurta-ivory", "Kurta"], ["churidar-white", "Churidar"], ["jutti-gold", "Flats"], ["shawl-pashmina", "Shawl"]] },
];
const POINTS = [
  ["Photograph what you own", "Backgrounds come off in your browser, colours are read from the cloth, and every piece gets its own place on the rail."],
  ["Compose on a canvas", "Drag a shirt next to a jacket, scale it, layer it, keep it. Outfits save the way you laid them out."],
  ["Ask before you dress", "The stylist works from your closet, your weather and your taste. It never puts you in something you do not have."],
  ["See what earns its hanger", "Cost per wear, pieces you forgot, and whether that next purchase would be worn at all."],
];
/** One rail of clothes. Widths and overlaps are shares of the rail and add up to under 100%, so a full row always fits the page. */
function Rail({ pieces, from, piece }: { pieces: string[]; from: number; piece: string }) {
  return (
    <div className="border-t-[3px] border-ink px-5 sm:px-10"><div className="mx-auto flex max-w-[104rem] justify-center">{pieces.map((s, i) => (
      <span key={s} className={`rise relative shrink-0 transition-transform duration-500 ease-out hover:z-10 hover:translate-y-2 ${piece}`} style={{ animationDelay: `${0.2 + (from + i) * 0.045}s` }}>
        <svg viewBox="0 0 100 34" className="mx-auto -mb-2 block w-1/2 text-ink" fill="none" stroke="currentColor" strokeWidth="2.4"><path d="M50 0v14M50 14 14 32h72L50 14Z" strokeLinejoin="round" /></svg><img src={`/demo/${s}.webp`} alt="" className="w-full drop-shadow-[0_18px_18px_rgb(20_22_27/.18)]" />
      </span>))}</div></div>
  );
}
export default async function Landing() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <div>
      <header className="flex h-20 items-center justify-between px-5 sm:px-10"><span className="display text-[1.75rem]">DigiRobe</span><nav className="flex items-center gap-1"><LinkButton href="/signin" look="quiet">Sign in</LinkButton><LinkButton href="/signup" look="line" className="max-xs:hidden">Create account</LinkButton></nav></header>
      <main>
        <section className="px-5 pt-8 text-center sm:px-10 sm:pt-12">
          <h1 className="display rise mx-auto max-w-[13ch] text-[clamp(3rem,9vw,7.25rem)] leading-[0.94]">Everything you own, <em>ready to wear</em></h1>
          <p className="rise mx-auto mt-8 max-w-[46ch] text-[17px] text-soft [animation-delay:.08s]">Put your wardrobe online, build outfits on a canvas, plan your week, and get styling ideas made only from your own clothes.</p>
          <div className="rise mt-8 flex flex-wrap justify-center gap-3 [animation-delay:.16s]"><LinkButton href="/signup" size="lg">Start your wardrobe</LinkButton>{env.demoOn && <DemoButton look="line">Try the demo</DemoButton>}</div>
        </section>
        <section aria-hidden className="mt-12 sm:mt-16">
          <div className="grid gap-9 sm:hidden">{[0, 3, 6].map((i) => <Rail key={i} pieces={RAIL.slice(i, i + 3)} from={i} piece="w-[34.8%] -mx-[1.25%]" />)}</div>
          <div className="hidden gap-10 sm:grid lg:hidden"><Rail pieces={RAIL.slice(0, 5)} from={0} piece="w-[23%] -mx-[1.9%]" /><Rail pieces={RAIL.slice(5)} from={5} piece="w-[23%] -mx-[1.9%]" /></div>
          <div className="hidden lg:block"><Rail pieces={RAIL} from={0} piece="w-[12.3%] -mx-[.72%]" /></div>
        </section>
        <section className="mx-auto mt-24 grid max-w-6xl gap-x-16 gap-y-10 px-5 sm:grid-cols-2 sm:px-10">{POINTS.map(([h, b]) => <div key={h}><h2 className="display stitch inline-block pb-2 text-[1.75rem]">{h}</h2><p className="mt-3 max-w-[46ch] text-soft">{b}</p></div>)}</section>
        <section className="mx-auto mt-24 max-w-6xl px-5 sm:px-10"><div className="grid gap-5 sm:grid-cols-3">{LOOKS.map((l) => <figure key={l.name}><div className="relative aspect-4/5 overflow-hidden rounded-md" style={{ background: l.ground }}>{autoLayout(l.p.map(([id, subtype]) => ({ id, subtype }))).map((q) => <img key={q.itemId} src={`/demo/${q.itemId}.webp`} alt="" loading="lazy" className="absolute drop-shadow-lg" style={{ left: `${q.x * 100}%`, top: `${q.y * 100}%`, width: `${q.w * 100}%`, zIndex: q.z, transform: "translate(-50%,-50%)" }} />)}</div><figcaption className="mt-3 font-medium">{l.name}</figcaption></figure>)}</div></section>
        <section className="px-5 py-28 text-center"><p className="display mx-auto max-w-[18ch] text-[clamp(2.2rem,5vw,3.6rem)]">Your best outfit is probably already in there</p><div className="mt-8"><LinkButton href="/signup" size="lg">Start your wardrobe</LinkButton></div></section>
      </main>
      <footer className="flex flex-wrap justify-between gap-3 border-t border-line px-5 py-7 text-[13px] text-faint sm:px-10"><span className="flex gap-4"><span>DigiRobe</span><Link className="underline underline-offset-2" href="/privacy">Privacy</Link><Link className="underline underline-offset-2" href="/support">Support</Link></span><span>Pictures are illustrations made for this demo. Forecasts by <Link className="underline underline-offset-2" href="https://open-meteo.com/">Open-Meteo</Link>.</span></footer>
    </div>
  );
}
