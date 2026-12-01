import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const haptics = {
  /**
   * Disparo ligero: pulsaciones de teclado numérico, botones secundarios, tabs.
   */
  async light() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
      } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
    } catch {
      // Fallback silencioso si el hardware o navegador no soporta vibración
    }
  },

  /**
   * Disparo medio: toggle de estado, confirmaciones secundarias.
   */
  async medium() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Medium });
      } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(25);
      }
    } catch {
      // Silencioso
    }
  },

  /**
   * Éxito: guardar transacción, completar calibración, crear cuenta.
   */
  async success() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Success });
      } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([15, 50, 20]);
      }
    } catch {
      // Silencioso
    }
  },

  /**
   * Advertencia / Error: validación fallida, borrado impedido.
   */
  async warning() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.notification({ type: NotificationType.Warning });
      } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([30, 40, 30]);
      }
    } catch {
      // Silencioso
    }
  },

  /**
   * Cambio de selección (rueda, switch, segment control).
   */
  async selection() {
    try {
      if (Capacitor.isNativePlatform()) {
        await Haptics.selectionStart();
        await Haptics.selectionChanged();
        await Haptics.selectionEnd();
      } else if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(8);
      }
    } catch {
      // Silencioso
    }
  },
};
