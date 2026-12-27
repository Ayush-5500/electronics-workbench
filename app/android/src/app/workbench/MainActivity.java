package app.workbench;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.provider.MediaStore;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.util.Base64;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONObject;

/** Shows the page packed inside the app, passes Back to it, and reads and writes backup files the user picks. */
public class MainActivity extends Activity {
    private static final int SAVE = 1, OPEN = 2;
    private WebView web;
    private final ExecutorService files = Executors.newSingleThreadExecutor();
    private boolean left; // closed with Back, so the next start plays the opening again

    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        smoothest();
        show("");
    }

    /** Ask for the screen's fastest refresh rate; some phones hold a WebView at 60. */
    private void smoothest() {
        float best = 60;
        for (float r : getWindowManager().getDefaultDisplay().getSupportedRefreshRates()) best = Math.max(best, r);
        android.view.WindowManager.LayoutParams p = getWindow().getAttributes();
        p.preferredRefreshRate = best;
        getWindow().setAttributes(p);
    }

    private void show(String mark) {
        web = new WebView(this);
        web.setBackgroundColor(0xFF0B0D10);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        web.addJavascriptInterface(this, "Phone");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return true; }
            /** If Android kills the page to free memory, build a new one instead of closing the app. */
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                Log.w("Workbench", "page process gone, rebuilding");
                if (v == web && !isFinishing()) { show("#keep"); v.destroy(); }
                return true;
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html" + mark);
    }

    @JavascriptInterface public String get(String key) { return getSharedPreferences("page", MODE_PRIVATE).getString(key, null); }
    /** Returns only when it is safely on the phone. */
    @JavascriptInterface public boolean keep(String key, String json) { return getSharedPreferences("page", MODE_PRIVATE).edit().putString(key, json).commit(); }

    @JavascriptInterface public void backup(final String text) {
        keep("pending-backup", text); // survives if Android closes us while the file picker is open
        runOnUiThread(() -> pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).putExtra(Intent.EXTRA_TITLE, "workbench-backup.json").setType("application/json"), SAVE));
    }

    /** The automatic copy in Download/Workbench, rewritten whenever something saved changes. Needs Android 10. */
    @JavascriptInterface public void auto(final String text) {
        if (Build.VERSION.SDK_INT >= 29) files.execute(() -> writeAuto(text));
    }

    private void writeAuto(String text) {
        SharedPreferences p = getSharedPreferences("page", MODE_PRIVATE);
        String at = p.getString("auto-uri", null);
        if (at != null && write(Uri.parse(at), text)) return;
        try { // first time, or the file was deleted
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, "workbench-auto-backup.json");
            v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, "Download/Workbench");
            Uri made = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (made != null && write(made, text)) p.edit().putString("auto-uri", made.toString()).commit();
        } catch (Exception e) {
            Log.w("Workbench", "automatic backup", e);
        }
    }

    private boolean write(Uri uri, String text) {
        try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) { out.write(text.getBytes("UTF-8")); return true; }
        catch (Exception e) { return false; }
    }

    @JavascriptInterface public void restore() {
        runOnUiThread(() -> pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN));
    }

    /** The picture goes into this app's own cache, always under the same name, and only the app you choose may read it. */
    @JavascriptInterface public void sharePicture(final String b64) {
        File dir = new File(getCacheDir(), FileProviderLite.DIR), f = new File(dir, "workbench-circuit.png");
        dir.mkdirs();
        try (OutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(b64, Base64.DEFAULT)); }
        catch (Exception e) { Log.w("Workbench", "share picture", e); runOnUiThread(() -> say("The picture could not be made.")); return; }
        Uri uri = Uri.parse("content://" + FileProviderLite.AUTHORITY + "/" + f.getName());
        Intent send = new Intent(Intent.ACTION_SEND).setType("image/png").putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri(f.getName(), uri));
        share(send);
    }

    @JavascriptInterface public void shareText(final String text) { share(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)); }

    /** Text only, for pasting into an AI chat. Tells the page whether it worked. */
    @JavascriptInterface public void copy(final String text) {
        runOnUiThread(() -> {
            boolean done = true;
            try { getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Workbench circuit", text)); }
            catch (Exception e) { Log.w("Workbench", "copy", e); done = false; } // too long for the clipboard
            web.evaluateJavascript("copied(" + done + ")", null);
        });
    }

    private void share(final Intent send) {
        runOnUiThread(() -> { try { startActivity(Intent.createChooser(send, "Share circuit")); } catch (Exception e) { say("Sharing could not be opened."); } });
    }

    private void pick(Intent i, int code) {
        try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); }
        catch (Exception e) { say("No file app was found on this phone."); }
    }

    private void say(String text) { web.evaluateJavascript("toast(" + JSONObject.quote(text) + ")", null); }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        if (result != RESULT_OK || data == null || data.getData() == null) return;
        Uri uri = data.getData();
        try {
            if (code == SAVE) {
                try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) { out.write(get("pending-backup").getBytes("UTF-8")); }
                say("Backup saved.");
            } else if (code == OPEN) {
                ByteArrayOutputStream all = new ByteArrayOutputStream();
                try (InputStream in = getContentResolver().openInputStream(uri)) {
                    byte[] buf = new byte[8192];
                    for (int n; (n = in.read(buf)) > 0; ) { all.write(buf, 0, n); if (all.size() > 5_000_000) { say("That file is too large to be a backup."); return; } }
                }
                web.evaluateJavascript("restored(" + JSONObject.quote(all.toString("UTF-8")) + ")", null);
            }
        } catch (Exception e) {
            Log.w("Workbench", "backup file", e);
            say(code == SAVE ? "The backup could not be saved." : "That file could not be read.");
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("back()", went -> { if (!"true".equals(went)) { left = true; moveTaskToBack(true); } });
    }

    @Override protected void onStop() { if (left) web.evaluateJavascript("intro(true)", null); super.onStop(); }

    @Override protected void onPause() { web.onPause(); super.onPause(); }
    // here and not in onStart: reopened within a second of Back, Android never stops the app, so onStart does not run
    @Override protected void onResume() { super.onResume(); web.onResume(); if (left) { left = false; web.evaluateJavascript("freshBench(); intro()", null); } }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
