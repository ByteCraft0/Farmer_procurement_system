# AGRONEX — Notification Panel Bounding & Subsystem Overhaul

**Platform:** AGRONEX Hybrid Agricultural Procurement & Private Marketplace  
**Feature Branch:** `feature/private-marketplace-gemini-ai`  
**Document ID:** `AGRONEX_NOTIFICATION_PANEL_FIX`  
**Phase:** 7.1  
**Status:** IMPLEMENTED & VERIFIED

---

## 1. Defect Description & Usability Impact

During manual user testing, two major flaws were reported regarding notifications:

1. **Unbounded Vertical Growth:** In dashboard views (specifically `src/routes/farmer.tsx`), as notifications arrived, the notification area expanded downward without limit, pushing essential queue management and booking controls far below the viewport.
2. **Missing Panel Ergonomics:** Users lacked controls to expand or minimize the panel, had no bulk "Mark all as read" capability, and could not view historical notifications in a dedicated view without cluttering their active workspace.

---

## 2. Root Cause Analysis

### 2.1 Unconstrained Frontend Container

In `src/routes/farmer.tsx`, the notification list was rendered inside an unconstrained flex/block container without `max-height` or overflow management:

```tsx
// PREVIOUS DEFECTIVE CODE:
<div className="mt-4 space-y-2.5">
  {notifications.data?.map((notification) => (
    <div key={notification.id} className="...">
      ...
    </div>
  ))}
</div>
```

When multiple notifications accumulated (e.g., token updates, counteroffer alerts, booking confirmations), the page grew by hundreds of pixels vertically.

### 2.2 Lack of Bulk Read Backend Support

The backend only offered an individual record update endpoint:
`PATCH /api/notifications/:id/read`
Marking 10 unread notifications required 10 separate HTTP requests, leading to rate limit contention or unread badge persistence.

---

## 3. Engineering Remediation

### 3.1 Backend Bulk Mark-as-Read Endpoint

In `backend/server.js`, a new authenticated endpoint was implemented with strict tenant isolation:

```javascript
// PATCH /api/notifications/read-all
app.patch("/api/notifications/read-all", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const [result] = await pool.query(
      "UPDATE notifications SET status = 'sent' WHERE user_id = ? AND status = 'pending'",
      [userId],
    );

    res.json({
      message: "All notifications marked as read.",
      updated_count: result.affectedRows,
    });
  } catch (error) {
    console.error("Bulk read notifications error:", error);
    res.status(500).json({ error: "Failed to mark notifications as read." });
  }
});
```

### 3.2 Bounded In-Page Container (`src/routes/farmer.tsx`)

The dashboard notifications panel was overhauled with bounded height, internal scrolling, and an interactive toggle:

```tsx
<div className="flex items-center justify-between border-b border-white/10 pb-4">
  <div className="flex items-center gap-2">
    <h2 className="font-display text-2xl tracking-tight text-paper">Notifications</h2>
    <span className="rounded-full bg-grain/15 border border-grain/30 px-2.5 py-0.5 font-mono text-[10px] text-grain">
      {notifications.data?.filter((n) => n.status === "pending").length ?? 0} new
    </span>
  </div>

  <div className="flex items-center gap-2">
    <Link
      to="/notifications"
      className="text-xs font-mono text-grain hover:underline mr-2 hidden sm:inline"
    >
      Full History →
    </Link>
    <button
      onClick={() => setNotificationsExpanded((prev) => !prev)}
      className="btn-press rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-paper hover:bg-white/10"
      aria-label="Toggle notifications panel"
    >
      {notificationsExpanded ? "Minimize" : "Expand"}
    </button>
  </div>
</div>;

{
  notificationsExpanded && (
    <div className="mt-4 space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
      {/* Scrollable notifications list */}
    </div>
  );
}
```

### 3.3 Universal Header Notification Popover (`src/components/NotificationPopover.tsx`)

To provide universal notification access across the entire platform, a responsive header popover was engineered:

- **Dimensions:** Width 380px, bounded height `max-h-[440px]`, internal vertical scrolling.
- **Header Summary:** Real-time unread badge count with pulse glow.
- **Bulk Action:** One-click `"Mark all read"` invoking `markAllNotificationsAsRead()`.
- **Individual Action:** Per-item `"Mark read"` button.
- **Deep Linking:** Clicking a notification item routes directly to the associated booking (`/farmer`), trade negotiation (`/requests`), or order (`/orders`).
- **Footer Link:** Quick navigation to the dedicated `/notifications` audit view.

### 3.4 Dedicated Notifications Route (`src/routes/notifications.tsx`)

A dedicated, full-screen notification center was introduced with:

- **Filtering Tabs:** `All Notifications`, `Unread`, `Read`.
- **Pagination & Time Grouping:** Groups alerts by date with relative timestamps.
- **Empty States:** Clear visual illustration when no unread notifications exist.

---

## 4. Verification Matrix

| Test Scenario                     | Action Performed                         | Expected Behavior                                                                                 | Result   |
| :-------------------------------- | :--------------------------------------- | :------------------------------------------------------------------------------------------------ | :------- |
| **Panel Height Bounding**         | Seed 20 synthetic notifications for user | Container stays locked at `max-h-[340px]`; internal scrollbar active; layout below stays fixed.   | **PASS** |
| **Minimize / Expand Toggle**      | Click "Minimize" in farmer dashboard     | Container collapses smoothly; button label toggles to "Expand". Clicking "Expand" restores panel. | **PASS** |
| **Single Notification Mark Read** | Click "Mark read" on unread notification | Status updates to `sent`; unread badge decrements by 1; background transitions to soft glass.     | **PASS** |
| **Bulk Mark All Read**            | Click "Mark all read" in header popover  | Calls `PATCH /api/notifications/read-all`; all badges clear to 0; list updates reactively.        | **PASS** |
| **Tenant Isolation Security**     | User A attempts to read User B's alerts  | `WHERE user_id = req.user.id` ensures User A cannot view or dismiss User B's notifications.       | **PASS** |

---

## 5. Architectural Summary

With container bounding, expand/collapse toggles, universal header popovers, and dedicated audit routing, the AGRONEX notification subsystem delivers comprehensive operational situational awareness without degrading page layout stability or usability.
