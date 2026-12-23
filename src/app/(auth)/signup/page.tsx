import { AuthForm } from "@/components/auth-form";
import { env } from "@/server/env";
export const metadata = { title: "Create an account" };
export const dynamic = "force-dynamic";
export default function Page() { return <AuthForm mode="signup" demo={env.demoOn} />; }
