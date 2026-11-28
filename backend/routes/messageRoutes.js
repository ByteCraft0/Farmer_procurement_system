const express = require("express");
const db = require("../db");
const { authenticateToken } = require("../middleware/auth");
const { translateText, detectTranslationDiscrepancies } = require("../services/geminiService");

const router = express.Router();

// =====================================================
// 1. GET ALL CONVERSATIONS FOR CURRENT USER
// =====================================================
router.get("/conversations", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;

    const sql = `
      SELECT
        c.id,
        c.participant_one,
        c.participant_two,
        c.context_type,
        c.context_id,
        c.last_message_at,
        CASE
          WHEN c.participant_one = ? THEN c.participant_two
          ELSE c.participant_one
        END AS other_user_id,
        u.name AS other_user_name,
        u.role AS other_user_role,
        u.preferred_language AS other_user_lang,
        (
          SELECT m.original_text
          FROM messages m
          WHERE m.conversation_id = c.id
          ORDER BY m.created_at DESC
          LIMIT 1
        ) AS last_message_preview,
        (
          SELECT COUNT(*)
          FROM messages m
          WHERE m.conversation_id = c.id
            AND m.receiver_id = ?
            AND m.is_read = 0
        ) AS unread_count
      FROM conversations c
      JOIN users u ON u.id = (
        CASE
          WHEN c.participant_one = ? THEN c.participant_two
          ELSE c.participant_one
        END
      )
      WHERE c.participant_one = ? OR c.participant_two = ?
      ORDER BY c.last_message_at DESC
    `;

    const [rows] = await db.query(sql, [userId, userId, userId, userId, userId]);
    res.json(rows);
  } catch (error) {
    console.error("Conversations error:", error);
    res.status(500).json({ error: "Failed to fetch conversations." });
  }
});

// =====================================================
// 2. GET OR INITIATE CONVERSATION WITH A USER
// =====================================================
router.post("/conversations/get-or-create", authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const { recipient_user_id, context_type = "general", context_id = null } = req.body;

    if (!recipient_user_id || parseInt(recipient_user_id, 10) === userId) {
      return res.status(400).json({ error: "Valid recipient user ID is required." });
    }

    const otherId = parseInt(recipient_user_id, 10);
    const p1 = Math.min(userId, otherId);
    const p2 = Math.max(userId, otherId);

    // Look for existing conversation
    const [existing] = await db.query(
      `SELECT * FROM conversations
       WHERE participant_one = ? AND participant_two = ?
         AND context_type = ? AND (context_id = ? OR (context_id IS NULL AND ? IS NULL))`,
      [p1, p2, context_type, context_id, context_id],
    );

    if (existing.length > 0) {
      return res.json(existing[0]);
    }

    // Create new conversation
    const [result] = await db.query(
      `INSERT INTO conversations (participant_one, participant_two, context_type, context_id)
       VALUES (?, ?, ?, ?)`,
      [p1, p2, context_type, context_id],
    );

    const [created] = await db.query("SELECT * FROM conversations WHERE id = ?", [result.insertId]);
    res.status(201).json(created[0]);
  } catch (error) {
    console.error("Get/create conversation error:", error);
    res.status(500).json({ error: "Failed to initialize conversation." });
  }
});

// =====================================================
// 3. GET MESSAGES IN CONVERSATION (Auto-marks read)
// =====================================================
router.get("/conversations/:id/messages", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Verify user is participant
    const [convo] = await db.query(
      "SELECT * FROM conversations WHERE id = ? AND (participant_one = ? OR participant_two = ?)",
      [id, userId, userId],
    );

    if (convo.length === 0) {
      return res.status(403).json({ error: "Conversation not found or unauthorized." });
    }

    // Mark messages sent to this user as read
    await db.query(
      "UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND receiver_id = ? AND is_read = 0",
      [id, userId],
    );

    const [messages] = await db.query(
      `SELECT m.*, sender.name AS sender_name, receiver.name AS receiver_name
       FROM messages m
       JOIN users sender ON m.sender_id = sender.id
       JOIN users receiver ON m.receiver_id = receiver.id
       WHERE m.conversation_id = ?
       ORDER BY m.created_at ASC`,
      [id],
    );

    res.json(messages);
  } catch (error) {
    console.error("Messages fetch error:", error);
    res.status(500).json({ error: "Failed to fetch messages." });
  }
});

