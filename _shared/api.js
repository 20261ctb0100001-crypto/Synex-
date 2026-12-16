export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}

export async function requireGoogleUser(request, env) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token || !env.GOOGLE_CLIENT_ID) {
    return { error: json({ error: "Entre com sua conta Google para continuar." }, 401) };
  }
  const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(token));
  if (!response.ok) return { error: json({ error: "Sua sessão Google expirou. Entre novamente." }, 401) };
  const claims = await response.json();
  if (claims.aud !== env.GOOGLE_CLIENT_ID || claims.email_verified !== "true") {
    return { error: json({ error: "Não foi possível validar sua conta Google." }, 401) };
  }
  return { user: { email: claims.email, name: claims.name || claims.given_name || "Usuário" } };
}

export function safeError(message, status = 500) {
  return json({ error: message }, status);
}
