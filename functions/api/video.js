import { json, readJson, requireGoogleUser, safeError } from "../../_shared/api.js";

export async function onRequestPost({ request, env }) {
  if (!env.GEMINI_API_KEY) return safeError("A geração de vídeos ainda não foi configurada no servidor.", 503);
  const auth = await requireGoogleUser(request, env);
  if (auth.error) return auth.error;
  const body = await readJson(request);
  const prompt = String(body?.prompt || "").trim().slice(0, 3000);
  if (!prompt) return safeError("Descreva o vídeo que deseja criar.", 400);
  const model = env.GEMINI_VIDEO_MODEL || "gemini-omni-1.2-flash";
  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions?key=" + encodeURIComponent(env.GEMINI_API_KEY), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model,
      input: prompt,
      response_format: { type: "video", resolution: "720p", delivery: "uri" }
    })
  });
  const data = await response.json();
  if (!response.ok) return safeError(data.error?.message || "O serviço de vídeo não está disponível para esta chave ou conta.", response.status);
  const video = data.output_video || data.outputs?.find?.(item => item.type === "video");
  if (video?.uri) return json({ videoUrl: video.uri, message: "Vídeo gerado. Abra o link para visualizar." });
  if (video?.data) return json({ videoData: video.data, mimeType: video.mime_type || "video/mp4" });
  return json({ status: data.status || "processing", message: "A solicitação foi recebida pelo provedor.", interactionId: data.id || null }, 202);
}
