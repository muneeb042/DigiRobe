"use client";
import { Button, Empty, Hanger } from "@/components/ui";
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return <Empty art={<Hanger />} title="This page did not load" action={<Button onClick={reset}>Try again</Button>}>Your wardrobe is safe. It is usually a short interruption.</Empty>;
}
