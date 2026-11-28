# AGRONEX Animation Coverage Matrix

## Comprehensive Mapping of the 10 Animation Principles across Platform Routes

| Route / Component                   | UI Element                   | Principle Applied                          | CSS / TS Utility                        | Trigger Condition                 | Reduced-Motion Behavior              |
| :---------------------------------- | :--------------------------- | :----------------------------------------- | :-------------------------------------- | :-------------------------------- | :----------------------------------- |
| **All Routes (`AppShell.tsx`)**     | Main Navigation Links        | **Principle 1 (Squash & Stretch)**         | `btn-press active:scale-95`             | User clicks navigation link       | Immediate route change, no scale     |
| **All Routes (`AppShell.tsx`)**     | Brand Logo Badge             | **Principle 8 (Secondary Action)**         | `group-hover:rotate-[-3deg]`            | Hover on brand header             | Instant appearance, no rotation      |
| **All Routes (`AppShell.tsx`)**     | Language Selector Menu       | **Principle 4 (Pose to Pose)**             | `motion-dialog-enter`                   | User clicks language button       | Instant appearance, opacity fade     |
| **All Routes (`AppShell.tsx`)**     | Mobile Menu Drawer           | **Principle 4 & 6 (Slow In/Out)**          | `motion-drawer-enter`                   | User clicks mobile hamburger      | Instant slide-in with 0ms transition |
| **All Routes (`AppShell.tsx`)**     | Status Bar Indicator         | **Principle 8 (Secondary Action)**         | `motion-secondary-badge`                | Continuous operational state      | Solid static indicator dot           |
| **Landing (`index.tsx`)**           | Hero Content Container       | **Principle 6 (Slow In/Out)**              | `animate-rise`                          | Initial page mount                | Instant render at 100% opacity       |
| **Landing (`index.tsx`)**           | Stakeholder Cards            | **Principle 2 (Anticipation)**             | `motion-anticipate`                     | Cursor hover over card            | Subtle border highlight only         |
| **Landing (`index.tsx`)**           | Live Token Queue Board       | **Principle 3 (Staging)**                  | `motion-stage-focus`                    | Persistent stream view            | Static border with no spotlight halo |
| **Landing (`index.tsx`)**           | Call to Action Buttons       | **Principle 1 & 9 (Squash & Snappy)**      | `btn-press motion-squash`               | User clicks CTA button            | Immediate press state without scale  |
| **Auth (`auth.tsx`)**               | Role Selector Cards          | **Principle 2 (Anticipation)**             | `btn-press motion-anticipate`           | Hover and role selection          | Instant selection ring               |
| **Auth (`auth.tsx`)**               | Password Visibility Toggle   | **Principle 9 (Snappy Timing)**            | `btn-press` (100ms)                     | Toggle between show/hide          | Instant glyph swap                   |
| **Auth (`auth.tsx`)**               | Input Fields                 | **Principle 3 (Staging)**                  | `motion-stage-focus`                    | Form input focus                  | Standard border color highlight      |
| **Auth (`auth.tsx`)**               | Submit Action Button         | **Principle 1 (Squash & Stretch)**         | `btn-press motion-squash`               | Form submission click             | Instant press state without scale    |
| **Farmer (`farmer.tsx`)**           | Multi-Channel Ribbon         | **Principle 2 (Anticipation)**             | `btn-press motion-anticipate`           | Hover on workspace pills          | Subtle border color transition       |
| **Farmer (`farmer.tsx`)**           | Digital Serving Token Card   | **Principle 8 (Secondary Action)**         | `motion-secondary-ring`                 | Serving token updates             | Static monospace token number        |
| **Farmer (`farmer.tsx`)**           | Government Slot Booking      | **Principle 10 (Exaggerated Feedback)**    | `triggerCelebrationBurst()`             | Server confirms slot booking      | No particles, toast alert only       |
| **Farmer (`farmer.tsx`)**           | Arrive / Cancel Buttons      | **Principle 1 & 9 (Squash & Snappy)**      | `btn-press motion-squash`               | Click arrival / cancellation      | Immediate network request dispatch   |
| **Marketplace (`marketplace.tsx`)** | Listing Skeleton Loaders     | **Principle 4 (Pose to Pose)**             | `skeleton-shimmer`                      | Query loading state               | Static neutral placeholder boxes     |
| **Marketplace (`marketplace.tsx`)** | Crop Listing Cards           | **Principle 2 & 3 (Anticipation & Stage)** | `motion-anticipate motion-stage-focus`  | Card hover                        | Highlight border, no vertical lift   |
| **Marketplace (`marketplace.tsx`)** | Purchase Request Button      | **Principle 1 (Squash & Stretch)**         | `btn-press motion-squash`               | User initiates request            | Immediate modal trigger              |
| **Marketplace (`marketplace.tsx`)** | Purchase Proposal Modal      | **Principle 4 & 5 (Pose & Spring)**        | `motion-dialog-enter`                   | Modal opens                       | Instant centered dialog display      |
| **Marketplace (`marketplace.tsx`)** | Proposal Submission          | **Principle 10 (Exaggerated Feedback)**    | `triggerCelebrationBurst()`             | Backend 201 Created confirm       | Standard toast confirmation only     |
| **Enterprise (`enterprise.tsx`)**   | Requirement Posting Button   | **Principle 1 (Squash & Stretch)**         | `btn-press motion-squash`               | Form submit                       | Immediate network dispatch           |
| **Enterprise (`enterprise.tsx`)**   | Tender Published Milestone   | **Principle 10 (Exaggerated Feedback)**    | `triggerCelebrationBurst()`             | Server confirms requirement       | Toast confirmation only              |
| **Enterprise (`enterprise.tsx`)**   | Farmer Quotation Submit      | **Principle 10 (Exaggerated Feedback)**    | `triggerCelebrationBurst()`             | Server confirms quotation         | Toast confirmation only              |
| **Staff (`staff.tsx`)**             | Next Token Call Button       | **Principle 9 (Snappy Timing)**            | `btn-press motion-squash`               | Staff clicks "Serve Next"         | Instant token increment dispatch     |
| **Staff (`staff.tsx`)**             | Mark Complete Button         | **Principle 9 (Snappy Timing)**            | `btn-press` (100ms)                     | Staff advances farmer token       | Immediate status transition          |
| **Assistant (`AIAssistant.tsx`)**   | Floating Launcher Icon       | **Principle 7 (Moving in Arcs)**           | `motion-arc-float`                      | Idle floating state               | Static fixed launcher icon           |
| **Assistant (`AIAssistant.tsx`)**   | Launcher Press               | **Principle 1 (Squash & Stretch)**         | `btn-press motion-squash`               | Click assistant launcher          | Instant drawer toggle                |
| **Assistant (`AIAssistant.tsx`)**   | Unread Notification Dot      | **Principle 8 (Secondary Action)**         | `motion-secondary-badge`                | New alert or message              | Solid static amber dot               |
| **Assistant (`AIAssistant.tsx`)**   | Assistant Chat Drawer        | **Principle 4 & 5 (Pose & Spring)**        | `motion-dialog-enter`                   | Drawer opens                      | Instant modal display                |
| **Assistant (`AIAssistant.tsx`)**   | Thinking Wave Indicator      | **Principle 6 & 8 (Slow In/Out)**          | 3-dot staggered wave (`animate-bounce`) | Gemini API query in progress      | Static "AGRONEX AI is thinking..."   |
| **Assistant (`AIAssistant.tsx`)**   | Suggestion Prompt Chips      | **Principle 2 (Anticipation)**             | `btn-press motion-anticipate`           | Hover prompt chip                 | Subtle background color shift        |
| **Messages (`messages.tsx`)**       | Message Bubble Arrival       | **Principle 4 (Pose to Pose)**             | `motion-pose-enter`                     | New message added to conversation | Instant insertion without slide      |
| **Messages (`messages.tsx`)**       | Voice Recording Mic          | **Principle 8 (Secondary Action)**         | Red pulse ring (`animate-pulse`)        | Speech-to-text active             | Static red outline badge             |
| **Messages (`messages.tsx`)**       | Send Message Button          | **Principle 1 & 9 (Squash & Snappy)**      | `btn-press motion-squash`               | Click send                        | Immediate dispatch                   |
| **Orders (`orders.tsx`)**           | Order Delivery Confirmed     | **Principle 10 (Exaggerated Feedback)**    | `triggerCelebrationBurst()`             | Status updated to "delivered"     | Toast confirmation only              |
| **Requests (`requests.tsx`)**       | Accept Offer & Reserve Stock | **Principle 10 (Exaggerated Feedback)**    | `triggerCelebrationBurst()`             | Offer accepted, order created     | Toast confirmation only              |

---

## Verification Summary

- **Total Principle Implementations:** 38 distinct component placements across 10 routes.
- **Precedence Verification:** 100% of motion classes defer to `@media (prefers-reduced-motion: reduce)`.
- **Runtime Performance Impact:** 0 JavaScript animation loops active during idle states.
