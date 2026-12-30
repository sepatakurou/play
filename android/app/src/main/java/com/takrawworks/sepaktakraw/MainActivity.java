package com.takrawworks.sepaktakraw;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.ComponentActivity;
import androidx.activity.OnBackPressedCallback;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.WebViewAssetLoader;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** ゲームを画面いっぱいに出すだけの画面。ゲームの側とのやりとりは web/app.js と、下の Bridge */
public final class MainActivity extends ComponentActivity {
    // 記録（コインなど）はこのアドレスにひもづいて残る。変えると、遊んだ人の記録が消えたように見える
    private static final String HOST = WebViewAssetLoader.DEFAULT_DOMAIN;
    private static final String HOME = "https://" + HOST + "/www/index.html";

    private FrameLayout root;
    private WebView web;
    private boolean shown;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        fullScreen();

        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.night));
        setContentView(root);
        // 画面の切り欠きと、文字を打つときのキーボードの分だけ内側に寄せる
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, all) -> {
            Insets cut = all.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets ime = all.getInsets(WindowInsetsCompat.Type.ime());
            v.setPadding(cut.left, cut.top, cut.right, Math.max(cut.bottom, ime.bottom));
            return WindowInsetsCompat.CONSUMED;
        });

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                goBack();
            }
        });
    }

    private void openGame() {
        if (web != null || !shown) return;
        root.removeAllViews();
        if (WebView.getCurrentWebViewPackage() == null) {
            noWebView();
            return;
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.night));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        // 長押しの文字選びは、引き継ぎコードを打つ欄だけで使う
        web.setHapticFeedbackEnabled(false);
        web.setOnLongClickListener(
                v -> web.getHitTestResult().getType() != WebView.HitTestResult.EDIT_TEXT_TYPE);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        // 「アプリの中のブラウザ」の印を外す。付いていると、ゲームが「Chrome で開いて」と案内する
        s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")"));

        WebViewAssetLoader files = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return files.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOST.equals(u.getHost())) return false;
                // ゲームの外のページは、いつものブラウザで開く
                if ("https".equals(u.getScheme())) start(new Intent(Intent.ACTION_VIEW, u));
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // メモリ不足などで中身が止められたら、作り直す（うしろにいる間なら、もどってきたとき）
                dropWeb();
                root.post(MainActivity.this::openGame);
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "TakrawNative");
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        web.loadUrl(HOME);
        web.requestFocus();
    }

    private void noWebView() {
        TextView t = new TextView(this);
        t.setText(R.string.no_webview);
        t.setTextColor(Color.WHITE);
        t.setTextSize(18);
        t.setGravity(Gravity.CENTER);
        int p = Math.round(28 * getResources().getDisplayMetrics().density);
        t.setPadding(p, p, p, p);
        root.addView(t);
    }

    private void dropWeb() {
        if (web == null) return;
        root.removeView(web);
        web.destroy();
        web = null;
    }

    /** もどるボタン：まずゲームに聞く。ゲームにもどる先がなければ、アプリをうしろに下げる */
    private void goBack() {
        if (web == null) {
            finish();
            return;
        }
        boolean[] done = {false};
        ValueCallback<String> after = r -> {
            if (!done[0] && !"true".equals(r)) moveTaskToBack(true);
            done[0] = true;
        };
        web.evaluateJavascript("self.TakrawApp ? TakrawApp.back() : false", after);
        // 読みこみ中などで返事がなければ、待たずにアプリを下げる
        root.postDelayed(() -> after.onReceiveValue("false"), 1000);
    }

    private void fullScreen() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowManager.LayoutParams a = getWindow().getAttributes();
        if (Build.VERSION.SDK_INT >= 30)
            a.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        else if (Build.VERSION.SDK_INT >= 28)
            a.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        getWindow().setAttributes(a);
        WindowInsetsControllerCompat c =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        c.hide(WindowInsetsCompat.Type.systemBars());
    }

    @Override
    public void onWindowFocusChanged(boolean on) {
        super.onWindowFocusChanged(on);
        if (on) fullScreen();
    }

    // うしろに下がっている間は、ゲームも音も止める（電池のため）
    @Override
    protected void onStart() {
        super.onStart();
        shown = true;
        if (web != null) web.onResume();
        else openGame();
    }

    @Override
    protected void onStop() {
        shown = false;
        if (web != null) web.onPause();
        super.onStop();
    }

    @Override
    protected void onDestroy() {
        dropWeb();
        super.onDestroy();
    }

    private boolean start(Intent i) {
        try {
            startActivity(i);
            return true;
        } catch (ActivityNotFoundException e) {
            return false;
        }
    }

    private Uri keepForSharing(byte[] jpg) throws IOException {
        File dir = new File(getCacheDir(), "share");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("mkdirs");
        File f = new File(dir, "sepak-takraw.jpg");
        try (OutputStream o = new FileOutputStream(f)) {
            o.write(jpg);
        }
        return FileProvider.getUriForFile(this, getPackageName() + ".files", f);
    }

    /** ゲーム（web/app.js）から呼ぶ道具。呼ばれるのは画面とは別の流れなので、画面にさわる所は runOnUiThread で包む */
    private final class Bridge {
        /** いつもの「共有」の窓を出す。jpg は base64。空なら文だけ */
        @JavascriptInterface
        public boolean share(String text, String jpg) {
            Intent i = new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_TEXT, text);
            if (jpg.isEmpty()) i.setType("text/plain");
            else
                try {
                    Uri u = keepForSharing(Base64.decode(jpg, Base64.DEFAULT));
                    i.setType("image/jpeg").putExtra(Intent.EXTRA_STREAM, u);
                    i.setClipData(ClipData.newRawUri(null, u));
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                } catch (IOException | IllegalArgumentException e) {
                    return false;
                }
            runOnUiThread(() -> start(Intent.createChooser(i, null)));
            return true;
        }

        /** 画像を写真のフォルダに保存する。Android 9 まではできないので false */
        @JavascriptInterface
        public boolean save(String base64) {
            byte[] jpg = Base64.decode(base64, Base64.DEFAULT);
            if (Build.VERSION.SDK_INT < 29 || jpg.length == 0) return false;
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, "sepak-takraw-" + System.currentTimeMillis() + ".jpg");
            v.put(MediaStore.MediaColumns.MIME_TYPE, "image/jpeg");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/Sepak Takraw");
            Uri u = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, v);
            if (u == null) return false;
            try (OutputStream o = getContentResolver().openOutputStream(u)) {
                if (o == null) throw new IOException("openOutputStream");
                o.write(jpg);
                return true;
            } catch (IOException e) {
                getContentResolver().delete(u, null, null);
                return false;
            }
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class)
                    .setPrimaryClip(ClipData.newPlainText("Sepak Takraw", text)));
        }

        @JavascriptInterface
        public void say(String text) {
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show());
        }
    }
}
