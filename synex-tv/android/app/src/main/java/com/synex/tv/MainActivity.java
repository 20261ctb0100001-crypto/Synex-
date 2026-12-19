package com.synex.tv;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.graphics.Color;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;

public class MainActivity extends Activity {
    private WebView webView;
    private BridgeServer bridge;

    @Override public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(Color.BLACK);
        getWindow().setNavigationBarColor(Color.BLACK);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setAllowFileAccess(true);
        webView.setBackgroundColor(Color.BLACK);
        webView.setWebViewClient(new WebViewClient() {
            @Override public void onReceivedError(WebView view, WebResourceRequest request, android.webkit.WebResourceError error) {
                if (request.isForMainFrame()) {
                    String msg = error == null ? "Falha ao carregar a tela." : error.getDescription().toString();
                    view.loadDataWithBaseURL("http://127.0.0.1:8787/",
                        "<html><body style='background:#000;color:#fff;font:16px sans-serif;padding:24px'><h2>SYNEX TV</h2><p>Não foi possível abrir a interface.</p><p style='color:#aaa'>" + msg + "</p><p>Feche e abra o aplicativo novamente.</p></body></html>",
                        "text/html", "UTF-8", null);
                }
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest request) {
                runOnUiThread(() -> {
                    if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                        request.grant(request.getResources());
                    } else {
                        request.deny();
                        requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 41);
                    }
                });
            }
        });
        setContentView(webView);
        try {
            bridge = new BridgeServer(this);
            bridge.start();
            // Load the bundled interface directly; API calls still use the embedded local server.
            InputStream in = getAssets().open("index.html");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = in.read(buffer)) != -1) out.write(buffer, 0, count);
            in.close();
            String html = new String(out.toByteArray(), "UTF-8");
            webView.loadDataWithBaseURL("http://127.0.0.1:8787/", html, "text/html", "UTF-8", null);
        } catch (Exception e) {
            String msg = e.getMessage() == null ? "Erro desconhecido" : e.getMessage();
            webView.loadData("<html><body style='background:#000;color:white;font:16px sans-serif;padding:24px'><h2>SYNEX TV</h2><p>Não foi possível iniciar o serviço interno.</p><p>" + msg + "</p></body></html>", "text/html", "UTF-8", null);
        }
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 41);
        }
    }

    @Override public void onDestroy() {
        if (bridge != null) bridge.stop();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }

    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
}
