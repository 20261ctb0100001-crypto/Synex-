import { json, readJson, requireGoogleUser, safeError } from "../../_shared/api.js";

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return safeError("A IA ainda não foi configurada no servidor.", 503);
  const auth = await requireGoogleUser(request, env);
  if (auth.error) return auth.error;
  const body = await readJson(request);
  const raw = Array.isArray(body?.messages) ? body.messages : [{ role: "user", text: body?.message || "" }];
  const transcript = raw.slice(-12).map(item =>
    (item.role === "model" || item.role === "assistant" ? "SYNEX" : "Usuário") + ": " +
    String(item.parts?.[0]?.text || item.text || "").slice(0, 6000)
  ).join("\n\n");
  if (!transcript.trim()) return safeError("Escreva uma mensagem primeiro.", 400);
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      model: "gemini-3.8-flash",
      input: "Você é a SYNEX, uma assistente útil, clara e educada. Responda em português brasileiro quando o usuário escrever em português. Continue a conversa com base no histórico abaixo.\n\n" + transcript
    })
  });
  const data = await response.json();
  if (!response.ok) return safeError(data.error?.message || "A IA não respondeu. Verifique a configuração da chave Gemini.", response.status);
  const answer = data.output_text || data.steps?.flatMap(s => s.content || []).filter(c => c.type === "text").map(c => c.text).join("\n").trim();
  return answer ? json({ answer }) : safeError("A IA não retornou uma resposta de texto.", 502);
}
