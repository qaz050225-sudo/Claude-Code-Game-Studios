// PROTOTYPE - NOT FOR PRODUCTION
package app.bitdol.card;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 앱 안에 담긴 웹 게임(assets/)을 전체 화면으로 연다. 인터넷에는 접속하지 않는다. */
public class MainActivity extends Activity {
    /** 앱 안에서만 쓰는 가짜 주소. 모든 요청을 가로채 assets/에서 읽는다. */
    private static final String HOST = "bitdol.invalid";
    /** 화면 꾸밈(CSS mask 등)에 필요한 가장 낮은 WebView 버전 */
    private static final int MIN_WEBVIEW = 120;
    /** 뒤로 가기: 열린 창 닫기, 전투 중이면 설정, 다른 탭이면 로비. 더 갈 곳이 없으면 0 */
    private static final String BACK = "(function(){var q=function(s){return document.querySelector(s)};"
            + "if(!window.App)return 0;"
            + "if(!q('#detail').hidden){App.closeDetail();return 1}"
            + "if(!q('#sheet').hidden){if(q('#sheet').classList.contains('result'))return 0;App.closeSheet();return 1}"
            + "if(Battle.on){App.settings();return 1}"
            + "if(document.body.dataset.tab!=='lobby'){App.go('lobby');return 1}return 0})()";

    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        useCutout();
        web = new WebView(this);
        web.setBackgroundColor(0xff14202e);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new Local());
        setContentView(web);
        hideBars();
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(s.getUserAgentString());
        if (m.find() && Integer.parseInt(m.group(1)) < MIN_WEBVIEW) askUpdate();
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private void askUpdate() {
        new AlertDialog.Builder(this).setTitle("업데이트가 필요해요")
                .setMessage("Android System WebView가 오래되어 화면이 깨질 수 있어요. 스토어에서 업데이트해 주세요.")
                .setPositiveButton("업데이트", new DialogInterface.OnClickListener() {
                    @Override public void onClick(DialogInterface d, int which) {
                        try {
                            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.webview")));
                        } catch (ActivityNotFoundException ignored) { }
                    }
                }).setNegativeButton("그냥 하기", null).show();
    }

    /** 카메라 구멍 옆까지 화면을 쓴다. API 28에서 생긴 값이라 구형 SDK로도 빌드되게 이름으로 찾는다. */
    private void useCutout() {
        if (Build.VERSION.SDK_INT < 28) return;
        WindowManager.LayoutParams p = getWindow().getAttributes();
        try {
            WindowManager.LayoutParams.class.getField("layoutInDisplayCutoutMode").setInt(p, 1);
            getWindow().setAttributes(p);
        } catch (ReflectiveOperationException ignored) { }
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) hideBars(); }

    @Override protected void onPause() { web.onPause(); web.pauseTimers(); super.onPause(); }

    @Override protected void onResume() { super.onResume(); web.resumeTimers(); web.onResume(); hideBars(); }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript(BACK, new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"1".equals(r)) moveTaskToBack(true); }
        });
    }

    private final class Local extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if ("data".equals(u.getScheme()) || "blob".equals(u.getScheme())) return null;
            String path = u.getPath();
            if (HOST.equals(u.getHost()) && path != null) {
                try {
                    return new WebResourceResponse(type(path), type(path).startsWith("audio/") ? null : "utf-8", 200, "OK",
                            Collections.singletonMap("Cache-Control", "no-cache"), read(path.substring(1)));
                } catch (IOException ignored) { }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                    Collections.<String, String>emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }

    /** 전체 길이를 아는 흐름으로 돌려준다. 음악의 구간 요청(Range)은 WebView가 스스로 자른다. */
    private InputStream read(String path) throws IOException {
        InputStream in = getAssets().open(path);
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(Math.max(8192, in.available()));
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return new ByteArrayInputStream(out.toByteArray());
        } finally { in.close(); }
    }

    private static String type(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".webm")) return "audio/webm";
        return "text/plain";
    }
}
