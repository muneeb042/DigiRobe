import { Contact, PlainPage } from "@/components/plain-page";
export const metadata = { title: "Support" };
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <PlainPage title="Support" sub="Help with the DigiRobe website and iPhone app.">
      <section><h2>Get in touch</h2><p>Write to <Contact />. Say which device you use and what you were doing, and leave out your password.</p></section>
      <section><h2>The background did not come off properly</h2><p>Lay the piece flat or hang it against a plain surface of a different colour, in daylight, with the whole garment in the picture. You can also keep the original photo with the Remove background switch.</p></section>
      <section><h2>The stylist says it needs more pieces</h2><p>A complete outfit needs a top, a bottom and shoes, or a dress and shoes. Pieces marked as in the laundry or archived are left out.</p></section>
      <section><h2>The weather looks wrong</h2><p>Set your city in My Style. Until then, DigiRobe shows a seasonal estimate, marked with ~.</p></section>
      <section><h2>I forgot my password</h2><p>There is no reset by email yet. Get in touch from the address on your account and we will help.</p></section>
      <section><h2>I want to delete my account</h2><p>Open Account, then choose Delete account. Everything is erased straight away.</p></section>
      <section><h2>Privacy</h2><p>Read the <a href="/privacy">privacy policy</a>.</p></section>
    </PlainPage>
  );
}
