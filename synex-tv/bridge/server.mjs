import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const here = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(here, "..");
const PORT = Number(process.env.PORT || 8787);
let tvSocket = null;
let tvIp = null;
let tvState = "disconnected";

const keys = {
  power: "KEY_POWER", power_off: "KEY_POWER", volume_up: "KEY_VOLUP",
  volume_down: "KEY_VOLDOWN", back: "KEY_RETURN", home: "KEY_HOME",
  play_pause: "KEY_PLAY", up: "KEY_UP", down: "KEY_DOWN",
  left: "KEY_LEFT", right: "KEY_RIGHT", enter: "KEY_ENTER",
  netflix: "KEY_NETFLIX", youtube: "KEY_YOUTUBE"
};

function json(res, code, data) {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Allow-Methods": "GET,POST,OPTIONS" });
  res.end(JSON.stringify(data));
}
function sendKey(key) {
  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) throw new Error("TV não conectada.");
  tvSocket.send(JSON.stringify({ method: "ms.remote.control", params: { Cmd: "Click", DataOfCmd: key, Option: "false", TypeOfRemote: "SendRemoteKey" } }));
}
function connectTV(ip) {
  if (!/^[0-9]{1,3}([.][0-9]{1,3}){3}$/.test(ip)) throw new Error("Informe um endereço IPv4 válido da TV.");
  if (tvSocket) { try { tvSocket.close(); } catch {} }
  tvIp = ip; tvState = "connecting";
  const name = Buffer.from("SYNEX TV").toString("base64");
  const url = `wss://${ip}:8002/api/v2/channels/samsung.remote.control?name=${encodeURIComponent(name)}`;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, { rejectUnauthorized: false, handshakeTimeout: 10000 });
    tvSocket = ws;
    const timer = setTimeout(() => { if (ws.readyState !== WebSocket.OPEN) { tvState = "disconnected"; ws.terminate(); reject(new Error("Tempo esgotado. Confira IP, Wi-Fi e compatibilidade da TV.")); } }, 11000);
    ws.on("open", () => { clearTimeout(timer); tvState = "connected"; resolve({ connected: true, message: "Pedido enviado. Se a TV mostrar autorização, selecione Permitir." }); });
    ws.on("message", data => {
      const msg = data.toString();
      if (msg.includes("ms.channel.unauthorized")) tvState = "authorization_required";
      if (msg.includes("ms.channel.connect")) tvState = "connected";
    });
    ws.on("close", () => { if (tvSocket === ws) { tvState = "disconnected"; tvSocket = null; } });
    ws.on("error", err => { clearTimeout(timer); if (tvSocket === ws) tvState = "disconnected"; reject(new Error("Não foi possível abrir conexão com a TV: " + err.message)); });
  });
}
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return json(res, 204, {});
  if (req.url === "/api/status") return json(res, 200, { state: tvState, ip: tvIp });
  if (req.method === "POST" && (req.url === "/api/tv/connect" || req.url === "/api/tv/command")) {
    let body = "";
    req.on("data", chunk => body += chunk);
    req.on("end", async () => {
      try {
        const data = JSON.parse(body || "{}");
        if (req.url === "/api/tv/connect") {
          const result = await connectTV(String(data.ip || "").trim());
          return json(res, 200, { ...result, state: tvState });
        }
        const command = String(data.command || "");
        if (command === "open_app") {
          const app = String(data.app || "").toLowerCase();
          const key = app.includes("netflix") ? keys.netflix : app.includes("youtube") ? keys.youtube : null;
          if (!key) throw new Error("Aplicativo não suportado nesta versão.");
          sendKey(key);
        } else {
          const key = keys[command];
          if (!key) throw new Error("Comando não reconhecido.");
          sendKey(key);
        }
        return json(res, 200, { connected: true, success: true, message: "Comando enviado à TV." });
      } catch (err) { return json(res, 400, { connected: tvState === "connected", success: false, message: err.message }); }
    });
    return;
  }
  const pathname = req.url === "/" ? "/index.html" : decodeURIComponent((req.url || "/").split("?")[0]);
  const target = path.resolve(appDir, "." + pathname);
  if (!target.startsWith(appDir + path.sep)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(target, (err, content) => {
    if (err) { res.writeHead(404); return res.end("Not found"); }
    const ext = path.extname(target);
    const types = { ".html":"text/html; charset=utf-8", ".css":"text/css", ".js":"text/javascript", ".svg":"image/svg+xml", ".webmanifest":"application/manifest+json", ".json":"application/json" };
    res.writeHead(200, { "Content-Type": types[ext] || "application/octet-stream" }); res.end(content);
  });
});
server.listen(PORT, "0.0.0.0", () => console.log(`SYNEX TV bridge em http://localhost:${PORT}`));
