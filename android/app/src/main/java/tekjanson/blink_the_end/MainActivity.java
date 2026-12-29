package tekjanson.blink_the_end;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.content.res.AssetManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.view.Gravity;
import android.view.InputDevice;
import android.view.KeyEvent;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;

import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONObject;

public class MainActivity extends AppCompatActivity {
    private static final String APP_HOST = "blinktheend.local";
    private static final String START_URL = "https://" + APP_HOST + "/index.html";
    private static final String PREFS_NAME = "blink_the_end_prefs";
    private static final String PREF_ADS_ENABLED = "ads_enabled";
    private static final String PREF_WAYMARK_BLOB = "waymark_blob";
    private static final String WAYMARK_LOGIN_URL = "https://swiftirons.com/waymark/auth/login?app=blink";
    private static final String PREF_MIC_ASKED = "mic_permission_asked";
    private static final String PREF_ORIENTATION = "screen_orientation";
    private static final int REQ_RECORD_AUDIO = 9401;
    private static final int REQ_WEB_AUDIO = 9402;
    private String orientationMode = "landscape";

    private SpeechRecognizer speechRecognizer;
    private boolean voiceListening = false;
    private boolean pendingVoiceStart = false;
    private long voiceRestartDelayMs = 400L;
    private boolean recognizerReady = false;
    private int recognizerClientErrors = 0;
    private boolean intentRecognitionActive = false;
    private PermissionRequest pendingWebPermission;
    private ActivityResultLauncher<Intent> speechIntentLauncher;

    private WebView webView;
    private FrameLayout rootLayout;
    private AdView bannerView;
    private InterstitialAd interstitialAd;
    private RewardedAd rewardedAd;
    private boolean adsInitialized = false;
    private boolean adsEnabled = false;

    // Native gamepad bridge (window.PocketPad)
    private final Object padLock = new Object();
    private final int[] buttons = new int[16];
    private final int[] latchedDown = new int[16];
    private final int[] keyDpad = new int[4];
    private final int[] hatDpad = new int[4];
    private final int[] keyTrig = new int[2];
    private final int[] axisTrig = new int[2];
    private final float[] axes = new float[4];
    private boolean padConnected = false;
    private long lastPadEventMs = 0L;
    private int padEventCount = 0;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        adsEnabled = prefs.getBoolean(PREF_ADS_ENABLED, BuildConfig.ADS_ENABLED_DEFAULT);
        orientationMode = prefs.getString(PREF_ORIENTATION, "landscape");
        applyOrientationNative(orientationMode);

        // One-shot system speech dialog fallback (RecognizerIntent) for devices without a
        // continuous SpeechRecognizer service (AOSP handhelds, Retroid, de-Googled ROMs).
        speechIntentLauncher = registerForActivityResult(
                new ActivityResultContracts.StartActivityForResult(),
                result -> {
                    intentRecognitionActive = false;
                    Intent data = result.getData();
                    if (result.getResultCode() == Activity.RESULT_OK && data != null) {
                        ArrayList<String> list = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
                        if (list != null && !list.isEmpty()) emitVoiceEvent("final", list.get(0));
                    }
                    voiceListening = false;
                    emitVoiceEvent("idle", "intent-done");
                }
        );

        rootLayout = new FrameLayout(this);
        rootLayout.setBackgroundColor(Color.parseColor("#080c16"));

        webView = new WebView(this);
        webView.setBackgroundColor(Color.parseColor("#080c16"));
        WebSettings ws = webView.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setAllowFileAccess(false);
        ws.setAllowContentAccess(false);
        ws.setLoadWithOverviewMode(false);
        ws.setUseWideViewPort(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ws.setSafeBrowsingEnabled(false);
        }

