import { navigate } from './router.js'

export function Link({ to, onClick, ...props }) {
  return <a {...props} href={to} onClick={(event) => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(to)
  }} />
}
