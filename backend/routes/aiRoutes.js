const express = require("express");
const jwt = require("jsonwebtoken");
const {
  chatAssistant,
  translateText,
  transcribeAudio,
  SUPPORTED_LANGUAGES,
} = require("../services/geminiService");
const { authenticateToken, authorizeRoles } = require("../middleware/auth");

const router = express.Router();

const ALLOWED_AI_ROLES = ["farmer", "staff", "admin", "individual_buyer", "enterprise_buyer"];

// Helper to determine secure per-user or per-IP rate limiting identifier
function getClientIdentifier(req) {
  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer ")) {
    try {
      const decoded = jwt.decode(authHeader.split(" ")[1]);
      if (decoded && decoded.id) {
        return `user_${decoded.id}`;
      }
    } catch {}
  }
  const forwarded = req.headers["x-forwarded-for"];
  const ip = forwarded ? forwarded.split(",")[0].trim() : req.socket.remoteAddress || "client";
  return `ip_${ip}`;
}

// =====================================================
// 1. FLOATING AI CHAT ASSISTANT
// =====================================================
router.post("/chat", async (req, res) => {
  try {
    const { message, history = [], role = "farmer", language = "en" } = req.body;

    if (!message || String(message).trim() === "") {
      return res.status(400).json({ error: "Message prompt is required." });
    }

    const cleanMessage = String(message).trim().slice(0, 1500);
    const safeRole = ALLOWED_AI_ROLES.includes(role) ? role : "farmer";
    const userIdentifier = getClientIdentifier(req);

    const result = await chatAssistant({
      message: cleanMessage,
      history: Array.isArray(history) ? history.slice(-10) : [],
      role: safeRole,
      language: SUPPORTED_LANGUAGES[language] ? language : "en",
      userIdentifier,
    });

    res.json(result);
  } catch (error) {
    console.error("AI chat error:", error.message || error);
    res.status(500).json({
      reply:
        "The AI assistant encountered a temporary issue. The core marketplace and government procurement systems remain fully operational.",
      isFallback: true,
    });
  }
});

// =====================================================
// 2. TEXT TRANSLATION ENDPOINT
// =====================================================
router.post("/translate", async (req, res) => {
  try {
    const { text, target_language = "en", source_language = "auto" } = req.body;

    if (!text || String(text).trim() === "") {
      return res.status(400).json({ error: "Text to translate is required." });
    }

    const cleanText = String(text).trim().slice(0, 1500);
    const userIdentifier = getClientIdentifier(req);

    const result = await translateText({
      text: cleanText,
      targetLanguage: target_language,
      sourceLanguage: source_language,
      userIdentifier,
    });

    res.json(result);
  } catch (error) {
    console.error("AI translation error:", error.message || error);
    res.status(500).json({
      original: req.body.text,
      translated: req.body.text,
      error: "Translation service temporarily unavailable.",
    });
  }
});

// =====================================================
// 3. CROP LISTING ASSISTANT FOR FARMERS (Farmer Only)
// =====================================================
router.post("/listing-assistant", authenticateToken, authorizeRoles("farmer"), async (req, res) => {
  try {
    const { crop_name, harvest_notes, language = "en" } = req.body;

    if (!crop_name || String(crop_name).trim() === "") {
      return res.status(400).json({ error: "Crop name is required." });
    }

    const cleanCrop = String(crop_name).trim().slice(0, 100);
    const cleanNotes = harvest_notes
      ? String(harvest_notes).trim().slice(0, 500)
      : "Freshly harvested, good quality produce";
    const userIdentifier = `user_${req.user.id}`;

    const prompt = `
Help a farmer create an attractive and professional agricultural produce listing on AGRONEX for:
Crop Name: "${cleanCrop}"
Farmer's Notes: "${cleanNotes}"
Target Language: ${language}

Please suggest:
1. An appealing 2-sentence description highlighting freshness and storage quality.
2. Recommended standard unit (kg, quintal, metric ton).
3. Recommended quality grade (Grade A, Grade B, Organic, Premium).
4. Suggested tags (e.g. #FreshHarvest, #Unpolished, #DirectFromFarm).

Return the response in clear, concise bullet points in ${SUPPORTED_LANGUAGES[language] || "English"}.
`;

    const result = await chatAssistant({
      message: prompt,
      history: [],
      role: "farmer",
      language,
      userIdentifier,
    });

    res.json(result);
  } catch (error) {
    console.error("Listing assistant error:", error.message || error);
    res.status(500).json({
      reply: `For ${req.body.crop_name || "your crop"}, standard units are Quintal or KG. Grade A produce commands the highest market rate. Ensure moisture content is low for grain storage.`,
      isFallback: true,
    });
  }
});

