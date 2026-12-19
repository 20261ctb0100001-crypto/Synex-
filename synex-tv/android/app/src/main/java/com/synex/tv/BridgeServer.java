package com.synex.tv;

import android.content.Context;
import android.util.Log;
import fi.iki.elonen.NanoHTTPD;
import okhttp3.*;
import okio.ByteString;
import org.json.*;
import java.io.*;
import java.security.SecureRandom;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.*;

public class BridgeServer extends NanoHTTPD {
  private final Context context;
  private final OkHttpClient client;
  private WebSocket tv, pointer;
  private String brand = "", ip = "";
  private volatile boolean connected = false;
  private CountDownLatch connectLatch;
  private String connectError = null;
  private String lgPointerPath = null;
  private final Map<String,String> samsung = new HashMap<>();
  private final Map<String,String> lg = new HashMap<>();

  public BridgeServer(Context c) throws IOException {
    super("127.0.0.1", 8787); context=c;
    try {
      TrustManager[] trust = new TrustManager[]{new X509TrustManager(){
        public void checkClientTrusted(X509Certificate[] c,String a){}
        public void checkServerTrusted(X509Certificate[] c,String a){}
        public X509Certificate[] getAcceptedIssuers(){return new X509Certificate[0];}
      }};
      SSLContext ssl=SSLContext.getInstance("TLS"); ssl.init(null,trust,new SecureRandom());
      client=new OkHttpClient.Builder().sslSocketFactory(ssl.getSocketFactory(),(X509TrustManager)trust[0]).hostnameVerifier((h,s)->true).connectTimeout(8,TimeUnit.SECONDS).readTimeout(0,TimeUnit.MILLISECONDS).build();
    } catch(Exception e){throw new IOException(e);}
    String[] sk={"power:KEY_POWER","power_off:KEY_POWER","volume_up:KEY_VOLUP","volume_down:KEY_VOLDOWN","mute:KEY_MUTE","channel_up:KEY_CHUP","channel_down:KEY_CHDOWN","back:KEY_RETURN","home:KEY_HOME","play_pause:KEY_PLAY","up:KEY_UP","down:KEY_DOWN","left:KEY_LEFT","right:KEY_RIGHT","enter:KEY_ENTER","input:KEY_SOURCE","guide:KEY_GUIDE","list:KEY_CH_LIST","settings:KEY_MENU","info:KEY_INFO","netflix:KEY_NETFLIX","youtube:KEY_YOUTUBE"};
    for(String s:sk){String[] p=s.split(":");samsung.put(p[0],p[1]);}
    String[] lk={"back:BACK","home:HOME","up:UP","down:DOWN","left:LEFT","right:RIGHT","enter:ENTER","input:INPUT","guide:GUIDE","list:LIST","settings:SETTINGS","channel_up:CHANNELUP","channel_down:CHANNELDOWN","mute:MUTE","info:INFO"};
    for(String s:lk){String[] p=s.split(":");lg.put(p[0],p[1]);}
  }

