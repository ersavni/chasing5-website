import { useSyncExternalStore } from 'react'

export const eventName = 'chasing5:navigate'
export const locationPath = () => window.location.pathname.replace(/\/$/, '') || '/'
function subscribe(callback) {
  window.addEventListener('popstate', callback)
  window.addEventListener(eventName, callback)
  return () => {
    window.removeEventListener('popstate', callback)
    window.removeEventListener(eventName, callback)
  }
}
export const usePath = () => useSyncExternalStore(subscribe, locationPath)