// =====================================================
// 4. SUMMARIZE PURCHASE REQUEST / NEGOTIATION (Authenticated)
// =====================================================
router.post("/summarize-request", authenticateToken, async (req, res) => {
  try {
    const { request, language = "en" } = req.body;

    if (!request) {
      return res.status(400).json({ error: "Request payload is required." });
    }

    const cleanCrop = String(request.crop_name || "Crop").slice(0, 100);
    const qty = parseFloat(request.quantity || 0);
    const price = parseFloat(request.offered_price || request.proposed_price || 0);
    const unit = String(request.unit || "quintal").slice(0, 20);
    const delivery = String(request.delivery_mode || "Pickup").slice(0, 50);
    const notes = String(request.buyer_notes || request.notes || "None").slice(0, 300);
    const userIdentifier = `user_${req.user.id}`;

    const prompt = `
Summarize this agricultural purchase request clearly for a farmer in ${SUPPORTED_LANGUAGES[language] || "English"}:
Crop: ${cleanCrop}
Quantity Requested: ${qty} ${unit}
Offered Price: ₹${price}/${unit}
Total Amount: ₹${(qty * price).toLocaleString("en-IN")}
Delivery Preference: ${delivery}
Notes: ${notes}

Provide a 3-bullet summary explaining the offer terms, whether it matches typical market norms, and advice on confirming or countering.
`;

    const result = await chatAssistant({
      message: prompt,
      history: [],
      role: "farmer",
      language,
      userIdentifier,
    });

    res.json(result);
  } catch (error) {
    console.error("Summarize request error:", error.message || error);
    res.status(500).json({
      reply: `Summary: ${request.quantity} ${request.unit} requested at ₹${request.offered_price}/${request.unit}. Total: ₹${request.quantity * request.offered_price}. Review terms before accepting.`,
      isFallback: true,
    });
  }
});

// =====================================================
// 5. AUDIO TRANSCRIPTION FALLBACK
// =====================================================
router.post("/transcribe-audio", async (req, res) => {
  try {
    const { audio, mime_type = "audio/webm", language = "en" } = req.body;

    if (!audio || typeof audio !== "string" || audio.trim() === "") {
      return res.status(400).json({ error: "Audio data (base64) is required." });
    }

    // Validate size (max 14MB base64 string ~ 10MB raw audio)
    if (audio.length > 14 * 1024 * 1024) {
      return res.status(413).json({ error: "Audio file exceeds maximum allowed size (10MB)." });
    }

    // Validate MIME type
    const cleanMime = String(mime_type).split(";")[0].trim().toLowerCase();
    const ALLOWED_MIME_TYPES = [
      "audio/webm",
      "audio/wav",
      "audio/wave",
      "audio/x-wav",
      "audio/ogg",
      "audio/mp4",
      "audio/m4a",
      "audio/mpeg",
      "audio/mp3",
      "audio/aac",
      "audio/flac",
    ];

    if (!ALLOWED_MIME_TYPES.includes(cleanMime)) {
      return res.status(400).json({
        error: `Unsupported audio MIME type: ${cleanMime}. Supported types: ${ALLOWED_MIME_TYPES.join(", ")}`,
      });
    }

    // Strip data URL prefix if present (e.g. data:audio/webm;base64,...)
    const base64Data = audio.replace(/^data:[^;]+;base64,/, "");
    const userIdentifier = getClientIdentifier(req);

    const result = await transcribeAudio({
      audioBase64: base64Data,
      mimeType: cleanMime,
      language: SUPPORTED_LANGUAGES[language] ? language : "en",
      userIdentifier,
    });

    res.json(result);
  } catch (error) {
    console.error("Audio transcription endpoint error:", error.message || error);
    res.status(500).json({
      transcript: "",
      error: "Audio transcription service encountered an unexpected error.",
      isFallback: true,
    });
  }
});

// =====================================================
// 6. GET SUPPORTED LANGUAGES LIST
// =====================================================
router.get("/languages", (req, res) => {
  res.json({
    languages: Object.entries(SUPPORTED_LANGUAGES).map(([code, name]) => ({
      code,
      name,
    })),
  });
});

module.exports = router;
