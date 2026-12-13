package com.rezox.aeon;

import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.JavascriptInterface;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.widget.Toast;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/** Fullscreen landscape wrapper around the game (bundled offline in assets). */
public class MainActivity extends Activity {
  private WebView web;

  @Override
  protected void onCreate(Bundle state) {
    super.onCreate(state);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    web = new WebView(this);
    web.setBackgroundColor(0xff07091a);
    WebSettings s = web.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setDatabaseEnabled(true);
    s.setAllowFileAccess(true);
    s.setMediaPlaybackRequiresUserGesture(false);
    s.setUseWideViewPort(true);
    s.setLoadWithOverviewMode(true);
    s.setSupportZoom(false);
    web.setWebViewClient(new WebViewClient());
    web.setWebChromeClient(new WebChromeClient());
    web.setOverScrollMode(View.OVER_SCROLL_NEVER);
    web.addJavascriptInterface(new NativeBridge(), "AeonNative");
    setContentView(web);
    hideBars();
    if (state != null) web.restoreState(state);
    else web.loadUrl("file:///android_asset/index.html");
  }

  /** Lets the game save photos and replay clips to the phone's gallery. */
  class NativeBridge {
    @JavascriptInterface
    public String saveFile(String name, String mime, String base64) {
      try {
        byte[] data = Base64.decode(base64, Base64.DEFAULT);
        boolean video = mime.startsWith("video");
        String folder = (video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/AeonSiege";
        Uri uri;
        if (Build.VERSION.SDK_INT >= 29) {
          ContentValues v = new ContentValues();
          v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
          v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
          v.put(MediaStore.MediaColumns.RELATIVE_PATH, folder);
          Uri col = video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
          uri = getContentResolver().insert(col, v);
          try (OutputStream out = getContentResolver().openOutputStream(uri)) { out.write(data); }
        } else {
          File dir = new File(getExternalFilesDir(video ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES), "AeonSiege");
          dir.mkdirs();
          File f = new File(dir, name);
          try (FileOutputStream out = new FileOutputStream(f)) { out.write(data); }
          uri = Uri.fromFile(f);
        }
        runOnUiThread(() -> Toast.makeText(MainActivity.this, "Saved to " + folder, Toast.LENGTH_SHORT).show());
        return "ok";
      } catch (Exception e) {
        return "error: " + e.getMessage();
      }
    }
  }

  private void hideBars() {
    web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
  }

  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hideBars();
  }

  // Back button pauses the game (or goes back a menu) instead of closing the app.
  @Override
  public void onBackPressed() {
    web.evaluateJavascript("(function(){var g=window.game;return g&&g.back?g.back():'exit';})()",
        v -> { if (v != null && v.contains("exit")) MainActivity.super.onBackPressed(); });
  }

  @Override
  protected void onPause() {
    super.onPause();
    web.evaluateJavascript("window.game&&window.game.onHide&&window.game.onHide();", null);
    web.onPause();
  }

  @Override
  protected void onResume() {
    super.onResume();
    web.onResume();
    hideBars();
  }

  @Override
  protected void onSaveInstanceState(Bundle out) {
    super.onSaveInstanceState(out);
    web.saveState(out);
  }
}
