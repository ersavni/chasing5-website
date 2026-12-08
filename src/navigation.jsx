import { eventName, locationPath } from './router.js'

export function Link({ to, onClick, ...props }) {
  return <a {...props} href={to} onClick={(event) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    if (locationPath() === to) return
    window.history.pushState(null, '', to)
    window.dispatchEvent(new Event(eventName))
    window.scrollTo(0, 0)
    requestAnimationFrame(() => document.querySelector('main h1')?.focus({ preventScroll: true }))
  }} />
}
