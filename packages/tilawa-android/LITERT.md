# Tilawa Android — LiteRT (`3.0.0-litert`)

This branch replaces `onnxruntime-android` (`36.4 MB` arm64 / `25.9 MB` armv7) with **`com.google.ai.edge.litert:litert:2.5.0`** (`6.4 MB` arm64 / `4.1 MB` armv7) and accelerates Kaldi 80-dim log-mel `Fbank` inside `libtilawa.so` (QuickJS C binding).

## What Changed

1. **`LiteRtRuntime.kt` + `Engine.kt`:**
   - Runs `stream_int8.tflite` on XNNPACK with ping-pong native `ByteBuffer` state pinning (zero QuickJS JNI copies for the 80 streaming states).
   - Runs 4-bucket `verifier_multi_int8.tflite` (`verify_100`, `verify_200`, `verify_400`, `verify_600` up to 6.0 s, matching `MAX_VERIFIER_FRAMES_10MS = 600`).
2. **`tilawa_jni.c` + `fbank.ts`:**
   - Adds optional `globalThis.__fbank` C FFT/mel implementation (`+4 KB` in `libtilawa.so`) that cuts pure-JS Fbank overhead on Android by ~2× end-to-end (`8–15× RT` on normal ayahs, 1 thread).
3. **`build.gradle.kts`:**
   - Swaps `onnxruntime-android` for `com.google.ai.edge.litert:litert:2.5.0` and sets default version suffix `-litert` (`dev.tilawa:tilawa-android:3.0.0-litert`).

## Model Files

Published under MIT at `https://huggingface.co/Abdelkareem/tilawa-v6-litert`:
- `stream_int8.tflite` (`25.25 MB`) + `stream_manifest.json`
- `verifier_multi_int8.tflite` (`15.87 MB`, 4 buckets: `100 / 200 / 400 / 600`) + `verifier_manifest.json`

## Build Local AAR (for Flutter / Android)

```bash
cd packages/tilawa-core && npm ci && npm run build
cd ../tilawa-android && ./gradlew :tilawa-android:publishAllPublicationsToLocalRepository
```

### Optional precomputed vocabulary

With an engine pin that supports the precomputed vocabulary, build the Android bundle from the same checkout as the AAR:

```bash
cd packages/tilawa-core && npm run build:embedded -- --android
cd ../tilawa-android && ./gradlew :tilawa-android:assembleRelease -Ptilawa.androidVocabulary=true
```

This moves the vocabulary lookup table out of the first live mistake check. The loader checks the reference checksum even on cache hits. Without the Gradle option, the AAR uses the standard embedded bundle.

To try the native word search with a matching engine pin, add `-Ptilawa.nativeSearch=true`. This is independent of the vocabulary option. The default build keeps the JavaScript search.

## Verified On-Device (`OPD2415`, `arm64-v8a`, Android SDK 37)

- **20 / 20** exact clip-by-clip parity vs shipped ONNX INT8 (6 children ≤ 12, 4 women, 5 clean memorization, 5 long 44–114 s mistake clips).
- **8.5 MB** signed arm64 APK (`extractNativeLibs="false"`).
- **4.8–5.3 ms** per 320 ms streaming chunk (`~60× RT` on 1T); **`6.0× RT`** across 8.9 min stress run (`8–15× RT` on normal ayahs).
