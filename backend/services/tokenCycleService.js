/**
 * AGRONEX Automated 3-Day Procurement Token Lifecycle Service
 *
 * Implements backend-controlled, persistent procurement cycles conforming to Phase 7.2:
 * - 3-calendar-day cycle duration in Asia/Kolkata timezone
 * - Cycle transitions at midnight (00:00:00)
 * - Independent sequential token numbering (A-001, A-002...) per procurement centre and cycle
 * - Preserves historical bookings, appointments, and audit trails
 * - Carries forward or reconciles unserved appointments
 * - Idempotent cycle transition check on startup, before booking, and periodic intervals
 */

const db = require("../db");

const DEFAULT_CYCLE_DURATION_DAYS = 3;
const TIMEZONE = "Asia/Kolkata";

/**
 * Returns current date/time object adjusted to Asia/Kolkata
 */
function getKolkataNow() {
  const now = new Date();
  const kolkataStr = now.toLocaleString("en-US", { timeZone: TIMEZONE });
  return new Date(kolkataStr);
}

/**
 * Formats a Date to MySQL DATETIME string YYYY-MM-DD HH:mm:ss
 */
function toMysqlDatetime(date) {
  const pad = (n) => String(n).padStart(2, "0");
  const y = date.getFullYear();
  const m = pad(date.getMonth() + 1);
  const d = pad(date.getDate());
  const h = pad(date.getHours());
  const min = pad(date.getMinutes());
  const s = pad(date.getSeconds());
  return `${y}-${m}-${d} ${h}:${min}:${s}`;
}

/**
 * Calculates start and end timestamps for a 3-day cycle containing the given reference date
 * Anchor: 2026-01-01 00:00:00 (Asia/Kolkata)
 */
function calculateCycleDates(referenceDate, cycleDays = DEFAULT_CYCLE_DURATION_DAYS) {
  const ref = new Date(referenceDate);
  ref.setHours(0, 0, 0, 0);

  // Epoch anchor
  const anchor = new Date("2026-01-01T00:00:00.000Z");
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysSinceAnchor = Math.floor((ref.getTime() - anchor.getTime()) / msPerDay);
  const cycleIndex = Math.floor(Math.max(0, daysSinceAnchor) / cycleDays);

  const startMs = anchor.getTime() + cycleIndex * cycleDays * msPerDay;
  const endMs = startMs + cycleDays * msPerDay - 1000; // 23:59:59 on day 3
  const nextResetMs = startMs + cycleDays * msPerDay; // 00:00:00 on day 4

  return {
    startDate: new Date(startMs),
    endDate: new Date(endMs),
    nextResetDate: new Date(nextResetMs),
    cycleDays,
  };
}

/**
 * Ensures a procurement centre has an active, valid cycle for the current time
 * If expired, closes previous cycle, reconciles appointments, and opens next cycle starting at A-001
 */
async function ensureActiveCycle(centreId, passedConnection = null) {
  const connection = passedConnection || (await db.getConnection());
  const shouldRelease = !passedConnection;

  try {
    const now = getKolkataNow();
    const nowStr = toMysqlDatetime(now);

    // Fetch current active cycle for centre
    const [activeCycles] = await connection.query(
      `SELECT * FROM procurement_cycles
       WHERE centre_id = ? AND status = 'active'
       LIMIT 1
       FOR UPDATE`,
      [centreId],
    );

    if (activeCycles.length > 0) {
      const cycle = activeCycles[0];
      const cycleEnd = new Date(cycle.end_date);

      // Check if current cycle is still valid
      if (now <= cycleEnd) {
        return cycle;
      }

      // Cycle has expired -> close it and reconcile
      await connection.query(
        `UPDATE procurement_cycles
         SET status = 'completed', updated_at = NOW()
         WHERE id = ?`,
        [cycle.id],
      );

      // Reconcile unserved bookings (preserve history, do NOT delete)
      // Any appointments from the expired cycle that were still 'booked' are retained for reporting
      await connection.query(
        `UPDATE bookings b
         JOIN slots s ON b.slot_id = s.id
         SET b.status = 'missed'
         WHERE s.centre_id = ? AND b.cycle_id = ? AND b.status = 'booked' AND s.slot_date < CURDATE()`,
        [centreId, cycle.id],
      );

      // Reset centre current_token for new cycle
      await connection.query(`UPDATE centres SET current_token = NULL WHERE id = ?`, [centreId]);

      // Prepare next cycle
      const nextCycleNumber = (cycle.cycle_number || 1) + 1;
      const { startDate, endDate } = calculateCycleDates(now);

      const [insertResult] = await connection.query(
        `INSERT INTO procurement_cycles
         (centre_id, cycle_number, start_date, end_date, status, current_serving_token)
         VALUES (?, ?, ?, ?, 'active', NULL)`,
        [centreId, nextCycleNumber, toMysqlDatetime(startDate), toMysqlDatetime(endDate)],
      );

      const [newCycle] = await connection.query(`SELECT * FROM procurement_cycles WHERE id = ?`, [
        insertResult.insertId,
      ]);
      return newCycle[0];
    }

    // No active cycle exists -> Create initial cycle
    const { startDate, endDate } = calculateCycleDates(now);
    const [insertResult] = await connection.query(
      `INSERT INTO procurement_cycles
       (centre_id, cycle_number, start_date, end_date, status, current_serving_token)
       VALUES (?, 1, ?, ?, 'active', NULL)`,
      [centreId, toMysqlDatetime(startDate), toMysqlDatetime(endDate)],
    );

    const [newCycle] = await connection.query(`SELECT * FROM procurement_cycles WHERE id = ?`, [
      insertResult.insertId,
    ]);
    return newCycle[0];
  } finally {
    if (shouldRelease) {
      connection.release();
    }
  }
}

