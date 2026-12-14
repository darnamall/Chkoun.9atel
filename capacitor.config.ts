import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.studio.chkoun9atel',
  appName: 'شكون القاتل؟',
  webDir: 'dist',
  server: {
    // The game stays hosted online so its Express/WebSocket multiplayer server remains active.
    url: 'https://chkoun9atel.ai.studio/',
    cleartext: false,
    allowNavigation: ['chkoun9atel.ai.studio'],
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
