import { json } from "../../_shared/api.js";

export async function onRequestGet({ env }) {
  return json({ googleClientId: env.GOOGLE_CLIENT_ID || "" });
}