/**
 * Atomically generates next sequential token (A-001, A-002...) for a centre in its active cycle
 */
async function generateNextToken(centreId, connection) {
  const activeCycle = await ensureActiveCycle(centreId, connection);

  // Lock and query the highest token assigned in the current cycle
  const [lastBooking] = await connection.query(
    `SELECT b.token_number
     FROM bookings b
     WHERE b.cycle_id = ?
     ORDER BY b.id DESC
     LIMIT 1
     FOR UPDATE`,
    [activeCycle.id],
  );

  let nextTokenNum = 1;
  if (lastBooking.length > 0 && lastBooking[0].token_number) {
    const parsed = parseInt(String(lastBooking[0].token_number).replace("A-", ""), 10);
    if (!isNaN(parsed) && parsed >= 1) {
      nextTokenNum = parsed + 1;
    }
  }

  const tokenNumber = `A-${String(nextTokenNum).padStart(3, "0")}`;

  return {
    tokenNumber,
    cycleId: activeCycle.id,
    cycleNumber: activeCycle.cycle_number,
    startDate: activeCycle.start_date,
    endDate: activeCycle.end_date,
  };
}

/**
 * Updates the serving token for a centre in both procurement_cycles and centres tables
 */
async function advanceServingToken(centreId, tokenNumber, passedConnection = null) {
  const connection = passedConnection || (await db.getConnection());
  const shouldRelease = !passedConnection;

  try {
    const activeCycle = await ensureActiveCycle(centreId, connection);

    // Update active cycle
    await connection.query(
      `UPDATE procurement_cycles
       SET current_serving_token = ?, updated_at = NOW()
       WHERE id = ?`,
      [tokenNumber || null, activeCycle.id],
    );

    // Update centre summary
    const cleanTokenNum = tokenNumber
      ? parseInt(String(tokenNumber).replace("A-", ""), 10) || null
      : null;

    await connection.query(
      `UPDATE centres
       SET current_token = ?
       WHERE id = ?`,
      [cleanTokenNum, centreId],
    );

    return {
      centreId,
      cycleId: activeCycle.id,
      cycleNumber: activeCycle.cycle_number,
      currentServingToken: tokenNumber || "Not serving",
    };
  } finally {
    if (shouldRelease) {
      connection.release();
    }
  }
}

/**
 * Returns comprehensive queue & cycle metadata for all centres or a specific centre
 */
async function getQueueCycleOverview(centreId = null) {
  let query = `
    SELECT
      c.id AS centre_id,
      c.name AS centre_name,
      c.location,
      c.capacity,
      c.current_token,
      pc.id AS active_cycle_id,
      pc.cycle_number,
      pc.start_date,
      pc.end_date,
      pc.current_serving_token,
      (SELECT COUNT(*) FROM bookings b JOIN slots s ON b.slot_id = s.id WHERE s.centre_id = c.id AND b.cycle_id = pc.id AND b.status IN ('booked', 'waiting')) AS pending_count
    FROM centres c
    LEFT JOIN procurement_cycles pc ON c.id = pc.centre_id AND pc.status = 'active'
  `;

  const params = [];
  if (centreId) {
    query += ` WHERE c.id = ?`;
    params.push(centreId);
  }

  query += ` ORDER BY c.id ASC`;

  const [rows] = await db.query(query, params);
  const now = getKolkataNow();
  const { nextResetDate } = calculateCycleDates(now);

  return rows.map((r) => {
    const serving = r.current_serving_token
      ? r.current_serving_token
      : r.current_token
        ? `A-${String(r.current_token).padStart(3, "0")}`
        : null;

    return {
      centre_id: r.centre_id,
      centre_name: r.centre_name,
      location: r.location,
      capacity: r.capacity,
      serving_token: serving || "Not serving",
      serving_token_raw: r.current_token,
      is_serving: !!serving,
      active_cycle_number: r.cycle_number || 1,
      cycle_start: r.start_date || calculateCycleDates(now).startDate,
      cycle_end: r.end_date || calculateCycleDates(now).endDate,
      next_cycle_reset: nextResetDate,
      pending_farmers: r.pending_count || 0,
      status: r.pending_count > 0 ? "operational" : "open",
      last_updated: new Date().toISOString(),
    };
  });
}

/**
 * Periodic maintenance / reconcile check across all centres
 */
async function reconcileAllCentresCycles() {
  try {
    const [centres] = await db.query(`SELECT id FROM centres`);
    for (const centre of centres) {
      await ensureActiveCycle(centre.id);
    }
  } catch (err) {
    console.error("Cycle reconciliation error:", err);
  }
}

module.exports = {
  getKolkataNow,
  calculateCycleDates,
  ensureActiveCycle,
  generateNextToken,
  advanceServingToken,
  getQueueCycleOverview,
  reconcileAllCentresCycles,
  DEFAULT_CYCLE_DURATION_DAYS,
  TIMEZONE,
};
