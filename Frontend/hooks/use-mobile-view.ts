"use client"

import { useSyncExternalStore } from 'react'

// Comparte el corte md de las listas. La tabla se conserva en el servidor y
// durante la hidratación inicial; después se elige una sola presentación.
const mobileQuery = '(max-width: 47.999rem)'
const desktopSnapshot = () => false
const mobileSnapshot = () => window.matchMedia(mobileQuery).matches

function subscribe(onChange: () => void) {
  const media = window.matchMedia(mobileQuery)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function useMobileView() {
  return useSyncExternalStore(subscribe, mobileSnapshot, desktopSnapshot)
}
