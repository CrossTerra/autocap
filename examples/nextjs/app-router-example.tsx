/**
 * Next.js App Router Integration Example
 */

'use client'

import { useEffect } from 'react'
import { Tracker } from '../../../src/index'

export function TrackingProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Initialize tracker only on client side
    const tracker = new Tracker({
      endpoint: '/api/track', // Your API endpoint
      trackClicks: true,
      trackInputs: true,
      trackScroll: false, // Optional
      sanitizeUrls: true, // Remove query params (PII protection)
      safelist: [
        'input[type="password"]',
        'input[type="email"]' // Exclude sensitive fields
      ],
      maxEventsInMemory: 100,
      flushInterval: 5000 // Flush every 5 seconds
    })
    
    // Start tracking
    tracker.start()
    
    // Cleanup on unmount
    return () => {
      tracker.stop()
    }
  }, [])
  
  return <>{children}</>
}

// Usage in app/layout.tsx:
// import { TrackingProvider } from '@/components/tracking-provider'
// 
// export default function RootLayout({ children }) {
//   return (
//     <html>
//       <body>
//         <TrackingProvider>{children}</TrackingProvider>
//       </body>
//     </html>
//   )
// }

