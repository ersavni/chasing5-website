import { useSyncExternalStore } from 'react'

export const eventName = 'chasing5:navigate'
export const locationPath = () => window.location.pathname.replace(/\/$/, '') || '/'
export function navigate(to) {
  if (locationPath() === to) return
  window.history.pushState(null, '', to)
  window.dispatchEvent(new Event(eventName))
  window.scrollTo(0, 0)
  requestAnimationFrame(() => document.querySelector('main h1')?.focus({ preventScroll: true }))
}
function subscribe(callback) {
  window.addEventListener('popstate', callback)
  window.addEventListener(eventName, callback)
  return () => {
    window.removeEventListener('popstate', callback)
    window.removeEventListener(eventName, callback)
  }
}
export const usePath = () => useSyncExternalStore(subscribe, locationPath)
