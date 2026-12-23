import { Contact, PlainPage } from "@/components/plain-page";
export const metadata = { title: "Privacy policy" };
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <PlainPage title="Privacy policy" sub="For the DigiRobe website and iPhone app. Last changed on 23 December 2026.">
      <section><h2>In short</h2><p>DigiRobe keeps what you put into it so that it can show it back to you. There are no adverts, nothing is sold, and nobody follows you across other apps or websites. You can take a copy of your data or delete all of it from inside the app at any time.</p></section>
      <section><h2>What is collected, and why</h2><ul>
        <li><b>Your name, email address and password,</b> to give you an account. The password is stored only in a scrambled form that cannot be read back.</li>
        <li><b>Photos of clothes and what you write about them,</b> such as type, colour, brand, size and price, to build your closet. Location details inside a photo are removed when it is saved.</li>
        <li><b>Outfits, calendar, wishlist, inspiration boards, style preferences and messages to the stylist,</b> to run those features and to shape later suggestions.</li>
        <li><b>Your city and its coordinates,</b> only if you set them, to show the weather. If you let the iPhone app find your location, it is rounded to about a kilometre before it leaves the phone, and it is read once, not followed.</li>
        <li><b>Your internet address,</b> for a short time, to stop repeated sign-in attempts and misuse. The companies that host DigiRobe also keep ordinary technical logs for a limited time.</li>
      </ul></section>
      <section><h2>What stays on your iPhone</h2><p>The app removes photo backgrounds and guesses the kind of garment on the phone itself. It keeps a copy of your closet so that you can look at it offline, and that copy is erased when you sign out or delete your account. Reminders are set on the phone.</p></section>
      <section><h2>Who else handles it</h2><ul>
        <li><b>Supabase</b> stores the database and photos, in Mumbai, India. <b>Vercel</b> runs the website and the service behind the app.</li>
        <li><b>Open-Meteo</b> receives the coordinates of your city, or the place name you search for, to answer with a forecast. It does not receive your name or account.</li>
        <li><b>Anthropic,</b> which makes the Claude AI model, is used only while the AI stylist is switched on for DigiRobe. It then receives your message, a list of your clothes, your style preferences and recent outfits when you ask the stylist something, and the photo of a new piece so that it can fill in the details. It does not receive your name or email address. The iPhone app asks for your permission before anything is sent, and you can change your answer in Account. Without it, DigiRobe’s own rules answer you.</li>
        <li><b>remove.bg</b> may remove photo backgrounds on the website when that service is switched on. The iPhone app never uses it.</li>
      </ul><p>These companies process the data to provide the service, and are expected to protect it to the standard described here. Nothing is shared with advertisers or data brokers.</p></section>
      <section><h2>How long it is kept, and how to delete it</h2><p>Your data is kept until you delete it. Open Account and choose Delete account: your closet, photos, outfits, calendar, conversations and sign-in are erased straight away and cannot be brought back. Sample wardrobes are erased after about two days. Account also has a button that gives you a copy of everything.</p><p>To take back a permission, turn off the AI stylist in Account, or turn off the camera, location or notifications in your phone’s Settings.</p></section>
      <section><h2>Children</h2><p>DigiRobe is not made for children under 13, and does not knowingly collect their data.</p></section>
      <section><h2>Changes and questions</h2><p>If this policy changes, the new version appears here with its date. DigiRobe is run by the developer named on its App Store page. For questions, or to ask for your data to be corrected or erased, write to <Contact />.</p></section>
    </PlainPage>
  );
}
