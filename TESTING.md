# Browser Testing Guide for AutoCap

## Overview

This document provides a comprehensive guide for testing AutoCap's browser compatibility claims.

## Testing Approach

1. Deploy the test harness to a publicly accessible URL (or use BrowserStack's local testing)
2. Access `index.html` on each browser version
3. Verify functionality and record results

## Critical Browser Versions to Test

### Priority 1: Minimum Version Claims (MUST TEST)

These are the oldest versions claimed to be supported. **Critical to verify.**

#### Desktop

| Browser | Version | OS | Notes |
|---------|---------|-----|-------|
| **Safari** | **14.0** | macOS Big Sur | Oldest Safari claimed. Test on macOS 11 |
| **Chrome** | **90** | Windows 10 | Released April 2021 |
| **Firefox** | **88** | Windows 10 | Released April 2021 |
| **Edge** | **90** | Windows 10 | Chromium-based, released April 2021 |
| **Opera** | **76** | Windows 10 | Chromium-based |

#### Mobile

| Browser | Version | Device | OS Version | Notes |
|---------|---------|--------|------------|-------|
| **Safari** | **14.0** | iPhone 12 | iOS 14.0 | Oldest iOS Safari claimed |
| **Chrome** | **90** | Samsung Galaxy S21 | Android 11 | Oldest Chrome for Android |
| **Samsung Internet** | **14.0** | Samsung Galaxy S20 | Android 11 | Oldest Samsung Internet claimed |

### Priority 2: Chinese Browsers (SHOULD TEST)

These browsers are specifically called out in the README but are harder to verify.

| Browser | Version | Device/OS | Notes |
|---------|---------|-----------|-------|
| **WeChat In-App Browser** | Latest | iPhone (iOS 14+) | Open URL in WeChat app |
| **WeChat In-App Browser** | Latest | Android (11+) | Open URL in WeChat app |
| **UC Browser** | **12+** | Android 11+ | Minimum version claimed |
| **UC Browser** | Latest | Android | Test latest version |
| **QQ Browser** | Latest | Android 11+ | No specific version claimed |
| **360 Secure Browser** | Latest | Windows 10 | May require Chinese Windows or special setup |
| **Baidu Browser** | Latest | Windows 10 | May require Chinese Windows |

### Priority 3: Latest Versions (REGRESSION CHECK)

Test the latest version of each browser to ensure no regressions.

| Browser | Version | OS | Notes |
|---------|---------|-----|-------|
| Chrome | Latest | Windows 11, macOS | Should always work |
| Safari | Latest | macOS Ventura+ | Test latest macOS |
| Safari | Latest | iOS 17+ | Test latest iOS |
| Firefox | Latest | Windows 11, macOS | Should always work |
| Edge | Latest | Windows 11 | Chromium-based |
| Samsung Internet | Latest | Android | Latest Android device |

## Test Procedure

For **each browser version**, perform these tests:

### 1. Initial Load Test
- [ ] Open the test harness URL
- [ ] Verify the page loads without JavaScript errors
- [ ] Check browser console for any errors (F12 or Cmd+Option+I)
- [ ] Verify "Status" shows as "inactive" initially

### 2. Start Tracking
- [ ] Click "Start Tracking" button
- [ ] Verify status changes to "active" (green)
- [ ] Verify Session ID appears (e.g., `a1b2c3d4-...`)
- [ ] Verify Session Start time is displayed
- [ ] Check Event Log panel for a `session_start` event

### 3. Click Tracking
- [ ] Click "Click Me #1" button
- [ ] Verify a `click` event appears in Event Log
- [ ] Click "Click Me #2" button (click on the underlined span inside)
- [ ] Verify the click is tracked correctly (should capture button, not span)
- [ ] Click anywhere else on the page
- [ ] Verify clicks are being tracked
- [ ] Check "Clicks" counter increments

### 4. Input Tracking
- [ ] Type in the "Regular Text Input" field
- [ ] Stop typing for 1 second
- [ ] Verify an `input` event appears in Event Log
- [ ] Verify `input_length` field shows character count (not actual value)
- [ ] Type in the "Password Field"
- [ ] Verify password value is **NOT** logged (only metadata)
- [ ] Check "Inputs" counter increments

### 5. SPA Navigation
- [ ] Click "Home" link
- [ ] Verify a `page_load` event appears
- [ ] Click "About" link
- [ ] Verify another `page_load` event with new `url_path`
- [ ] Click browser back button
- [ ] Verify `page_load` event fires
- [ ] Check "Page Loads" counter increments
- [ ] Verify "Current URL" display updates

### 6. Exit Event
- [ ] Click "Simulate Exit" button
- [ ] Verify a `page_exit` event appears in Event Log
- [ ] Check `last_interaction` field is populated
- [ ] Check "Exits" counter increments

### 7. Event Payload Validation
- [ ] Click any event in the Event Log
- [ ] Verify the JSON structure looks correct
- [ ] Check for these fields:
  - `event_id` (UUID format)
  - `event_type` (click, input, page_load, etc.)
  - `session_id` (UUID format)
  - `ts` (timestamp in milliseconds)
  - `ts_iso` (ISO 8601 format)
  - `url_host` and `url_path` (normalized URLs)
  - `ua_hash` or `ua_full` (browser metadata)
  - `viewport_w` and `viewport_h`

### 8. Stop Tracking
- [ ] Click "Stop Tracking" button
- [ ] Verify status changes to "inactive" (red)
- [ ] Click a button or type in an input
- [ ] Verify no new events are logged

### 9. Export Events
- [ ] Click "Export Events" button
- [ ] Verify a JSON file downloads
- [ ] Open the file and verify it contains valid JSON
