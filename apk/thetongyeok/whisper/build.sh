#!/bin/sh
# 쓰는 법: sh whisper/build.sh <whisper.cpp 소스 폴더> <SDK 폴더> <임시 빌드 폴더>
set -e
SRC="$1"; SDK="$2"; TMP="$3"; HERE="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"
C="$SDK/cmake/3.31.6/bin"; N="$SDK/ndk/28.2.13676358"
one() {
  "$C/cmake" -S "$HERE" -B "$TMP/$1" -G Ninja -DCMAKE_MAKE_PROGRAM="$C/ninja" -DCMAKE_TOOLCHAIN_FILE="$N/build/cmake/android.toolchain.cmake" \
    -DANDROID_ABI=arm64-v8a -DANDROID_PLATFORM=android-28 -DCMAKE_BUILD_TYPE=Release -DGGML_OPENMP=OFF -DGGML_NATIVE=OFF \
    -DGGML_CPU_ARM_ARCH="$2" -DWHISPER_SRC="$SRC" -DOUT="$1"
  "$C/cmake" --build "$TMP/$1" --target "$1" -j 5
  cp "$TMP/$1/lib$1.so" "$HERE/../app/src/main/jniLibs/arm64-v8a/"
}
one ktswh  armv8.2-a+dotprod+fp16          # 2019년 이후 고급 폰
one ktswh8 armv8.2-a+dotprod+fp16+i8mm     # 최신 폰(더 빠름)
