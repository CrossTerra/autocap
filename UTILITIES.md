# AutoCap Server-Side Utilities

Privacy-safe logging utilities from AutoCap that match the client-side event format.

## Installation

```bash
npm install autocap
```

## Import

```typescript
import { 
  // URL utilities
  parseUrl,
  parseReferrer, 
  derivePageId,
  sanitizeUrl,
  // Hashing utilities
  hashString,        // Fast non-cryptographic hash (djb2)
  hashStringSecure,  // Secure SHA-256 hash (async)
  // Other
  generateUUID
} from 'autocap';

// Types
import type { ParsedUrl } from 'autocap';
```

## Quick Reference

### URL Normalization

```typescript
// Parse URL into components
parseUrl('https://example.com/products/123?foo=bar')
// → { host: 'example.com', path: '/products/123', raw: 'https://...' }

// Parse referrer
parseReferrer('https://google.com/search')
// → { host: 'google.com', path: '/search' }

// Remove query params and hash
sanitizeUrl('https://example.com/path?foo=bar#hash')
// → 'https://example.com/path'

// Derive stable page ID
derivePageId('/products/123/details')  // → 'products'
derivePageId('/')                      // → 'home'
derivePageId('/en/products')          // → 'en'
```

### Hashing Functions

```typescript
// Fast hash (sync) - for user agents, non-sensitive data
hashString('Mozilla/5.0...')  // → 'xxh3:1a2b3c4d'

// Secure hash (async) - for PII (emails, IPs, etc.)
await hashStringSecure('user@example.com')  // → 'sha256:7f8e9d0c1b2a3f4e'
await hashStringSecure('192.168.1.1')       // → 'sha256:...'

// For comma-separated IPs (e.g., x-forwarded-for header)
const ip = req.headers.get('x-forwarded-for');
const firstIp = ip?.split(',')[0]?.trim();
await hashStringSecure(firstIp || 'unknown')  // → 'sha256:...'
```

### Other Utilities

```typescript
// Generate UUID v4
generateUUID()  // → 'a1b2c3d4-5e6f-7a8b-9c0d-1e2f3a4b5c6d'
```

## Complete Example

```typescript
import { 
  parseUrl, 
  parseReferrer, 
  derivePageId, 
  hashString,
  hashStringSecure,
  generateUUID 
} from 'autocap';

// Next.js App Router example
export async function POST(req: Request) {
  const urlData = parseUrl(req.url);
  const referrerData = parseReferrer(req.headers.get('referer'));
  
  // Extract first IP from x-forwarded-for
  const ipHeader = req.headers.get('x-forwarded-for');
  const firstIp = ipHeader?.split(',')[0]?.trim();
  
  const logEntry = {
    event_id: generateUUID(),
    event_type: 'server_request',
    ts: Date.now(),
    ts_iso: new Date().toISOString(),
    
    // URL normalization (matches AutoCap format)
    url_host: urlData.host,
    url_path: urlData.path,
    referrer_host: referrerData.host,
    referrer_path: referrerData.path,
    page_id: derivePageId(urlData.path),
    
    // Privacy-safe hashing
    ua_hash: hashString(req.headers.get('user-agent') || ''),
    ip_hash: await hashStringSecure(firstIp || 'unknown'),
  };
  
  console.log(JSON.stringify(logEntry));
  return Response.json({ success: true });
}
```

## Function Details

| Function | Sync/Async | Algorithm | Use Case | Output Format |
|----------|------------|-----------|----------|---------------|
| `hashString()` | Sync | djb2 | User agents, non-sensitive IDs | `'xxh3:1a2b3c4d'` |
| `hashStringSecure()` | Async | SHA-256 | PII (emails, IPs, phones) | `'sha256:...'` or `'unknown'` |
| `parseUrl()` | Sync | - | Any URL string | `{ host, path, raw? }` |
| `parseReferrer()` | Sync | - | Referrer URLs | `{ host, path? }` |
| `derivePageId()` | Sync | - | URL paths | `string` |
| `sanitizeUrl()` | Sync | - | Remove query/hash | `string` |
| `generateUUID()` | Sync | UUID v4 | Unique IDs | `string` |

## Key Benefits

- ✅ **Consistent Format**: Matches AutoCap's client-side event structure
- ✅ **Privacy-First**: Secure hashing for PII (IP, emails)
- ✅ **Low Cardinality**: URL normalization for efficient grouping/aggregation
- ✅ **Type-Safe**: Full TypeScript support
- ✅ **Universal**: Works in Node.js, Edge runtimes, and browsers
- ✅ **Simple API**: Just two hash functions for all use cases

