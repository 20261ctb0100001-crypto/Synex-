import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, "..");
function loadLocalEnv() {
  try {
    const envText = fs.readFileSync(path.join(here, ".env"), "utf8");
    for (const line of envText.split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (!match || process.env[match[1]]) continue;
      process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
    }
  } catch {}
}
loadLocalEnv();
const PORT = Number(process.env.PORT || 8787);
let tvSocket = null, pointerSocket = null, tvIp = null, tvBrand = null, tvState = "disconnected", lgRequestId = 0, volumeRepeatTimer = null, volumeRepeatCommand = null;

const samsungKeys = { power:"KEY_POWER", power_off:"KEY_POWER", play_pause:"KEY_PLAY", volume_up:"KEY_VOLUP", volume_down:"KEY_VOLDOWN", mute:"KEY_MUTE", channel_up:"KEY_CHUP", channel_down:"KEY_CHDOWN", back:"KEY_RETURN", home:"KEY_HOME", up:"KEY_UP", down:"KEY_DOWN", left:"KEY_LEFT", right:"KEY_RIGHT", enter:"KEY_ENTER", input:"KEY_SOURCE", guide:"KEY_GUIDE", list:"KEY_CH_LIST", settings:"KEY_MENU", info:"KEY_INFO", netflix:"KEY_NETFLIX", youtube:"KEY_YOUTUBE", "prime video":"KEY_AMAZON" };
const lgButtons = { back:"BACK", home:"HOME", up:"UP", down:"DOWN", left:"LEFT", right:"RIGHT", enter:"ENTER", input:"INPUT", guide:"GUIDE", list:"LIST", settings:"SETTINGS", channel_up:"CHANNELUP", channel_down:"CHANNELDOWN", mute:"MUTE", info:"INFO" };

