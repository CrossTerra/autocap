# AutoCap

Privacy-compliant auto-capture event tracking library focused on exit point analysis. Framework-agnostic and built for global browser compatibility.

## Features

- ✅ **Exit Point Detection** - Track where users leave
- ✅ **High-Granularity Input Tracking** - Track input events without storing values (PII-safe)
- ✅ **Click/Tap Tracking** - Comprehensive click event capture with link URL and text content
- ✅ **Session Management** - Unique session IDs, timing, duration
- ✅ **SPA Navigation** - Track page loads in single-page applications
- ✅ **Dynamic Elements** - Works with dynamically created DOM elements via event delegation
- ✅ **Privacy-First** - No PII collection, complies with global privacy regulations (GDPR, PIPL, CCPA)
- ✅ **Global Browser Compatible** - Works across modern browsers including Chrome, Safari, Firefox, Edge, Opera, Samsung Internet, WeChat, UC, QQ, 360, Baidu
- ✅ **Lean** - < 5KB gzipped bundle size

## Installation

```bash
npm install autocap
# or
yarn add autocap
```

## Quick Start

### Next.js (App Router)

```typescript
// app/layout.tsx or app/tracking-provider.tsx
'use client'

import { useEffect } from 'react'
import { Tracker } from 'autocap'

export function TrackingProvider({ children }) {
  useEffect(() => {
    const tracker = new Tracker({
      endpoint: '/api/track', // Your API endpoint
      trackClicks: true,
      trackInputs: true,
      sanitizeUrls: true
    })
    
    tracker.start()
    
    return () => {
      tracker.stop()
    }
  }, [])
  
  return <>{children}</>
}
```

### Next.js (Pages Router)

```typescript
// pages/_app.tsx
import { useEffect } from 'react'
import { Tracker } from 'autocap'

export default function App({ Component, pageProps }) {
  useEffect(() => {
    const tracker = new Tracker({
      endpoint: '/api/track',
      trackClicks: true,
      trackInputs: true
    })
    tracker.start()
    return () => tracker.stop()
  }, [])
  
  return <Component {...pageProps} />
}
```

### Vanilla JavaScript

```html
<script src="/autocap.umd.js"></script>
<script>
  const tracker = new AutoCap.Tracker({
    endpoint: 'https://your-api.com/track',
    trackClicks: true,
    trackInputs: true
  })
  tracker.start()
</script>
```

## Configuration

```typescript
interface TrackerConfig {
  // Session
  sessionStorage?: 'sessionStorage' | 'memory' | 'none'
  sessionTimeout?: number // milliseconds
  
  // Events
  trackClicks?: boolean
  trackInputs?: boolean
  trackScroll?: boolean
  trackVisibility?: boolean
  trackForms?: boolean
  
  // Throttling
  inputThrottle?: number // milliseconds
  scrollThrottle?: number // milliseconds
  clickThrottle?: number // milliseconds
  
  // Privacy
  sanitizeUrls?: boolean
  excludeQueryParams?: boolean
  safelist?: string[] // CSS selectors to exclude
  
  // Data
  maxEventsInMemory?: number
  flushInterval?: number // milliseconds
  endpoint?: string // Server endpoint
  
  // Compatibility
  enablePolyfills?: boolean
}
```

## Test Harness

A test harness is included to help you test and debug AutoCap. To run it:

1. Build the library:
   ```bash
   npm run build
   ```

2. Start a local server in the root directory:
   ```bash
   npx serve
   ```

3. Open `index.html` in your browser (the server will typically show the URL, usually `http://localhost:3000`)

The test harness provides:
- Interactive testing of click, input, and page navigation events
- Real-time event log display
- Configuration options
- Event export functionality
- SPA navigation simulation

**Note:** Using a local server (like `npx serve`) is recommended over opening the file directly (`file://`) because some features like `pushState` work better with HTTP.

## Server-Side Implementation

AutoCap sends events to your configured endpoint. Here's how to handle them:

### Request Format

- **Method**: `POST`
- **Content-Type**: `application/json` (for regular events via `fetch`)
- **Body**: Single `EventPayload` object as JSON string
- **Special Case**: Exit events use `navigator.sendBeacon()` which sends plain text (no Content-Type header)

Events are sent individually (one per request) every 5 seconds (configurable via `flushInterval`), or immediately for exit events.

