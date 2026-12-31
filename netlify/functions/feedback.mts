import { createHash, timingSafeEqual } from "node:crypto";
import { desc } from "drizzle-orm";
import { drizzle } from "drizzle-orm/netlify-db";
import { feedback } from "../../db/schema.ts";

export const config = { path: ["/feedback", "/feedback/", "/api/feedback"] };

const privateHeaders = { "Cache-Control": "private, no-store" };
const digest = (value: string) => createHash("sha256").update(value).digest();
const entities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };
const escape = (value: string) => value.replace(/[&<>]/g, char => entities[char]);

function page(content: string, status = 200) {
  return new Response(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Private feedback</title>
<style>
body{font:1rem system-ui;background:#160d30;color:#fff;margin:2rem auto;padding:0 1rem;max-width:42rem}
article,form{background:#2b1c4d;border-radius:1rem;padding:1rem;margin:1rem 0;overflow-wrap:anywhere}
article p{white-space:pre-wrap}input,button{font:inherit;padding:.6rem;margin:.4rem 0}label{display:block}
</style><main><h1>Private feedback</h1>${content}</main></html>`, {
    status,
    headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      "X-Robots-Tag": "noindex", "X-Content-Type-Options": "nosniff" },
  });
}

const login = '<form method="post"><label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" maxlength="256" required> <button>Open feedback</button></form>';

export default async function handler(request: Request) {
  const url = new URL(request.url);
  if (url.pathname === "/api/feedback") {
    if (request.method !== "POST") return new Response(null, { status: 405 });
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    if (!name || name.length > 80 || !message || message.length > 2000 ||
        typeof body?.id !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id)) {
      return new Response(null, { status: 400 });
    }
    await drizzle().insert(feedback).values({ id: body.id, name, message }).onConflictDoNothing();
    return new Response(null, { status: 204 });
  }

  if (request.method === "GET") return page(login);
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const password = Netlify.env.get("FEEDBACK_ADMIN_PASSWORD");
  if (!password) return page("<p>Feedback access is unavailable.</p>", 503);
  const fields = await request.formData().catch(() => null);
  const submitted = fields?.get("password");
  if (typeof submitted !== "string" || submitted.length > 256 ||
      !timingSafeEqual(digest(password), digest(submitted))) {
    return page('<p role="alert">Incorrect password.</p>' + login, 403);
  }

  const entries = await drizzle().select().from(feedback).orderBy(desc(feedback.createdAt));
  return page(entries.map(({ name, message }) =>
    `<article><strong>${escape(name)}</strong><p>${escape(message)}</p></article>`
  ).join("") || "<p>No feedback yet.</p>");
}
