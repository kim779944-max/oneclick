#include <jni.h>
#include <android/asset_manager.h>
#include <android/asset_manager_jni.h>
#include <android/log.h>
#include <atomic>
#include <string>
#include "whisper.h"

static std::atomic<bool> g_stop{false};
static void quiet(ggml_log_level, const char *, void *) {}
static bool aborted(void *) { return g_stop.load(); }

extern "C" JNIEXPORT jlong JNICALL
Java_com_kts_thetongyeok_WhisperEar_load(JNIEnv *env, jclass, jobject am, jstring path) {
    whisper_log_set(quiet, nullptr);
    const char *p = env->GetStringUTFChars(path, nullptr);
    AAsset *a = AAssetManager_open(AAssetManager_fromJava(env, am), p, AASSET_MODE_STREAMING);
    env->ReleaseStringUTFChars(path, p);
    if (!a) return 0;
    whisper_model_loader l = {};
    l.context = a;
    l.read = [](void *c, void *out, size_t n) -> size_t {
        size_t got = 0;
        while (got < n) {
            int r = AAsset_read((AAsset *) c, (char *) out + got, n - got);
            if (r <= 0) break;
            got += (size_t) r;
        }
        return got;
    };
    l.eof = [](void *c) { return AAsset_getRemainingLength64((AAsset *) c) <= 0; };
    l.close = [](void *c) { AAsset_close((AAsset *) c); };
    whisper_context_params cp = whisper_context_default_params();
    cp.use_gpu = false;
    return (jlong) whisper_init_with_params(&l, cp);
}

extern "C" JNIEXPORT void JNICALL
Java_com_kts_thetongyeok_WhisperEar_halt(JNIEnv *, jclass, jboolean on) { g_stop = on; }

/* 한 줄에 "끝난 때(ms)\t글자". 바이트로 넘겨 자바에서 UTF-8 로 읽는다 */
extern "C" JNIEXPORT jbyteArray JNICALL
Java_com_kts_thetongyeok_WhisperEar_hear(JNIEnv *env, jclass, jlong h, jfloatArray pcm, jint n, jint threads) {
    whisper_context *ctx = (whisper_context *) h;
    whisper_full_params p = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    p.print_progress = p.print_realtime = p.print_timestamps = p.print_special = false;
    p.language = "en";
    p.n_threads = threads;
    p.no_context = true;
    p.suppress_nst = true;
    p.abort_callback = aborted;
    jfloat *d = env->GetFloatArrayElements(pcm, nullptr);
    int rc = whisper_full(ctx, p, d, n);
    env->ReleaseFloatArrayElements(pcm, d, JNI_ABORT);
    if (rc != 0) return nullptr;
    std::string s;
    for (int i = 0; i < whisper_full_n_segments(ctx); i++) {
        if (whisper_full_get_segment_no_speech_prob(ctx, i) > 0.8f) continue;
        s += std::to_string(whisper_full_get_segment_t1(ctx, i) * 10) + "\t" + whisper_full_get_segment_text(ctx, i) + "\n";
    }
    jbyteArray r = env->NewByteArray((jsize) s.size());
    env->SetByteArrayRegion(r, 0, (jsize) s.size(), (const jbyte *) s.data());
    return r;
}
