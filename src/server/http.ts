import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser, type SessionUser } from "./auth";
import { AppError } from "./errors";

type Ctx<P> = { req: NextRequest; params: P; user: SessionUser };
type PublicCtx<P> = Omit<Ctx<P>, "user">;
type RouteArg = { params: Promise<Record<string, string>> };

/** State-changing requests must come from this site: browsers say so in Sec-Fetch-Site, older ones in Origin. Cookies are SameSite=Lax as well. */
function checkOrigin(req: NextRequest) {
  if (req.method === "GET" || req.method === "HEAD") return;
  // A bearer token is never sent by a browser on its own, and it switches cookies off (see auth.ts).
  if (req.headers.get("authorization")?.startsWith("Bearer ")) return;
  const site = req.headers.get("sec-fetch-site");
  if (site === "same-origin") return;
  if (site) throw new AppError(403, "This request did not come from the app.");
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!origin || !host || !URL.canParse(origin) || new URL(origin).host !== host) throw new AppError(403, "This request did not come from the app.");
}

function toResponse(e: unknown) {
  if (e instanceof AppError) return NextResponse.json({ error: e.message, fields: e.fields }, { status: e.status });
  if (e instanceof z.ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of e.issues) fields[issue.path.join(".") || "form"] ??= issue.message;
    return NextResponse.json({ error: Object.values(fields)[0] ?? "Please check the form.", fields }, { status: 422 });
  }
  if (e instanceof SyntaxError) return NextResponse.json({ error: "The request could not be read." }, { status: 400 });
  // A failed query carries its values, which can be personal, so only the underlying reason is logged.
  const cause = e instanceof Error && e.cause instanceof Error ? e.cause : e;
  console.error("[api]", cause instanceof Error ? (cause.stack ?? cause.message) : cause);
  return NextResponse.json({ error: "Something went wrong on our side. Nothing was changed; please try again." }, { status: 500 });
}
const respond = (out: unknown) => (out instanceof Response ? out : NextResponse.json(out ?? { ok: true }));

/** A signed-in endpoint: session check, origin check, and one place that turns errors into answers. */
export function route<P extends Record<string, string> = Record<string, string>>(fn: (c: Ctx<P>) => Promise<unknown>) {
  return async (req: NextRequest, arg: RouteArg) => {
    try {
      checkOrigin(req);
      return respond(await fn({ req, params: (await arg.params) as P, user: await requireUser() }));
    } catch (e) { return toResponse(e); }
  };
}
export function publicRoute<P extends Record<string, string> = Record<string, string>>(fn: (c: PublicCtx<P>) => Promise<unknown>) {
  return async (req: NextRequest, arg: RouteArg) => {
    try {
      checkOrigin(req);
      return respond(await fn({ req, params: (await arg.params) as P }));
    } catch (e) { return toResponse(e); }
  };
}
/**
 * Starting a session from the app. There is no session yet and no cookie is read or
 * set, so there is nothing another site could borrow and no origin to check.
 */
export function appRoute(fn: (c: { req: NextRequest }) => Promise<unknown>) {
  return async (req: NextRequest) => {
    try { return respond(await fn({ req })); } catch (e) { return toResponse(e); }
  };
}
export async function body<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.infer<S>> {
  return schema.parse(await req.json());
}
export const uuid = (v: string) => {
  if (!z.uuid().safeParse(v).success) throw new AppError(404, "That could not be found.");
  return v;
};
export const clientIp = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
