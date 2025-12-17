/**
 * Next.js Pages Router Integration Example
 */

import { useEffect } from 'react'
import { Tracker } from '../../../src/index'
import type { AppProps } from 'next/app'

export default function App({ Component, pageProps }: AppProps) {
  useEffect(() => {
    // Initialize tracker only on client side
    const tracker = new Tracker({
      endpoint: '/api/track',
      trackClicks: true,
      trackInputs: true,
      sanitizeUrls: true,
      safelist: ['input[type="password"]']
    })
    
    tracker.start()
    
    return () => {
      tracker.stop()
    }
  }, [])
  
  return <Component {...pageProps} />
}

// Usage: Place this in pages/_app.tsx