        webView.addJavascriptInterface(new PocketPadBridge(this), "PocketPad");
        webView.addJavascriptInterface(new PocketAdsBridge(this), "PocketAds");
        webView.addJavascriptInterface(new PocketWaymarkBridge(this), "PocketWaymark");
        webView.addJavascriptInterface(new PocketVoiceBridge(this), "PocketVoice");
        webView.addJavascriptInterface(new PocketDisplayBridge(this), "PocketDisplay");
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage consoleMessage) {
                return super.onConsoleMessage(consoleMessage);
            }

            @Override
            public void onPermissionRequest(PermissionRequest request) {
                handleWebPermissionRequest(request);
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest request) {
                if (pendingWebPermission == request) pendingWebPermission = null;
                super.onPermissionRequestCanceled(request);
            }
        });
        webView.setWebViewClient(new OfflineAssetClient(getAssets()));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        }

        rootLayout.addView(webView, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        ViewCompat.setOnApplyWindowInsetsListener(rootLayout, (v, insets) -> {
            Insets cutout = insets.getInsets(WindowInsetsCompat.Type.displayCutout());
            Insets sysBars = insets.getInsetsIgnoringVisibility(WindowInsetsCompat.Type.systemBars());
            // Keep WebView strictly clear of camera punch-holes/notches on every Android phone
            int padL = Math.max(cutout.left, 0);
            int padT = Math.max(cutout.top, 0);
            int padR = Math.max(cutout.right, 0);
            int padB = Math.max(cutout.bottom, 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && !insets.isVisible(WindowInsetsCompat.Type.statusBars())) {
                padT = Math.max(padT, 0);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) {
                padL = Math.max(padL, sysBars.left);
                padT = Math.max(padT, sysBars.top);
                padR = Math.max(padR, sysBars.right);
                padB = Math.max(padB, sysBars.bottom);
            }
            v.setPadding(padL, padT, padR, padB);
            return insets;
        });
        setContentView(rootLayout);
        applyImmersiveMode();

        if (adsEnabled) {
            ensureAdsInitialized();
        }
        webView.loadUrl(START_URL);
        handleAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleAuthIntent(intent);
    }

    private void handleAuthIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null || !"blinktheend".equals(data.getScheme())) return;
        String host = data.getHost() != null ? data.getHost() : "";
        if ("auth_success".equals(host)) {
            String blob = data.getQueryParameter("blob");
            if (blob != null && !blob.isEmpty()) {
                setWaymarkBlobNative(blob);
                String q = JSONObject.quote(blob);
                dispatchJsAfterLoad("if(typeof window.__POCKET_WAYMARK_BLOB__==='function'){window.__POCKET_WAYMARK_BLOB__(" + q + ");}");
            }
        } else if ("auth_error".equals(host)) {
            String q = JSONObject.quote("Google Waymark sign-in failed or was cancelled.");
            dispatchJsAfterLoad("if(typeof window.__POCKET_WAYMARK_ERROR__==='function'){window.__POCKET_WAYMARK_ERROR__(" + q + ");}");
        }
    }

    private void dispatchJsAfterLoad(String js) {
        if (webView == null) return;
        webView.postDelayed(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        }, 350L);
    }

    void startWaymarkLoginNative() {
        runOnUiThread(() -> {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(WAYMARK_LOGIN_URL));
                startActivity(i);
            } catch (Exception e) {
                String q = JSONObject.quote("Could not open browser for Google sign-in.");
                if (webView != null) {
                    webView.post(() -> webView.evaluateJavascript(
                            "if(typeof window.__POCKET_WAYMARK_ERROR__==='function'){window.__POCKET_WAYMARK_ERROR__(" + q + ");}",
                            null
                    ));
                }
            }
        });
    }

    String getWaymarkBlobNative() {
        return getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getString(PREF_WAYMARK_BLOB, "");
    }

    void setWaymarkBlobNative(String blob) {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putString(PREF_WAYMARK_BLOB, blob != null ? blob : "").apply();
    }

    void clearWaymarkBlobNative() {
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().remove(PREF_WAYMARK_BLOB).apply();
    }

    private void emitVoiceEvent(String kind, String text) {
        if (webView == null) return;
        String js = "if(typeof window.__POCKET_VOICE_EVENT__==='function'){window.__POCKET_VOICE_EVENT__("
                + JSONObject.quote(kind) + "," + JSONObject.quote(text != null ? text : "") + ");}";
        webView.post(() -> {
            if (webView != null) webView.evaluateJavascript(js, null);
        });
    }

    boolean hasMicPermission() {
        return ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean micPermissionAsked() {
        return getSharedPreferences(PREFS_NAME, MODE_PRIVATE).getBoolean(PREF_MIC_ASKED, false);
    }

    /** "granted" | "prompt" (Android will show the dialog) | "blocked" (permanently denied → Settings). */
    String getMicPermissionState() {
        if (hasMicPermission()) return "granted";
        if (micPermissionAsked() && !ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.RECORD_AUDIO)) {
            return "blocked";
        }
        return "prompt";
    }

    private void requestMicPermission(int requestCode) {
        // Always ask Android — if it is permanently denied the result returns instantly as
        // denied and we surface "blocked" so the web UI can offer OPEN APP SETTINGS.
        ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.RECORD_AUDIO}, requestCode);
    }

    void requestMicPermissionNative() {
        runOnUiThread(() -> {
            if (hasMicPermission()) {
                emitVoiceEvent("permission", "granted");
                return;
            }
            requestMicPermission(REQ_RECORD_AUDIO);
        });
    }

    void openAppSettingsNative() {
        runOnUiThread(() -> {
            try {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Exception e) {
                try {
                    Intent s = new Intent(Settings.ACTION_SETTINGS);
                    s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(s);
                } catch (Exception ignored) {
                    emitVoiceEvent("error", "settings-unavailable");
                }
            }
        });
    }

    private void handleWebPermissionRequest(PermissionRequest request) {
        if (request == null) return;
        boolean wantsAudio = false;
        for (String r : request.getResources()) {
            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(r)) wantsAudio = true;
        }
        Uri origin = request.getOrigin();
        boolean trusted = origin != null && APP_HOST.equals(origin.getHost());
        if (!wantsAudio || !trusted) {
            request.deny();
            return;
        }
        if (hasMicPermission()) {
            request.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
            return;
        }
        if (pendingWebPermission != null && pendingWebPermission != request) {
            try { pendingWebPermission.deny(); } catch (Exception ignored) {}
        }
        pendingWebPermission = request;
        requestMicPermission(REQ_WEB_AUDIO);
    }

    void startVoiceNative() {
        runOnUiThread(() -> {
            if (!hasMicPermission()) {
                pendingVoiceStart = true;
                requestMicPermission(REQ_RECORD_AUDIO);
                return;
            }
            voiceListening = true;
            voiceRestartDelayMs = 400L;
            recognizerReady = false;
            recognizerClientErrors = 0;
            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                startIntentRecognition("no-service");
                return;
            }
            startRecognizerSession();
        });
    }

    private Intent buildRecognizerIntent(boolean continuous) {
        Intent ri = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        ri.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, continuous);
        ri.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
        ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag());
        if (!continuous) ri.putExtra(RecognizerIntent.EXTRA_PROMPT, "Describe the bug or idea");
        return ri;
    }

    /** Fallback: one-shot system speech dialog when continuous SpeechRecognizer is unavailable/failing. */
    private void startIntentRecognition(String reason) {
        voiceListening = false;
        destroyRecognizer();
        if (intentRecognitionActive) return;
        if (speechIntentLauncher == null) {
            emitVoiceEvent("error", "not-supported");
            return;
        }
        try {
            intentRecognitionActive = true;
            emitVoiceEvent("fallback", reason);
            speechIntentLauncher.launch(buildRecognizerIntent(false));
        } catch (ActivityNotFoundException e) {
            intentRecognitionActive = false;
            emitVoiceEvent("error", "not-supported");
        } catch (Exception e) {
            intentRecognitionActive = false;
            emitVoiceEvent("error", "not-supported");
        }
    }

    void stopVoiceNative() {
        runOnUiThread(() -> {
            voiceListening = false;
            pendingVoiceStart = false;
            destroyRecognizer();
        });
    }

    private void destroyRecognizer() {
        if (speechRecognizer != null) {
            try { speechRecognizer.stopListening(); } catch (Exception ignored) {}
            try { speechRecognizer.cancel(); } catch (Exception ignored) {}
            try { speechRecognizer.destroy(); } catch (Exception ignored) {}
            speechRecognizer = null;
        }
    }

    private void startRecognizerSession() {
        if (!voiceListening) return;
        destroyRecognizer();
        try {
            speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this);
            speechRecognizer.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle params) {
                    voiceRestartDelayMs = 400L;
                    recognizerClientErrors = 0;
                    if (!recognizerReady) emitVoiceEvent("ready", "continuous");
                    recognizerReady = true;
                }
                @Override public void onBeginningOfSpeech() {}
                @Override public void onRmsChanged(float rmsdB) {}
                @Override public void onBufferReceived(byte[] buffer) {}
                @Override public void onEndOfSpeech() {}
                @Override public void onEvent(int eventType, Bundle params) {}

                @Override
                public void onPartialResults(Bundle partialResults) {
                    ArrayList<String> list = partialResults != null ? partialResults.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) : null;
                    if (list != null && !list.isEmpty()) emitVoiceEvent("partial", list.get(0));
                }

                @Override
                public void onResults(Bundle results) {
                    ArrayList<String> list = results != null ? results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) : null;
                    if (list != null && !list.isEmpty()) emitVoiceEvent("final", list.get(0));
                    if (voiceListening && webView != null) {
                        webView.postDelayed(() -> startRecognizerSession(), 250L);
                    }
                }

                @Override
                public void onError(int error) {
                    if (!voiceListening) return;
                    if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                        if (!hasMicPermission()) {
                            voiceListening = false;
                            destroyRecognizer();
                            pendingVoiceStart = true;
                            requestMicPermission(REQ_RECORD_AUDIO);
                        } else {
                            // App has mic, but the recognition service itself does not → system dialog
                            startIntentRecognition("service-permission");
                        }
                        return;
                    }
                    if (error == SpeechRecognizer.ERROR_AUDIO || error == SpeechRecognizer.ERROR_SERVER_DISCONNECTED) {
                        startIntentRecognition(error == SpeechRecognizer.ERROR_AUDIO ? "audio" : "no-service");
                        return;
                    }
                    if (error == SpeechRecognizer.ERROR_CLIENT && !recognizerReady) {
                        recognizerClientErrors += 1;
                        if (recognizerClientErrors >= 2) {
                            startIntentRecognition("client");
                            return;
                        }
                    }
                    if (voiceListening && webView != null) {
                        long d = voiceRestartDelayMs;
                        voiceRestartDelayMs = Math.min(1200L, voiceRestartDelayMs + 200L);
                        webView.postDelayed(() -> startRecognizerSession(), d);
                    }
                }
            });
            speechRecognizer.startListening(buildRecognizerIntent(true));
        } catch (Exception e) {
            // No usable recognition service binding → fall back to the system speech dialog
            startIntentRecognition("no-service");
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_RECORD_AUDIO && requestCode != REQ_WEB_AUDIO) return;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putBoolean(PREF_MIC_ASKED, true).apply();
        boolean granted = grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED;
        String status = granted ? "granted" : ("blocked".equals(getMicPermissionState()) ? "blocked" : "denied");
        if (requestCode == REQ_WEB_AUDIO && pendingWebPermission != null) {
            PermissionRequest req = pendingWebPermission;
            pendingWebPermission = null;
            try {
                if (granted) req.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
                else req.deny();
            } catch (Exception ignored) {}
        }
        emitVoiceEvent("permission", status);
        if (requestCode == REQ_RECORD_AUDIO) {
            boolean resume = pendingVoiceStart;
            pendingVoiceStart = false;
            if (granted && resume) {
                startVoiceNative();
            } else if (!granted) {
                voiceListening = false;
                emitVoiceEvent("error", "blocked".equals(status) ? "blocked" : "not-allowed");
            }
        }
    }

    private void applyImmersiveMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
            );
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) applyImmersiveMode();
    }

    private void ensureAdsInitialized() {
        if (adsInitialized || !adsEnabled) return;
        adsInitialized = true;
        runOnUiThread(() -> {
            MobileAds.initialize(this, status -> {
                preloadInterstitial();
                preloadRewarded();
            });
            if (bannerView == null) {
                bannerView = new AdView(this);
                bannerView.setAdSize(AdSize.BANNER);
                bannerView.setAdUnitId(BuildConfig.ADMOB_BANNER_ID);
                bannerView.setVisibility(View.GONE);
                FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        ViewGroup.LayoutParams.WRAP_CONTENT,
                        Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL
                );
                rootLayout.addView(bannerView, lp);
            }
        });
    }

    private void preloadInterstitial() {
        if (!adsEnabled) return;
        InterstitialAd.load(this, BuildConfig.ADMOB_INTERSTITIAL_ID, new AdRequest.Builder().build(),
                new InterstitialAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull InterstitialAd ad) {
                        interstitialAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        interstitialAd = null;
                    }
                });
    }

    private void preloadRewarded() {
        if (!adsEnabled) return;
        RewardedAd.load(this, BuildConfig.ADMOB_REWARDED_ID, new AdRequest.Builder().build(),
                new RewardedAdLoadCallback() {
                    @Override
                    public void onAdLoaded(@NonNull RewardedAd ad) {
                        rewardedAd = ad;
                    }

                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError error) {
                        rewardedAd = null;
                    }
                });
    }

    void setAdsEnabledNative(boolean enable) {
        adsEnabled = enable;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putBoolean(PREF_ADS_ENABLED, enable).apply();
        runOnUiThread(() -> {
            if (enable) {
                ensureAdsInitialized();
            } else if (bannerView != null) {
                bannerView.setVisibility(View.GONE);
            }
        });
    }

    void showBannerNative() {
        if (!adsEnabled) return;
        runOnUiThread(() -> {
            ensureAdsInitialized();
            if (bannerView != null) {
                bannerView.setVisibility(View.VISIBLE);
                bannerView.loadAd(new AdRequest.Builder().build());
            }
        });
    }

    void hideBannerNative() {
        runOnUiThread(() -> {
            if (bannerView != null) bannerView.setVisibility(View.GONE);
        });
    }

    boolean showInterstitialNative() {
        if (!adsEnabled || interstitialAd == null) {
            if (adsEnabled) runOnUiThread(this::preloadInterstitial);
            return false;
        }
        runOnUiThread(() -> {
            if (interstitialAd == null) {
                preloadInterstitial();
                return;
            }
            interstitialAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    interstitialAd = null;
                    preloadInterstitial();
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError error) {
                    interstitialAd = null;
                }
            });
            interstitialAd.show(this);
        });
        return true;
    }

    void showRewardedNative() {
        runOnUiThread(() -> {
            if (!adsEnabled || rewardedAd == null) {
                notifyRewardResult(false);
                if (adsEnabled) preloadRewarded();
                return;
            }
            final boolean[] earned = new boolean[]{false};
            rewardedAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    rewardedAd = null;
                    preloadRewarded();
                    notifyRewardResult(earned[0]);
                }

                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError error) {
                    rewardedAd = null;
                    notifyRewardResult(false);
                }
            });
            rewardedAd.show(this, rewardItem -> earned[0] = true);
        });
    }

    private void notifyRewardResult(boolean granted) {
        if (webView != null) {
            webView.post(() -> webView.evaluateJavascript(
                    "if(typeof window.__POCKET_AD_REWARD__==='function'){window.__POCKET_AD_REWARD__(" + granted + ");}",
                    null
            ));
        }
    }

    private int mapButtonKey(int keyCode) {
        switch (keyCode) {
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_DPAD_CENTER: return 0;
            case KeyEvent.KEYCODE_BUTTON_B:
            case KeyEvent.KEYCODE_BACK: return 1;
            case KeyEvent.KEYCODE_BUTTON_X: return 2;
            case KeyEvent.KEYCODE_BUTTON_Y: return 3;
            case KeyEvent.KEYCODE_BUTTON_L1: return 4;
            case KeyEvent.KEYCODE_BUTTON_R1: return 5;
            case KeyEvent.KEYCODE_BUTTON_L2: return 6;
            case KeyEvent.KEYCODE_BUTTON_R2: return 7;
            case KeyEvent.KEYCODE_BUTTON_SELECT: return 8;
            case KeyEvent.KEYCODE_BUTTON_START: return 9;
            case KeyEvent.KEYCODE_BUTTON_THUMBL: return 10;
            case KeyEvent.KEYCODE_BUTTON_THUMBR: return 11;
            case KeyEvent.KEYCODE_DPAD_UP: return 12;
            case KeyEvent.KEYCODE_DPAD_DOWN: return 13;
            case KeyEvent.KEYCODE_DPAD_LEFT: return 14;
            case KeyEvent.KEYCODE_DPAD_RIGHT: return 15;
            default: return -1;
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int idx = mapButtonKey(event.getKeyCode());
        if (idx >= 0) {
            int val = event.getAction() == KeyEvent.ACTION_DOWN ? 1 : 0;
            synchronized (padLock) {
                if (idx >= 12 && idx <= 15) {
                    keyDpad[idx - 12] = val;
                    buttons[idx] = keyDpad[idx - 12] | hatDpad[idx - 12];
                } else if (idx == 6 || idx == 7) {
                    keyTrig[idx - 6] = val;
                    buttons[idx] = keyTrig[idx - 6] | axisTrig[idx - 6];
                } else {
                    buttons[idx] = val;
                }
                if (val == 1 && event.getRepeatCount() == 0) {
                    latchedDown[idx] = 1;
                    padEventCount += 1;
                }
                padConnected = true;
                lastPadEventMs = SystemClock.uptimeMillis();
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public boolean dispatchGenericMotionEvent(MotionEvent event) {
        int src = event.getSource();
        if (((src & InputDevice.SOURCE_CLASS_JOYSTICK) != 0 || (src & InputDevice.SOURCE_GAMEPAD) != 0)
                && event.getActionMasked() == MotionEvent.ACTION_MOVE) {
            synchronized (padLock) {
                axes[0] = deadzone(event.getAxisValue(MotionEvent.AXIS_X));
                axes[1] = deadzone(event.getAxisValue(MotionEvent.AXIS_Y));
                axes[2] = deadzone(event.getAxisValue(MotionEvent.AXIS_Z));
                axes[3] = deadzone(event.getAxisValue(MotionEvent.AXIS_RZ));
                float hx = event.getAxisValue(MotionEvent.AXIS_HAT_X);
                float hy = event.getAxisValue(MotionEvent.AXIS_HAT_Y);
                int nextHat0 = hy <= -0.45f ? 1 : 0;
                int nextHat1 = hy >= 0.45f ? 1 : 0;
                int nextHat2 = hx <= -0.45f ? 1 : 0;
                int nextHat3 = hx >= 0.45f ? 1 : 0;
                int[] nextHat = new int[]{nextHat0, nextHat1, nextHat2, nextHat3};
                for (int i = 0; i < 4; i++) {
                    if (nextHat[i] == 1 && hatDpad[i] == 0) {
                        latchedDown[12 + i] = 1;
                        padEventCount += 1;
                    }
                    hatDpad[i] = nextHat[i];
                    buttons[12 + i] = keyDpad[i] | hatDpad[i];
                }
                axisTrig[0] = event.getAxisValue(MotionEvent.AXIS_LTRIGGER) > 0.35f ? 1 : 0;
                axisTrig[1] = event.getAxisValue(MotionEvent.AXIS_RTRIGGER) > 0.35f ? 1 : 0;
                buttons[6] = keyTrig[0] | axisTrig[0];
                buttons[7] = keyTrig[1] | axisTrig[1];
                padConnected = true;
                lastPadEventMs = SystemClock.uptimeMillis();
            }
            return true;
        }
        return super.dispatchGenericMotionEvent(event);
    }

    private static float deadzone(float v) {
        return Math.abs(v) < 0.08f ? 0f : Math.max(-1f, Math.min(1f, v));
    }

    private boolean hasAttachedGamepad() {
        int[] ids = InputDevice.getDeviceIds();
        for (int id : ids) {
            InputDevice dev = InputDevice.getDevice(id);
            if (dev == null || dev.isVirtual()) continue;
            int src = dev.getSources();
            boolean isGamepad = (src & InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD;
            if (isGamepad) {
                String name = dev.getName() != null ? dev.getName().toLowerCase(Locale.US) : "";
                if (name.contains("accelerometer") || name.contains("gyro") || name.contains("fingerprint")
                        || name.contains("touch") || name.contains("gpio") || name.contains("uinput")
                        || name.contains("sensor") || name.contains("headset") || name.contains("audio")
                        || name.contains("mouse") || name.contains("keyboard")) {
                    continue;
                }
                return true;
            }
        }
        return false;
    }

    String getPadStateJson() {
        StringBuilder sb = new StringBuilder(192);
        boolean hwPad = hasAttachedGamepad();
        long nowMs = SystemClock.uptimeMillis();
        synchronized (padLock) {
            if (!hwPad && padConnected && (nowMs - lastPadEventMs) > 4000L) {
                padConnected = false;
            }
            boolean effectiveConnected = padConnected || hwPad;
            sb.append("{\"connected\":").append(effectiveConnected)
                    .append(",\"timestamp\":").append(lastPadEventMs)
                    .append(",\"events\":").append(padEventCount)
                    .append(",\"buttons\":[");
            for (int i = 0; i < buttons.length; i++) {
                if (i > 0) sb.append(',');
                sb.append((buttons[i] != 0 || latchedDown[i] != 0) ? 1 : 0);
                latchedDown[i] = 0;
            }
            sb.append("],\"axes\":[");
            for (int i = 0; i < axes.length; i++) {
                if (i > 0) sb.append(',');
                sb.append(String.format(Locale.US, "%.4f", axes[i]));
            }
            sb.append("]}");
        }
        return sb.toString();
    }

    private static final class PocketPadBridge {
        private final MainActivity a;
        PocketPadBridge(MainActivity a) { this.a = a; }
        @JavascriptInterface public String getStateJson() { return a.getPadStateJson(); }
    }

    private static final class PocketAdsBridge {
        private final MainActivity a;
        PocketAdsBridge(MainActivity a) { this.a = a; }
        @JavascriptInterface public boolean isEnabled() { return a.adsEnabled; }
        @JavascriptInterface public void setEnabled(boolean enable) { a.setAdsEnabledNative(enable); }
        @JavascriptInterface public void showBanner() { a.showBannerNative(); }
        @JavascriptInterface public void hideBanner() { a.hideBannerNative(); }
        @JavascriptInterface public boolean showInterstitial() { return a.showInterstitialNative(); }
        @JavascriptInterface public void showRewarded() { a.showRewardedNative(); }
    }

    private static final class PocketWaymarkBridge {
        private final MainActivity a;
        PocketWaymarkBridge(MainActivity a) { this.a = a; }
        @JavascriptInterface public void startLogin() { a.startWaymarkLoginNative(); }
        @JavascriptInterface public String getBlob() { return a.getWaymarkBlobNative(); }
        @JavascriptInterface public void setBlob(String blob) { a.setWaymarkBlobNative(blob); }
        @JavascriptInterface public void clearBlob() { a.clearWaymarkBlobNative(); }
    }

    void applyOrientationNative(String mode) {
        String norm = mode == null ? "landscape" : mode.trim().toLowerCase(Locale.US);
        if (!"portrait".equals(norm) && !"auto".equals(norm)) norm = "landscape";
        orientationMode = norm;
        getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit().putString(PREF_ORIENTATION, norm).apply();
        final int target = "portrait".equals(norm)
                ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT
                : ("auto".equals(norm)
                    ? ActivityInfo.SCREEN_ORIENTATION_FULL_SENSOR
                    : ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE);
        runOnUiThread(() -> setRequestedOrientation(target));
    }

    String getOrientationNative() {
        return orientationMode;
    }

    private static final class PocketDisplayBridge {
        private final MainActivity a;
        PocketDisplayBridge(MainActivity a) { this.a = a; }
        @JavascriptInterface public String getOrientation() { return a.getOrientationNative(); }
        @JavascriptInterface public void setOrientation(String mode) { a.applyOrientationNative(mode); }
    }

    private static final class PocketVoiceBridge {
        private final MainActivity a;
        PocketVoiceBridge(MainActivity a) { this.a = a; }
        // Always true: the native mic flow can ALWAYS prompt for RECORD_AUDIO and falls back to the
        // RecognizerIntent dialog when no continuous SpeechRecognizer service exists (AOSP handhelds).
        @JavascriptInterface public boolean isSupported() { return true; }
        @JavascriptInterface public boolean isRecognitionAvailable() { return SpeechRecognizer.isRecognitionAvailable(a); }
        @JavascriptInterface public boolean hasPermission() { return a.hasMicPermission(); }
        @JavascriptInterface public String getPermissionState() { return a.getMicPermissionState(); }
        @JavascriptInterface public void requestPermission() { a.requestMicPermissionNative(); }
        @JavascriptInterface public void openAppSettings() { a.openAppSettingsNative(); }
        @JavascriptInterface public void start() { a.startVoiceNative(); }
        @JavascriptInterface public void stop() { a.stopVoiceNative(); }
    }

    private static final class OfflineAssetClient extends WebViewClient {
        private final AssetManager assets;
        OfflineAssetClient(AssetManager assets) { this.assets = assets; }

        private String mimeFor(String p) {
            String lp = p.toLowerCase(Locale.US);
            if (lp.endsWith(".html")) return "text/html";
            if (lp.endsWith(".css")) return "text/css";
            if (lp.endsWith(".js") || lp.endsWith(".mjs")) return "application/javascript";
            if (lp.endsWith(".json")) return "application/json";
            if (lp.endsWith(".png")) return "image/png";
            if (lp.endsWith(".jpg") || lp.endsWith(".jpeg")) return "image/jpeg";
            if (lp.endsWith(".svg")) return "image/svg+xml";
            if (lp.endsWith(".mp4")) return "video/mp4";
            if (lp.endsWith(".m4a")) return "audio/mp4";
            if (lp.endsWith(".mp3")) return "audio/mpeg";
            if (lp.endsWith(".ogg")) return "audio/ogg";
            if (lp.endsWith(".wav")) return "audio/wav";
            if (lp.endsWith(".md")) return "text/markdown";
            return "application/octet-stream";
        }

        private byte[] readAll(InputStream in) throws IOException {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) >= 0) out.write(buf, 0, n);
            return out.toByteArray();
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            super.onPageFinished(view, url);
            view.evaluateJavascript("window.dispatchEvent(new Event('resize'));", null);
            view.postDelayed(() -> view.evaluateJavascript("window.dispatchEvent(new Event('resize'));", null), 250L);
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (request == null || request.getUrl() == null) return null;
            String host = request.getUrl().getHost();
            if (!APP_HOST.equals(host)) return super.shouldInterceptRequest(view, request);

            String path = request.getUrl().getPath();
            if (path == null || path.isEmpty() || "/".equals(path)) path = "/index.html";
            if (path.startsWith("/")) path = path.substring(1);
            if (path.contains("..")) return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden", null, new ByteArrayInputStream(new byte[0]));

            // Serve shared-ui tokens cleanly from bundled www/shared-ui/
            String assetPath = "www/" + path;
            try (InputStream in = assets.open(assetPath)) {
                String mime = mimeFor(path);
                String range = request.getRequestHeaders() != null ? request.getRequestHeaders().get("Range") : null;
                if (range != null && range.startsWith("bytes=") && (mime.startsWith("video/") || mime.startsWith("audio/"))) {
                    byte[] data = readAll(in);
                    int total = data.length;
                    String spec = range.substring(6).split(",")[0].trim();
                    String[] parts = spec.split("-", -1);
                    int start = parts[0].isEmpty() ? 0 : Integer.parseInt(parts[0]);
                    int end = (parts.length > 1 && !parts[1].isEmpty()) ? Math.min(total - 1, Integer.parseInt(parts[1])) : total - 1;
                    if (start < 0 || start >= total || end < start) start = 0;
                    int len = end - start + 1;
                    Map<String, String> hdrs = new HashMap<>();
                    hdrs.put("Accept-Ranges", "bytes");
                    hdrs.put("Content-Range", "bytes " + start + "-" + end + "/" + total);
                    hdrs.put("Content-Length", String.valueOf(len));
                    return new WebResourceResponse(mime, null, 206, "Partial Content", hdrs, new ByteArrayInputStream(data, start, len));
                }
                byte[] all = readAll(in);
                return new WebResourceResponse(mime, mime.startsWith("text/") || mime.contains("javascript") || mime.contains("json") ? "UTF-8" : null, new ByteArrayInputStream(all));
            } catch (IOException e) {
                return null;
            }
        }
    }

    @Override
    protected void onPause() {
        if (bannerView != null) bannerView.pause();
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        if (bannerView != null) bannerView.resume();
        // Returning from App Settings / permission dialog → let the web UI refresh mic state silently
        emitVoiceEvent("permission-state", getMicPermissionState());
    }

    @Override
    protected void onDestroy() {
        voiceListening = false;
        destroyRecognizer();
        if (bannerView != null) bannerView.destroy();
        if (webView != null) webView.destroy();
        super.onDestroy();
    }
}
