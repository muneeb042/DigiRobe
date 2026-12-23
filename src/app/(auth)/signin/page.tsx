import { AuthForm } from "@/components/auth-form";
import { env } from "@/server/env";
export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthForm mode="signin" demo={env.demoOn} />; }
