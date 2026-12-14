const sessionMarker = 'wayoflight-had-session'

// This tab-local hint controls the expiry message. The server still verifies every session.
export function markSession(active: boolean) {
  try {
    const hadSession = sessionStorage.getItem(sessionMarker) === 'yes'
    if (active) sessionStorage.setItem(sessionMarker, 'yes')
    else sessionStorage.removeItem(sessionMarker)
    return hadSession
  } catch {
    return false
  }
}
