#!/usr/bin/env bash
set -euo pipefail

echo "==> 1/4 Instalando dependências React Native (mobile-rn/)..."
npm install --prefix mobile-rn --no-audit --no-fund

echo "==> 2/4 Validando TypeScript (lógica compartilhada + UI nativa)..."
npm run --prefix mobile-rn typecheck

echo "==> 3/4 Gerando projeto nativo Android (Expo Prebuild — sem WebView)..."
CI=1 npm run --prefix mobile-rn prebuild:android -- --no-install

echo "==> 4/4 Compilando APK Nativo Release 100% offline (Hermes + Gradle)..."
cd mobile-rn/android
chmod +x gradlew
./gradlew assembleRelease --no-daemon
cd ../..

mkdir -p release-apk
cp mobile-rn/android/app/build/outputs/apk/release/app-release.apk release-apk/CronicasDeThaisgard-native-offline.apk

echo ""
echo "APK Nativo (React Native, sem WebView) gerado em: release-apk/CronicasDeThaisgard-native-offline.apk"
