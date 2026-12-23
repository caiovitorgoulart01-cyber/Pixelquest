import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.thaisgard.cronicas',
  appName: 'Crônicas de Thaisgard',
  webDir: 'dist',
  // Sem server.url: todo o jogo (JS, CSS, sprites, mapas e áudio) fica empacotado
  // 100% offline dentro do próprio arquivo APK, sem depender de nenhum site externo.
  android: {
    allowMixedContent: false,
    backgroundColor: '#10131a',
    webContentsDebuggingEnabled: false,
  },
};

export default config;
