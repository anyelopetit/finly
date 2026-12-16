import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { App as NativeApp } from '@capacitor/app'
import { useCurrencyStore, useUIStore } from '@/store'
import { useDataStore } from '@/store/dataStore'
import { isAndroid, readNativeDraft } from '@/lib/nativeDraft'

export function AndroidLifecycle() {
  const navigate = useNavigate()
  const location = useLocation()
  const path = useRef(location.pathname)
  path.current = location.pathname
  const restored = useRef(false)

  useEffect(() => {
    if (!isAndroid()) return
    if (!restored.current && !useDataStore.getState().isDemoMode && useDataStore.getState().accounts.length && readNativeDraft()) {
      restored.current = true
      useUIStore.getState().openAddTransaction()
    }
    const back = NativeApp.addListener('backButton', () => {
      const ui = useUIStore.getState()
      if (ui.isPlusSheetOpen) ui.closePlusSheet()
      else if (document.querySelector('[role="dialog"][aria-modal="true"]') || ui.isAddTransactionOpen) {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      } else if (ui.refundTarget) ui.closeRefund()
      else if (window.history.state?.idx > 0) navigate(-1)
      else if (path.current !== '/') navigate('/', { replace: true })
      else void NativeApp.minimizeApp()
    })
    const active = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) void useCurrencyStore.getState().syncRates()
    })
    return () => {
      void back.then((listener) => listener.remove())
      void active.then((listener) => listener.remove())
    }
  }, [navigate])
  return null
}