### Next.js Route Handler Example

```typescript
// app/api/track/route.ts (App Router)
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    // Handle both JSON (fetch) and plain text (sendBeacon)
    let event: any
    
    const contentType = request.headers.get('content-type')
    if (contentType?.includes('application/json')) {
      event = await request.json()
    } else {
      // sendBeacon sends as plain text
      const text = await request.text()
      event = JSON.parse(text)
    }
    
    // Log to stdout (will appear in your server logs)
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      event: event
    }))
    
    // Optional: Add your own processing here
    // - Store in database
    // - Send to analytics service
    // - Filter/transform data
    
    return NextResponse.json({ success: true }, { status: 200 })
  } catch (error) {
    console.error('Error processing tracking event:', error)
    return NextResponse.json(
      { error: 'Invalid request' },
      { status: 400 }
    )
  }
}
```

```typescript
// pages/api/track.ts (Pages Router)
import type { NextApiRequest, NextApiResponse } from 'next'

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }
  
  try {
    // Handle both JSON (fetch) and plain text (sendBeacon)
    let event: any
    
    if (req.headers['content-type']?.includes('application/json')) {
      event = req.body
    } else {
      // sendBeacon sends as plain text
      event = JSON.parse(req.body)
    }
    
    // Log to stdout
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      event: event
    }))
    
    res.status(200).json({ success: true })
  } catch (error) {
    console.error('Error processing tracking event:', error)
    res.status(400).json({ error: 'Invalid request' })
  }
}
```

### Important Notes

- **Exit Events**: Use `navigator.sendBeacon()` which sends plain text without `Content-Type` header. Your server must handle both JSON and plain text.
- **Individual Events**: Each event is sent in a separate request (not batched).
- **Silent Failures**: The client silently fails if requests fail to avoid breaking user experience.
- **Keepalive**: Regular events use `fetch` with `keepalive: true` for reliability.

## Event Payload Structure

```typescript
interface EventPayload {
  // Session
  sessionId: string
  sessionStartTime: number
  eventTimestamp: number
  timeSinceSessionStart: number
  
  // Event
  eventType: 'click' | 'input' | 'page_load' | 'page_exit' | 'scroll' | 'visibility'
  
  // Location
  url: string // Sanitized
  referrer: string // Sanitized
  pageTitle: string
  
  // Event-specific data
  data: {
    // Click events
    element?: {
      tagName: string
      id?: string // Sanitized
      className?: string // Sanitized
      textLength?: number // Not content
      coordinates?: { x: number; y: number }
      linkUrl?: string // URL of clicked link (sanitized, for <a> tags only)
      linkText?: string // Text content of clicked link (limited to 200 chars, for <a> tags only)
      buttonText?: string // Text content of clicked button (limited to 200 chars, for <button> and input[type="button/submit"] only)
    }
    
    // Input events
    inputType?: string
    inputLength?: number // Length only, not value
    fieldName?: string // Sanitized
    
    // Exit events
    lastInteraction?: string
    timeOnPage?: number
    exitElement?: { ... }
  }
  
  // Browser metadata (non-PII)
  browser: {
    userAgent: string
    viewport: { width: number; height: number }
    language: string
    timezone: string
  }
}
```

## Privacy & Compliance

AutoCap is designed to comply with global privacy regulations (GDPR, PIPL, CCPA):

- ✅ **No Input Values** - Never stores input field values
- ✅ **No PII** - Sanitizes URLs, field names, and element data
- ✅ **Metadata Only** - Only collects non-identifying metadata
- ✅ **Data Localization** - Configure endpoint to store data in your preferred region

## Browser Compatibility

Written to be compatible with:
- ✅ Chrome 90+
- ✅ Safari 14+
- ✅ Firefox 88+
- ✅ Edge 90+
- ✅ Opera 76+
- ✅ Samsung Internet 14+
- ✅ WeChat In-App Browser
- ✅ UC Browser 12+
- ✅ QQ Browser
- ✅ 360 Secure Browser
- ✅ Baidu Browser

**Note:** The library uses feature detection and graceful degradation. If `fetch` and/or `navigator.sendBeacon` are unavailable, events will not be sent to your endpoint. All operations are wrapped in try-catch blocks to prevent errors from breaking your application.

## License

MIT

