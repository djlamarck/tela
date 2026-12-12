#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
SDK=${ANDROID_HOME:-/opt/android-sdk}
BT=${BUILD_TOOLS:-$SDK/build-tools/36.0.0}
API=${API_LEVEL:-36}
JAR=$SDK/platforms/android-$API/android.jar
OUT=build
rm -rf "$OUT" && mkdir -p "$OUT/compiled" "$OUT/classes" "$OUT/dex"
"$BT/aapt2" compile --dir res -o "$OUT/compiled"
"$BT/aapt2" link -o "$OUT/base.apk" -I "$JAR" \
  --manifest AndroidManifest.xml --min-sdk-version 24 --target-sdk-version 34 \
  --version-code 1 --version-name 1.0 \
  $(find "$OUT/compiled" -name '*.flat')
javac -source 11 -target 11 -classpath "$JAR" -d "$OUT/classes" $(find src -name '*.java')
"$BT/d8" --release --lib "$JAR" --min-api 24 --output "$OUT/dex" $(find "$OUT/classes" -name '*.class')
python3 - "$OUT" <<'PY'
import sys, zipfile
out = sys.argv[1]
with zipfile.ZipFile(f'{out}/base.apk', 'a', zipfile.ZIP_DEFLATED) as z:
    z.write(f'{out}/dex/classes.dex', 'classes.dex')
PY
"$BT/zipalign" -f -p 4 "$OUT/base.apk" "$OUT/aligned.apk"
if [ ! -f debug.keystore ]; then
  keytool -genkeypair -keystore debug.keystore -storepass teladebug -keypass teladebug \
    -alias tela -keyalg RSA -keysize 2048 -validity 10000 \
    -dname "CN=TELA,OU=App,O=TELA,L=SP,C=BR" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks debug.keystore --ks-pass pass:teladebug --key-pass pass:teladebug \
  --out "$OUT/TELA.apk" "$OUT/aligned.apk"
"$BT/apksigner" verify --print-certs "$OUT/TELA.apk" | head -3
mkdir -p ../dist
cp "$OUT/TELA.apk" ../dist/TELA.apk
echo "APK: $OUT/TELA.apk ($(stat -c%s "$OUT/TELA.apk") bytes)"