function json(res, code, data) {
  res.writeHead(code, { "Content-Type":"application/json; charset=utf-8", "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"Content-Type", "Access-Control-Allow-Methods":"GET,POST,OPTIONS" });
  res.end(JSON.stringify(data));
}
function sendSamsung(key) {
  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("TV não conectada.");
  tvSocket.send(JSON.stringify({ method:"ms.remote.control", params:{ Cmd:"Click", DataOfCmd:key, Option:"false", TypeOfRemote:"SendRemoteKey" } }));
}
function sendLG(uri, payload = {}) {
  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("TV não conectada.");
  tvSocket.send(JSON.stringify({ id:String(++lgRequestId), type:"request", uri, payload }));
}
function closeLGSockets() {
  for (const socket of [pointerSocket, tvSocket]) { try { socket?.close(); } catch {} }
  pointerSocket = null; tvSocket = null;
}
function lgRequest(uri, payload = {}, timeoutMs = 7000) {
  return new Promise((resolve, reject) => {
    if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) return reject(new Error("Conexão SSAP da LG indisponível."));
    const id = "synex_" + (++lgRequestId);
    const timer = setTimeout(() => { pendingLG.delete(id); reject(new Error("A LG não respondeu ao comando: " + uri)); }, timeoutMs);
    pendingLG.set(id, { resolve, reject, timer });
    tvSocket.send(JSON.stringify({ id, type:"request", uri, payload }));
  });
}
const pendingLG = new Map();
function openLGPointer(socketPath, ip, secure) {
  return new Promise((resolve, reject) => {
    const url = /^wss?:\/\//i.test(socketPath) ? socketPath : (secure ? `wss://${ip}:3001` : `ws://${ip}:3000`) + socketPath;
    const options = secure ? { rejectUnauthorized:false, handshakeTimeout:7000 } : { handshakeTimeout:7000 };
    const ws = new WebSocket(url, options);
    const timer = setTimeout(() => { ws.terminate(); reject(new Error("Tempo esgotado ao abrir o canal de botões LG.")); }, 8000);
    ws.once("open", () => { clearTimeout(timer); pointerSocket = ws; resolve(); });
    ws.once("error", err => { clearTimeout(timer); reject(err); });
    ws.on("close", () => { if (pointerSocket === ws) pointerSocket = null; });
  });
}
function lgRegister(ip, secure = false) {
  const url = secure ? `wss://${ip}:3001` : `ws://${ip}:3000`;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, secure ? { rejectUnauthorized:false, handshakeTimeout:7000 } : { handshakeTimeout:7000 });
    let settled = false, registered = false;
    const timer = setTimeout(() => { if (!settled) { settled = true; ws.terminate(); reject(new Error("Tempo esgotado no pareamento LG.")); } }, 12000);
    ws.on("open", () => {
      const permissions = ["LAUNCH","LAUNCH_WEBAPP","CONTROL_AUDIO","CONTROL_POWER","CONTROL_INPUT_MEDIA_PLAYBACK","CONTROL_INPUT_TV","CONTROL_MOUSE_AND_KEYBOARD","READ_RUNNING_APPS"];
      const payload = { forcePairing:false, pairingType:"PROMPT", manifest:{ manifestVersion:1, appVersion:"1.1", permissions } };
      ws.send(JSON.stringify({ type:"register", id:"register_0", payload }));
    });
    ws.on("message", async raw => {
      let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
      if (msg.type === "registered" && !registered) {
        registered = true; tvSocket = ws; tvBrand = "lg"; tvState = "connected";
        try {
          const response = await lgRequest("ssap://com.webos.service.networkinput/getPointerInputSocket");
          const socketPath = response?.payload?.socketPath;
          if (!socketPath) throw new Error("A LG não forneceu o canal de controle remoto.");
          await openLGPointer(socketPath, ip, secure);
          settled = true; clearTimeout(timer);
          resolve({ connected:true, brand:"lg", message:"LG pareada e canal de botões aberto." });
        } catch (err) {
          settled = true; clearTimeout(timer); tvState = "disconnected";
          try { ws.close(); } catch {}
          reject(new Error("Pareou, mas não abriu o canal de controle da LG: " + err.message));
        }
        return;
      }
      if ((msg.type === "response" || msg.type === "error") && msg.id && pendingLG.has(msg.id)) {
        const pending = pendingLG.get(msg.id); pendingLG.delete(msg.id); clearTimeout(pending.timer);
        if (msg.type === "error" || msg.error) pending.reject(new Error(msg.error || msg.payload?.message || "A LG recusou a solicitação SSAP."));
        else pending.resolve(msg);
      }
      if (msg.type === "error" && !registered && !settled) {
        settled = true; clearTimeout(timer); reject(new Error(msg.error || "A TV LG recusou o pareamento."));
      }
    });
    ws.on("error", err => { if (!settled) { settled = true; clearTimeout(timer); reject(err); } });
    ws.on("close", () => {
      if (tvSocket === ws) { tvSocket = null; tvState = "disconnected"; }
      if (pointerSocket) { try { pointerSocket.close(); } catch {} pointerSocket = null; }
    });
  });
}
function connectSamsung(ip) {
  const name = Buffer.from("SYNEX TV").toString("base64");
  const url = `wss://${ip}:8002/api/v2/channels/samsung.remote.control?name=${encodeURIComponent(name)}`;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { rejectUnauthorized:false, handshakeTimeout:7000 });
    let settled = false;
    const timer = setTimeout(() => { if (!settled && ws.readyState !== WebSocket.OPEN) { settled = true; ws.terminate(); reject(new Error("Tempo esgotado na conexão Samsung.")); } }, 8000);
    ws.on("open", () => { if (settled) return; settled = true; clearTimeout(timer); tvSocket = ws; tvBrand = "samsung"; tvState = "connected"; resolve({ connected:true, brand:"samsung", message:"Conexão WebSocket aberta. Se a Samsung pedir autorização, selecione Permitir." }); });
    ws.on("message", raw => { if (raw.toString().includes("ms.channel.unauthorized")) tvState = "authorization_required"; });
    ws.on("close", () => { if (tvSocket === ws) { tvSocket = null; tvState = "disconnected"; } });
    ws.on("error", err => { if (!settled) { settled = true; clearTimeout(timer); reject(err); } });
  });
}
async function connectTV(ip, requestedBrand = "auto") {
  if (!/^(?:[0-9]{1,3}\.){3}[0-9]{1,3}$/.test(ip) || ip.split(".").some(n => Number(n) > 255)) throw new Error("Informe um endereço IPv4 válido da TV.");
  closeLGSockets();
  tvIp = ip; tvState = "connecting"; tvBrand = null;
  const brand = ["auto","lg","samsung"].includes(requestedBrand) ? requestedBrand : "auto";
  if (brand === "samsung") return connectSamsung(ip);
  if (brand === "lg") {
    try { return await lgRegister(ip, false); }
    catch { try { return await lgRegister(ip, true); } catch { tvState = "disconnected"; throw new Error("Não consegui conectar à LG. Confira o IP, a mesma rede Wi-Fi e se a TV é compatível com webOS."); } }
  }
  try { return await connectSamsung(ip); }
  catch {
    try { return await lgRegister(ip, false); }
    catch { try { return await lgRegister(ip, true); } catch { tvState = "disconnected"; throw new Error("Não identifiquei a TV. Confira o IP, a mesma rede Wi-Fi e tente selecionar LG ou Samsung manualmente."); } }
  }
}
function sendCommand(command, app, query) {
  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("Conecte a TV antes de enviar comandos.");
  if (tvBrand === "samsung") {
    if (command === "open_app") {
      const a = String(app || "").toLowerCase(), key = a.includes("netflix") ? samsungKeys.netflix : a.includes("youtube") ? samsungKeys.youtube : a.includes("prime") ? samsungKeys["prime video"] : null;
      if (!key) throw new Error("Aplicativo não suportado nesta versão."); return sendSamsung(key);
    }
    const key = samsungKeys[command]; if (!key) throw new Error("Comando não reconhecido."); return sendSamsung(key);
  }
  if (tvBrand === "lg") {
    if (command === "open_app") {
      const a = String(app || "").toLowerCase(), id = a.includes("netflix") ? "netflix" : a.includes("youtube") ? "youtube.leanback.v4" : a.includes("prime") ? "amazon" : a.includes("disney") ? "com.disney.disneyplus-prod" : a.includes("globoplay") ? "com.globo.globotv" : a.includes("channels") ? "luna" : null;
      if (!id) throw new Error("Aplicativo não suportado nesta versão.");
      if (a.includes("youtube") && query) return sendLG("ssap://system.launcher/launch", { id, params:{ contentTarget:"https://www.youtube.com/results?search_query=" + encodeURIComponent(String(query).slice(0,180)) } });
      return sendLG("ssap://system.launcher/launch", { id });
    }
    if (command === "power" || command === "power_off") return sendLG("ssap://system/turnOff");
    if (command === "volume_up") return sendLG("ssap://audio/volumeUp");
    if (command === "volume_down") return sendLG("ssap://audio/volumeDown");
    if (command === "play_pause") return sendLG("ssap://media.controls/togglePlay");
    if (lgButtons[command]) { if (!pointerSocket || pointerSocket.readyState !== WebSocket.OPEN) throw new Error("Canal de botões da LG não está conectado. Faça o pareamento novamente."); pointerSocket.send("type:button\nname:" + lgButtons[command] + "\n\n"); return; }
    throw new Error("Comando não reconhecido.");
  }
  throw new Error("Marca da TV não identificada.");
}

