import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.finly.finance',
  appName: 'Finly',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      style: 'Dark' as any,
      backgroundColor: '#05070A',
    },
  },
};

export default config;
