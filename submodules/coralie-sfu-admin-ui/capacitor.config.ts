import { CapacitorConfig } from '@capacitor/cli';

// Purpose: Capacitor configuration for native builds.
// If you are an AI agent: This config enables web-first development with optional native builds.
//   Do not add platform-specific configs here unless explicitly requested.

const config: CapacitorConfig = {
  appId: 'com.coralie.sfu.admin',
  appName: 'Coralie SFU Admin',
  webDir: 'dist',
  server: {
    // Allow web to work standalone without Capacitor runtime
    androidScheme: 'https',
  },
};

export default config;
