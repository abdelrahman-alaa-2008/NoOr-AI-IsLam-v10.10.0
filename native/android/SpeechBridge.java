package com.noor.islam;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;

public class SpeechBridge {
    private static final int REQ_RECORD_AUDIO = 9108;

    private final Activity act;
    private final WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private String lastLang = "ar-SA";

    public SpeechBridge(Activity activity, WebView wv) {
        this.act = activity;
        this.webView = wv;
    }

    @JavascriptInterface
    public boolean isAvailable() {
        try {
            return SpeechRecognizer.isRecognitionAvailable(act.getApplicationContext());
        } catch (Throwable ignored) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean hasAudioPermission() {
        return ContextCompat.checkSelfPermission(act.getApplicationContext(), Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestAudioPermission() {
        mainHandler.post(() -> {
            try {
                if (!hasAudioPermission()) {
                    ActivityCompat.requestPermissions(act, new String[]{Manifest.permission.RECORD_AUDIO}, REQ_RECORD_AUDIO);
                }
            } catch (Throwable ignored) {}
        });
    }

    @JavascriptInterface
    public void start(String lang) {
        final String targetLang = (lang == null || lang.trim().isEmpty()) ? "ar-SA" : lang.trim();
        lastLang = targetLang;
        mainHandler.post(() -> {
            if (!hasAudioPermission()) {
                ActivityCompat.requestPermissions(act, new String[]{Manifest.permission.RECORD_AUDIO}, REQ_RECORD_AUDIO);
                emitError("permission_required", "يرجى السماح بصلاحية الميكروفون أولاً");
                return;
            }
            if (!SpeechRecognizer.isRecognitionAvailable(act.getApplicationContext())) {
                emitError("unavailable", "خدمة التعرّف الصوتي غير متاحة على الجهاز");
                return;
            }
            stopInternal(true);
            try {
                recognizer = SpeechRecognizer.createSpeechRecognizer(act.getApplicationContext());
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {
                        listening = true;
                        emitEvent("ready", "");
                    }

                    @Override
                    public void onBeginningOfSpeech() {
                        listening = true;
                        emitEvent("start", "");
                    }

                    @Override
                    public void onRmsChanged(float rmsdB) {}

                    @Override
                    public void onBufferReceived(byte[] buffer) {}

                    @Override
                    public void onEndOfSpeech() {
                        listening = false;
                        emitEvent("end", "");
                    }

                    @Override
                    public void onError(int error) {
                        listening = false;
                        emitError(mapSpeechError(error), "تعذّر إتمام التعرّف الصوتي (رمز " + error + ")");
                    }

                    @Override
                    public void onResults(Bundle results) {
                        listening = false;
                        emitResults(results, true);
                    }

                    @Override
                    public void onPartialResults(Bundle partialResults) {
                        emitResults(partialResults, false);
                    }

                    @Override
                    public void onEvent(int eventType, Bundle params) {}
                });

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, targetLang);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, targetLang);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);
                recognizer.startListening(intent);
            } catch (Throwable t) {
                listening = false;
                emitError("start_failed", "تعذّر بدء الاستماع الصوتي");
            }
        });
    }

    @JavascriptInterface
    public void stop() {
        mainHandler.post(() -> stopInternal(false));
    }

    @JavascriptInterface
    public void cancel() {
        mainHandler.post(() -> stopInternal(true));
    }

    @JavascriptInterface
    public boolean isListening() {
        return listening;
    }

    private void stopInternal(boolean cancel) {
        listening = false;
        SpeechRecognizer r = recognizer;
        recognizer = null;
        if (r != null) {
            try {
                if (cancel) r.cancel();
                else r.stopListening();
            } catch (Throwable ignored) {}
            try {
                r.destroy();
            } catch (Throwable ignored) {}
        }
    }

    private void emitResults(Bundle bundle, boolean isFinal) {
        if (bundle == null) return;
        ArrayList<String> matches = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty()) return;
        try {
            JSONArray arr = new JSONArray();
            for (String s : matches) {
                if (s != null && !s.trim().isEmpty()) arr.put(s.trim());
            }
            if (arr.length() == 0) return;
            JSONObject payload = new JSONObject();
            payload.put("isFinal", isFinal);
            payload.put("lang", lastLang);
            payload.put("transcript", arr.getString(0));
            payload.put("alternatives", arr);
            evalJs("window.__noorSpeechResult&&window.__noorSpeechResult(" + JSONObject.quote(payload.toString()) + ")");
        } catch (Throwable ignored) {}
    }

    private void emitEvent(String type, String message) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("type", type);
            payload.put("lang", lastLang);
            payload.put("message", message);
            evalJs("window.__noorSpeechEvent&&window.__noorSpeechEvent(" + JSONObject.quote(payload.toString()) + ")");
        } catch (Throwable ignored) {}
    }

    private void emitError(String code, String message) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("code", code);
            payload.put("lang", lastLang);
            payload.put("message", message);
            evalJs("window.__noorSpeechError&&window.__noorSpeechError(" + JSONObject.quote(payload.toString()) + ")");
        } catch (Throwable ignored) {}
    }

    private void evalJs(final String js) {
        if (webView == null) return;
        mainHandler.post(() -> {
            try {
                webView.evaluateJavascript(js, null);
            } catch (Throwable ignored) {}
        });
    }

    private String mapSpeechError(int err) {
        switch (err) {
            case SpeechRecognizer.ERROR_AUDIO: return "audio";
            case SpeechRecognizer.ERROR_CLIENT: return "client";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission";
            case SpeechRecognizer.ERROR_NETWORK: return "network";
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "timeout";
            case SpeechRecognizer.ERROR_NO_MATCH: return "no_match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            case SpeechRecognizer.ERROR_SERVER: return "server";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "speech_timeout";
            default: return "unknown";
        }
    }
}
