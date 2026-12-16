import { json, readJson, requireGoogleUser, safeError } from "../../_shared/api.js";

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return safeError("A IA ainda não foi configurada no servidor.", 503);
  const auth = await requireGoogleUser(request, env);
  if (auth.error) return auth.error;
  const body = await readJson(request);
  const raw = Array.isArray(body?.messages) ? body.messages : [{ role: "user", parts: [{ text: body?.message || "" }] }];
  const contents = raw.slice(-12).map(item => ({
    role: item.role === "model" ? "model" : "user",
    parts: [{ text: String(item.parts?.[0]?.text || item.text || "").slice(0, 8000) }]
  })).filter(item => item.parts[0].text.trim());
  if (!contents.length) return safeError("Escreva uma mensagem primeiro.", 400);
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash:generateContent", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({ contents, generationConfig: { temperature: 0.7, maxOutputTokens: 1200 } })
  });
  const data = await response.json();
  if (!response.ok) return safeError(data.error?.message || "A IA não respondeu. Verifique a configuração da chave Gemini.", response.status);
  const answer = data.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim();
  return answer ? json({ answer }) : safeError("A IA não retornou uma resposta de texto.", 502);
}
