import Link from "next/link";
export default function NotFound() {
  return <main className="grid min-h-dvh place-items-center px-6 text-center"><div><h1 className="display text-5xl">Nothing hanging here</h1><p className="mt-3 text-soft">That page does not exist, or it was taken down.</p><Link href="/dashboard" className="mt-6 inline-block font-medium text-chalk underline underline-offset-4">Back to your wardrobe</Link></div></main>;
}
