import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.finly.finance',
  appName: 'Finly',
  webDir: 'dist',
  // El puente puede transportar copias privadas. Evitar registrar argumentos, incluso en debug.
  loggingBehavior: 'none',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#02192B',
    },
  },
};

export default config;