// =====================================================
// 4. SEND MESSAGE WITH MULTILINGUAL AI TRANSLATION
// =====================================================
router.post("/send", authenticateToken, async (req, res) => {
  try {
    const senderId = req.user.id;
    const { conversation_id, receiver_id, text, sender_language = "auto" } = req.body;

    if (!text || text.trim() === "") {
      return res.status(400).json({ error: "Message text cannot be empty." });
    }

    if (!conversation_id && !receiver_id) {
      return res.status(400).json({ error: "Conversation ID or Receiver ID is required." });
    }

    let actualConvoId = conversation_id;
    let actualReceiverId = receiver_id;

    if (actualConvoId) {
      const [convo] = await db.query(
        "SELECT * FROM conversations WHERE id = ? AND (participant_one = ? OR participant_two = ?)",
        [actualConvoId, senderId, senderId],
      );
      if (convo.length === 0) {
        return res.status(403).json({ error: "Conversation not found or unauthorized." });
      }
      actualReceiverId =
        convo[0].participant_one === senderId ? convo[0].participant_two : convo[0].participant_one;
    } else {
      // Find or create conversation with receiver
      const p1 = Math.min(senderId, parseInt(receiver_id, 10));
      const p2 = Math.max(senderId, parseInt(receiver_id, 10));
      const [existing] = await db.query(
        "SELECT id FROM conversations WHERE participant_one = ? AND participant_two = ?",
        [p1, p2],
      );
      if (existing.length > 0) {
        actualConvoId = existing[0].id;
      } else {
        const [newConvo] = await db.query(
          "INSERT INTO conversations (participant_one, participant_two) VALUES (?, ?)",
          [p1, p2],
        );
        actualConvoId = newConvo.insertId;
      }
    }

    // Fetch recipient's preferred language
    const [recipients] = await db.query(
      "SELECT id, name, preferred_language FROM users WHERE id = ?",
      [actualReceiverId],
    );

    const recipientLang =
      recipients.length > 0 && recipients[0].preferred_language
        ? recipients[0].preferred_language
        : "en";
    const senderLang = req.user.preferred_language || sender_language || "en";

    let translatedText = null;
    let isAiTranslated = 0;
    let discrepancyDetected = 0;
    let discrepancyDetails = null;

    // Trigger AI translation if sender and receiver have different preferred languages
    if (senderLang !== recipientLang) {
      const translationResult = await translateText({
        text: text.trim(),
        targetLanguage: recipientLang,
        sourceLanguage: senderLang,
        userIdentifier: `user_${senderId}`,
      });

      translatedText = translationResult.translated;
      isAiTranslated = translationResult.isAiTranslated ? 1 : 0;
      if (translationResult.discrepancyDetected) {
        discrepancyDetected = 1;
        discrepancyDetails = translationResult.discrepancyDetails;
      }
    }

    // Insert message into database with commercial discrepancy preservation
    const [insertResult] = await db.query(
      `INSERT INTO messages
       (conversation_id, sender_id, receiver_id, original_text, original_language, translated_text,
        target_language, is_ai_translated, is_read, discrepancy_detected, discrepancy_details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
      [
        actualConvoId,
        senderId,
        actualReceiverId,
        text.trim(),
        senderLang,
        translatedText,
        recipientLang,
        isAiTranslated,
        discrepancyDetected,
        discrepancyDetails,
      ],
    );

    // Update conversation timestamp
    await db.query("UPDATE conversations SET last_message_at = CURRENT_TIMESTAMP WHERE id = ?", [
      actualConvoId,
    ]);

    const [createdMsg] = await db.query(
      `SELECT m.*, sender.name AS sender_name, receiver.name AS receiver_name
       FROM messages m
       JOIN users sender ON m.sender_id = sender.id
       JOIN users receiver ON m.receiver_id = receiver.id
       WHERE m.id = ?`,
      [insertResult.insertId],
    );

    res.status(201).json(createdMsg[0]);
  } catch (error) {
    console.error("Send message error:", error);
    res.status(500).json({ error: "Failed to send message." });
  }
});

// =====================================================
// 5. MANUAL TRANSLATION RETRY / TRANSLATE TO SPECIFIC LANGUAGE
// =====================================================
router.post("/messages/:id/translate", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { target_language } = req.body;
    const userId = req.user.id;

    const [messages] = await db.query(
      `SELECT m.* FROM messages m
       JOIN conversations c ON m.conversation_id = c.id
       WHERE m.id = ? AND (c.participant_one = ? OR c.participant_two = ?)`,
      [id, userId, userId],
    );

    if (messages.length === 0) {
      return res.status(404).json({ error: "Message not found or unauthorized." });
    }

    const message = messages[0];
    const targetLang = target_language || req.user.preferred_language || "en";

    const result = await translateText({
      text: message.original_text,
      targetLanguage: targetLang,
      sourceLanguage: message.original_language,
      userIdentifier: `user_${userId}`,
    });

    // Update message cache if translated for recipient
    if (message.receiver_id === userId) {
      await db.query(
        "UPDATE messages SET translated_text = ?, target_language = ?, is_ai_translated = 1 WHERE id = ?",
        [result.translated, targetLang, id],
      );
    }

    res.json({
      message_id: id,
      original_text: message.original_text,
      translated_text: result.translated,
      target_language: targetLang,
      is_ai_translated: result.isAiTranslated,
    });
  } catch (error) {
    console.error("Translate message error:", error);
    res.status(500).json({ error: "Translation request failed." });
  }
});

module.exports = router;
