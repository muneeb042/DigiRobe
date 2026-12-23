import type { Metadata, Viewport } from "next";
import { UiProvider } from "@/components/ui";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "DigiRobe: your wardrobe, worn better", template: "%s | DigiRobe" },
  description: "Photograph your clothes, build outfits on a canvas, plan your week, and get styling ideas that only use what you own.",
};
export const viewport: Viewport = { themeColor: "#eaedee", width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><UiProvider>{children}</UiProvider></body></html>;
}