  @Override public Response serve(IHTTPSession session) {
    String uri=session.getUri();
    try {
      if(uri.equals("/api/status")) return json(new JSONObject().put("state",connected?"connected":"disconnected").put("ip",ip).put("brand",brand));
      if(uri.equals("/api/tv/connect") && session.getMethod()==Method.POST){
        JSONObject b=body(session); String addr=b.optString("ip","").trim(); String wanted=b.optString("brand","auto");
        if(!addr.matches("^(?:[0-9]{1,3}\\.){3}[0-9]{1,3}$")) return error("Informe o IP válido da TV.");
        JSONObject result=connectTV(addr,wanted); return json(result);
      }
      if(uri.equals("/api/tv/command") && session.getMethod()==Method.POST){
        JSONObject b=body(session); sendCommand(b.optString("command"),b.optString("app",""),b.optString("query",""));
        return json(new JSONObject().put("connected",connected).put("success",true).put("brand",brand).put("message","Comando enviado à TV."));
      }
      if(uri.equals("/") || uri.equals("/index.html")){
        InputStream in=context.getAssets().open("index.html"); byte[] bytes=read(in);
        return newFixedLengthResponse(Response.Status.OK,"text/html; charset=utf-8",new ByteArrayInputStream(bytes),bytes.length);
      }
      return newFixedLengthResponse(Response.Status.NOT_FOUND,"text/plain","Not found");
    } catch(Exception e){return error(e.getMessage()==null?"Erro de conexão":e.getMessage());}
  }
  private JSONObject body(IHTTPSession s)throws Exception{
    Map<String,String> files=new HashMap<>(); s.parseBody(files); String raw=files.get("postData"); return new JSONObject(raw==null?"{}":raw);
  }
  private Response json(JSONObject o){return newFixedLengthResponse(Response.Status.OK,"application/json; charset=utf-8",o.toString());}
  private Response error(String m){try{return newFixedLengthResponse(Response.Status.BAD_REQUEST,"application/json; charset=utf-8",new JSONObject().put("success",false).put("connected",connected).put("message",m).toString());}catch(Exception e){return newFixedLengthResponse("Error");}}
  private byte[] read(InputStream in)throws IOException{ByteArrayOutputStream o=new ByteArrayOutputStream();byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1)o.write(b,0,n);return o.toByteArray();}

  private synchronized JSONObject connectTV(String addr,String wanted)throws Exception{
    disconnect(); ip=addr; connected=false; connectError=null;
    if(wanted.equals("samsung")) return connectSamsung();
    if(wanted.equals("lg")) return connectLG();
    try{return connectSamsung();}catch(Exception ignored){disconnect();return connectLG();}
  }
  private void disconnect(){connected=false;try{if(pointer!=null)pointer.close(1000,"reconnect");}catch(Exception e){}try{if(tv!=null)tv.close(1000,"reconnect");}catch(Exception e){}pointer=null;tv=null;}
  private JSONObject connectSamsung()throws Exception{
    connectLatch=new CountDownLatch(1); brand="samsung";
    String name=android.util.Base64.encodeToString("SYNEX TV".getBytes(),android.util.Base64.NO_WRAP);
    Request req=new Request.Builder().url("wss://"+ip+":8002/api/v2/channels/samsung.remote.control?name="+java.net.URLEncoder.encode(name,"UTF-8")).build();
    tv=client.newWebSocket(req,new WebSocketListener(){
      @Override public void onOpen(WebSocket w,okhttp3.Response r){connected=true;connectLatch.countDown();}
      @Override public void onFailure(WebSocket w,Throwable t,okhttp3.Response r){connectError="Samsung: "+t.getMessage();connectLatch.countDown();connected=false;}
      @Override public void onClosed(WebSocket w,int c,String reason){connected=false;}
    });
    if(!connectLatch.await(9,TimeUnit.SECONDS)||!connected)throw new IOException(connectError==null?"Samsung não respondeu. Confira o IP e autorize o app na TV.":connectError);
    return new JSONObject().put("connected",true).put("brand",brand).put("message","Samsung conectada. Se a TV pedir autorização, escolha Permitir.");
  }
  private JSONObject connectLG()throws Exception{
    Exception last=null;
    for(boolean secure:new boolean[]{false,true}){
      disconnect(); brand="lg"; connectLatch=new CountDownLatch(1); connectError=null;
      String url=secure?"wss://"+ip+":3001":"ws://"+ip+":3000";
      Request req=new Request.Builder().url(url).build();
      tv=client.newWebSocket(req,new WebSocketListener(){
        @Override public void onOpen(WebSocket w,okhttp3.Response r){
          try{
            JSONArray perms=new JSONArray(Arrays.asList("LAUNCH","LAUNCH_WEBAPP","CONTROL_AUDIO","CONTROL_POWER","CONTROL_INPUT_MEDIA_PLAYBACK","CONTROL_INPUT_TV","CONTROL_MOUSE_AND_KEYBOARD","READ_RUNNING_APPS"));
            JSONObject manifest=new JSONObject().put("manifestVersion",1).put("appVersion","1.0").put("permissions",perms);
            w.send(new JSONObject().put("type","register").put("id","register_0").put("payload",new JSONObject().put("forcePairing",false).put("pairingType","PROMPT").put("manifest",manifest)).toString());
          }catch(Exception e){connectError=e.getMessage();connectLatch.countDown();}
        }
        @Override public void onMessage(WebSocket w,String text){
          try{
            JSONObject m=new JSONObject(text);
            if("registered".equals(m.optString("type"))){
              w.send(new JSONObject().put("type","request").put("id","pointer_path").put("uri","ssap://com.webos.service.networkinput/getPointerInputSocket").put("payload",new JSONObject()).toString());
            } else if("response".equals(m.optString("type")) && "pointer_path".equals(m.optString("id"))){
              lgPointerPath=m.optJSONObject("payload")==null?null:m.getJSONObject("payload").optString("socketPath",null);
              if(lgPointerPath==null){connectError="A LG não forneceu o canal de botões.";connectLatch.countDown();return;}
              String purl=lgPointerPath.startsWith("ws")?lgPointerPath:(lgPointerPath.startsWith("/")?"ws://"+ip+":3000"+lgPointerPath:"ws://"+ip+":3000/"+lgPointerPath);
              Request pr=new Request.Builder().url(purl).build();
              pointer=client.newWebSocket(pr,new WebSocketListener(){
                @Override public void onOpen(WebSocket p,okhttp3.Response r){connected=true;connectLatch.countDown();}
                @Override public void onFailure(WebSocket p,Throwable t,okhttp3.Response r){connectError="Canal de botões LG: "+t.getMessage();connectLatch.countDown();}
                @Override public void onClosed(WebSocket p,int c,String reason){pointer=null;}
              });
            } else if("error".equals(m.optString("type")) && !connected){connectError="A LG recusou o pareamento. Confirme na tela da TV.";connectLatch.countDown();}
          }catch(Exception e){connectError=e.getMessage();connectLatch.countDown();}
        }
        @Override public void onFailure(WebSocket w,Throwable t,okhttp3.Response r){connectError=t.getMessage();connectLatch.countDown();}
        @Override public void onClosed(WebSocket w,int c,String reason){if(tv==w)connected=false;}
      });
      if(connectLatch.await(14,TimeUnit.SECONDS)&&connected)return new JSONObject().put("connected",true).put("brand","lg").put("message","LG conectada. Autorize na TV se aparecer uma solicitação.");
      last=new IOException(connectError==null?"Tempo esgotado no pareamento LG.":connectError);
    }
    throw last==null?new IOException("Não foi possível conectar à LG."):last;
  }
  private void sendSamsung(String key)throws Exception{
    if(tv==null||!connected)throw new IOException("Conecte a TV primeiro.");
    JSONObject params=new JSONObject().put("Cmd","Click").put("DataOfCmd",key).put("Option","false").put("TypeOfRemote","SendRemoteKey");
    tv.send(new JSONObject().put("method","ms.remote.control").put("params",params).toString());
  }
  private void sendLG(String uri,JSONObject payload)throws Exception{
    if(tv==null||!connected)throw new IOException("Conecte a TV primeiro.");
    tv.send(new JSONObject().put("type","request").put("id","synex_"+System.currentTimeMillis()).put("uri",uri).put("payload",payload).toString());
  }
  private void sendCommand(String command,String app,String query)throws Exception{
    if(!connected)throw new IOException("Conecte a TV antes de enviar comandos.");
    if(brand.equals("samsung")){
      if(command.equals("open_app")){
        String a=app.toLowerCase();String key=a.contains("netflix")?"KEY_NETFLIX":a.contains("youtube")?"KEY_YOUTUBE":a.contains("prime")?"KEY_AMAZON":null;
        if(key==null)throw new IOException("Esse aplicativo não está disponível no controle Samsung desta versão.");
        sendSamsung(key);return;
      }
      String key=samsung.get(command);if(key==null)throw new IOException("Comando ainda não suportado nesta TV.");sendSamsung(key);return;
    }
    if(command.equals("power")||command.equals("power_off")){sendLG("ssap://system/turnOff",new JSONObject());return;}
    if(command.equals("volume_up")){sendLG("ssap://audio/volumeUp",new JSONObject());return;}
    if(command.equals("volume_down")){sendLG("ssap://audio/volumeDown",new JSONObject());return;}
    if(command.equals("play_pause")){sendLG("ssap://media.controls/togglePlay",new JSONObject());return;}
    if(command.equals("open_app")){
      String a=app.toLowerCase();String id=a.contains("netflix")?"netflix":a.contains("youtube")?"youtube.leanback.v4":a.contains("prime")?"amazon":a.contains("disney")?"com.disney.disneyplus-prod":a.contains("globoplay")?"com.globo.globotv":null;
      if(id==null)throw new IOException("Aplicativo não suportado nesta versão da LG.");
      JSONObject p=new JSONObject();if(a.contains("youtube")&&!query.isEmpty())p.put("params",new JSONObject().put("contentTarget","https://www.youtube.com/results?search_query="+java.net.URLEncoder.encode(query,"UTF-8")));
      sendLG("ssap://system.launcher/launch",new JSONObject().put("id",id).put("params",p.optJSONObject("params")==null?new JSONObject():p.getJSONObject("params")));return;
    }
    String key=lg.get(command);if(key==null)throw new IOException("Comando ainda não suportado nesta TV.");
    if(pointer==null)throw new IOException("Canal de controle LG desconectado. Faça o pareamento novamente.");
    pointer.send("type:button\nname:"+key+"\n\n");
  }
}
