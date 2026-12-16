import { json, readJson, requireGoogleUser, safeError } from "../../_shared/api.js";

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return safeError("A geração de imagens ainda não foi configurada no servidor.", 503);
  const auth = await requireGoogleUser(request, env);
  if (auth.error) return auth.error;
  const body = await readJson(request);
  const prompt = String(body?.prompt || "").trim().slice(0, 3000);
  if (!prompt) return safeError("Descreva a imagem que deseja criar.", 400);
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      model: "gemini-3.1-flash-image",
      input: "Gere uma imagem com base nesta descrição: " + prompt
    })
  });
  const data = await response.json();
  if (!response.ok) return safeError(data.error?.message || "Não foi possível gerar a imagem.", response.status);
  const image = data.output_image || data.steps?.flatMap(s => s.content || []).find(c => c.type === "image");
  const note = data.output_text || "";
  if (!image?.data) return safeError(note || "O modelo não retornou uma imagem.", 502);
  return json({ image: image.data, mimeType: image.mime_type || "image/png", note });
}
