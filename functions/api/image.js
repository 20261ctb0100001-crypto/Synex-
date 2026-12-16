import { json, readJson, requireGoogleUser, safeError } from "../../_shared/api.js";

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return safeError("A geração de imagens ainda não foi configurada no servidor.", 503);
  const auth = await requireGoogleUser(request, env);
  if (auth.error) return auth.error;
  const body = await readJson(request);
  const prompt = String(body?.prompt || "").trim().slice(0, 3000);
  if (!prompt) return safeError("Descreva a imagem que deseja criar.", 400);
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ["TEXT", "IMAGE"], imageConfig: { aspectRatio: "1:1" } }
    })
  });
  const data = await response.json();
  if (!response.ok) return safeError(data.error?.message || "Não foi possível gerar a imagem.", response.status);
  const parts = data.candidates?.[0]?.content?.parts || [];
  const image = parts.find(p => p.inlineData?.data);
  const note = parts.filter(p => p.text).map(p => p.text).join(" ");
  if (!image) return safeError(note || "O modelo não retornou uma imagem.", 502);
  return json({ image: image.inlineData.data, mimeType: image.inlineData.mimeType || "image/png", note });
}