async function findLatestYouTubeVideo(query) {
  const cleanQuery = String(query || "").trim().slice(0, 120);
  if (!cleanQuery) throw new Error("Informe o nome do canal ou criador.");
  const searchUrl = "https://www.youtube.com/results?search_query=" + encodeURIComponent(cleanQuery) + "&sp=CAASAhAB";
  const response = await fetch(searchUrl, {
    headers: {
      "User-Agent":"Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/124.0 Safari/537.36",
      "Accept-Language":"pt-BR,pt;q=0.9,en;q=0.8"
    },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("O YouTube não respondeu à pesquisa agora.");
  const page = await response.text();
  const match = /"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"/.exec(page);
  if (!match) throw new Error("Não encontrei vídeos recentes para essa pesquisa. Tente falar o nome do canal.");
  const snippet = page.slice(match.index, match.index + 12000);
  const titleMatch = /"title":\{"runs":\[\{"text":"((?:\\.|[^"\\])*)"/.exec(snippet);
  let title = "vídeo encontrado";
  if (titleMatch) { try { title = JSON.parse('"' + titleMatch[1] + '"'); } catch {} }
  return { videoId:match[1], title };
}

async function askSynexAI(command) {
  const token = process.env.SYNEX_TV_BRIDGE_TOKEN;
  if (!token) throw new Error("Falta configurar a chave de conexão da IA no arquivo synex-tv/bridge/.env.");
  const response = await fetch("https://synex-sync-core.base44.app/functions/synexTvCommand", {
    method: "POST",
    headers: { "Content-Type":"application/json", "X-Synex-Bridge-Token":token },
    body: JSON.stringify({ command:String(command || "").trim().slice(0, 400) }),
    signal: AbortSignal.timeout(35000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "A IA SYNEX não respondeu.");
  return data;
}

async function askSynexVision(goal, image) {
  const token = process.env.SYNEX_TV_BRIDGE_TOKEN;
  if (!token) throw new Error("Falta configurar a chave da IA no arquivo .env do Termux.");
  const response = await fetch("https://synex-sync-core.base44.app/functions/synexTvVision", {
    method:"POST",
    headers:{ "Content-Type":"application/json", "X-Synex-Bridge-Token":token },
    body:JSON.stringify({ goal:String(goal || "").trim().slice(0, 240), image:String(image || "") }),
    signal:AbortSignal.timeout(45000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "A IA não conseguiu analisar a tela.");
  return data;
}

async function executeAICommand(info) {
  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("Conecte a TV antes de enviar comandos.");
  if (info.action === "unknown") return { connected:true, success:false, message:info.reply || "Não entendi o pedido." };
  if (info.action === "volume_set") {
    if (tvBrand !== "lg") throw new Error("O ajuste de volume para um número exato está disponível nesta versão para TVs LG.");
    await lgRequest("ssap://audio/setVolume", { volume:info.level });
    return { connected:true, success:true, message:info.reply || "Volume ajustado para " + info.level + "." };
  }
  if (info.action === "play_latest_youtube") {
    if (tvBrand !== "lg") {
      sendCommand("open_app", "YouTube", info.query);
      return { connected:true, success:true, message:"Abri o YouTube. Nesta TV, faça a busca pelo canal " + info.query + " e escolha o vídeo mais recente." };
    }
    const video = await findLatestYouTubeVideo(info.query);
    await lgRequest("ssap://system.launcher/launch", {
      id:"youtube.leanback.v4",
      params:{ contentTarget:"https://www.youtube.com/watch?v=" + video.videoId }
    }, 10000);
    return { connected:true, success:true, title:video.title, message:"Encontrei " + video.title + ". " + (info.reply || "Enviando para reprodução.") };
  }
  sendCommand(info.action, info.app || null, info.query || null);
  let message = info.reply || "Comando enviado à TV.";
  if (info.action === "open_app" && info.app === "YouTube" && info.query && tvBrand !== "lg") {
    message = "Abri o YouTube. Pesquise por " + info.query + " na televisão.";
  }
  if (info.action === "open_app" && info.app === "Netflix" && info.query) {
    message = "Abri a Netflix. Agora selecione o perfil e procure " + info.query + " na TV; a navegação interna ainda não é automatizada.";
  }
  return { connected:true, success:true, message };
}

const server = http.createServer((req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});
  if (req.url === "/api/status") return json(res, 200, { state:tvState, ip:tvIp, brand:tvBrand });
  if (req.method === "POST" && req.url === "/api/tv/ai-command") {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 3000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        const command = String(data.command || "").trim();
        if (!command || command.length > 400) throw new Error("Escreva um comando de até 400 caracteres.");
        const interpreted = await askSynexAI(command);
        const result = await executeAICommand(interpreted);
        return json(res, result.success ? 200 : 422, { ...result, action:interpreted.action, app:interpreted.app || null });
      } catch (err) {
        return json(res, 400, { connected:tvState === "connected", success:false, message:err.message || "Não consegui processar o comando com a IA." });
      }
    });
    return;
  }
  if (req.method === "POST" && req.url === "/api/tv/vision/step") {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1600000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        const goal = String(data.goal || "").trim();
        const image = String(data.image || "");
        if (!goal || goal.length > 240) throw new Error("Descreva um objetivo de até 240 caracteres.");
        if (!image.startsWith("data:image/jpeg;base64,") || image.length > 1300000) throw new Error("Imagem inválida ou muito grande. Tente novamente.");
        if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("Conecte a TV antes de ativar a visão.");
        const vision = await askSynexVision(goal, image);
        const allowed = new Set(["up", "down", "left", "right", "enter", "back", "wait", "done", "ask_user"]);
        if (!allowed.has(vision.action)) throw new Error("A IA retornou uma ação de navegação inválida.");
        let executed = false;
        if (["up", "down", "left", "right", "enter", "back"].includes(vision.action)) {
          sendCommand(vision.action, null, null);
          executed = true;
        }
        return json(res, 200, { connected:true, success:true, ...vision, executed });
      } catch (err) {
        return json(res, 400, { connected:tvState === "connected", success:false, message:err.message || "Falha na análise visual." });
      }
    });
    return;
  }
  if (req.method === "POST" && req.url === "/api/tv/youtube/latest") {
    let body = ""; req.on("data", chunk => body += chunk);
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("Conecte a TV antes de pedir um vídeo.");
        if (tvBrand !== "lg") throw new Error("A reprodução automática do vídeo mais recente está disponível nesta versão para TVs LG. Na Samsung, a SYNEX ainda só abre o YouTube.");
        const video = await findLatestYouTubeVideo(data.query);
        await lgRequest("ssap://system.launcher/launch", {
          id:"youtube.leanback.v4",
          params:{ contentTarget:"https://www.youtube.com/watch?v=" + video.videoId }
        }, 10000);
        return json(res, 200, { connected:true, success:true, brand:tvBrand, videoId:video.videoId, title:video.title, message:"Encontrei " + video.title + ". Enviando para reprodução." });
      } catch (err) { return json(res, 400, { connected:tvState === "connected", success:false, message:err.message || "Não consegui encontrar o vídeo." }); }
    });
    return;
  }
  if (req.method === "POST" && (req.url === "/api/tv/volume/start" || req.url === "/api/tv/volume/stop")) {
    let body = ""; req.on("data", chunk => body += chunk);
    req.on("end", () => {
      try {
        const data = JSON.parse(body || "{}");
        const command = String(data.command || "");
        if (!["volume_up", "volume_down"].includes(command)) throw new Error("Comando de volume inválido.");
        if (req.url.endsWith("/stop")) {
          if (volumeRepeatTimer) clearInterval(volumeRepeatTimer);
          volumeRepeatTimer = null; volumeRepeatCommand = null;
          return json(res, 200, { success:true, stopped:true });
        }
        if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("Conecte a TV antes de ajustar o volume.");
        if (volumeRepeatTimer) clearInterval(volumeRepeatTimer);
        volumeRepeatCommand = command;
        const repeat = () => {
          if (volumeRepeatCommand !== command || !tvSocket || tvSocket.readyState !== WebSocket.OPEN) {
            if (volumeRepeatTimer) clearInterval(volumeRepeatTimer);
            volumeRepeatTimer = null; volumeRepeatCommand = null; return;
          }
          try { sendCommand(command, null, null); } catch {
            if (volumeRepeatTimer) clearInterval(volumeRepeatTimer);
            volumeRepeatTimer = null; volumeRepeatCommand = null;
          }
        };
        repeat();
        volumeRepeatTimer = setInterval(repeat, 180);
        return json(res, 200, { success:true, repeating:true, command });
      } catch (err) { return json(res, 400, { success:false, message:err.message }); }
    });
    return;
  }
  if (req.method === "POST" && req.url === "/api/tv/volume/set") {
    let body = ""; req.on("data", chunk => body += chunk);
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        const level = Number(data.level);
        if (!Number.isInteger(level) || level < 0 || level > 100) throw new Error("Informe um volume entre 0 e 100.");
        if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("Conecte a TV antes de ajustar o volume.");
        if (tvBrand !== "lg") throw new Error("Ajustar para um número exato por voz está disponível nesta versão para TVs LG.");
        await lgRequest("ssap://audio/setVolume", { volume:level });
        return json(res, 200, { connected:true, success:true, brand:tvBrand, volume:level, message:"Volume ajustado para " + level + "." });
      } catch (err) { return json(res, 400, { connected:tvState === "connected", success:false, message:err.message }); }
    });
    return;
  }
  if (req.method === "POST" && (req.url === "/api/tv/connect" || req.url === "/api/tv/command")) {
    let body = ""; req.on("data", chunk => body += chunk);
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        if (req.url === "/api/tv/connect") {
          const result = await connectTV(String(data.ip || "").trim(), String(data.brand || "auto").toLowerCase());
          return json(res, 200, { ...result, state:tvState });
        }
        sendCommand(String(data.command || ""), data.app, data.query);
        return json(res, 200, { connected:true, success:true, brand:tvBrand, message:"Comando enviado à TV." });
      } catch (err) { return json(res, 400, { connected:tvState === "connected", success:false, message:err.message }); }
    });
    return;
  }
  const pathname = req.url === "/" ? "/index.html" : decodeURIComponent((req.url || "/").split("?")[0]);
  const target = path.resolve(appDir, "." + pathname);
  if (!target.startsWith(appDir + path.sep)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(target, (err, content) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(target), types = { ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript", ".svg":"image/svg+xml", ".webmanifest":"application/manifest+json", ".json":"application/json" };
    res.writeHead(200, { "Content-Type":types[ext] || "application/octet-stream" }); res.end(content);
  });
});
server.listen(PORT, "127.0.0.1", () => console.log(`SYNEX TV bridge em http://localhost:${PORT}`));
