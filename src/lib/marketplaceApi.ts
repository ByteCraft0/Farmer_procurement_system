import { API_URL } from "@/hooks/useAuth";

function getAuthHeader(): Record<string, string> {
  const token = localStorage.getItem("agronex_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface CropListing {
  id: number;
  farmer_id: number;
  farmer_code: string;
  farmer_name: string;
  crop_name: string;
  category: string;
  total_quantity: number;
  available_quantity: number;
  reserved_quantity: number;
  unit: string;
  asking_price: number;
  min_order_quantity: number;
  harvest_date: string | null;
  quality_grade: string;
  location_district: string;
  location_state: string;
  location_pincode?: string;
  location_locality?: string | null;
  canonical_quantity_kg?: number;
  delivery_preference: "pickup" | "delivery" | "both";
  description: string | null;
  image_url: string | null;
  status: "active" | "reserved" | "sold_out" | "inactive";
  created_at: string;
  pending_requests_count?: number;
  total_orders_count?: number;
}

export interface PurchaseRequest {
  id: number;
  request_number: string;
  listing_id: number;
  buyer_id: number;
  farmer_id: number;
  quantity: number;
  unit: string;
  offered_price: number;
  total_amount: number;
  delivery_mode: "pickup" | "delivery";
  delivery_address: string | null;
  buyer_notes: string | null;
  status:
    | "pending"
    | "farmer_countered"
    | "buyer_countered"
    | "accepted"
    | "rejected"
    | "cancelled"
    | "order_created";
  last_counter_by: "buyer" | "farmer";
  counter_price: number | null;
  counter_quantity: number | null;
  counter_notes: string | null;
  created_at: string;
  crop_name?: string;
  quality_grade?: string;
  buyer_name?: string;
  buyer_phone?: string;
  buyer_role?: string;
  farmer_name?: string;
  farmer_code?: string;
  location_district?: string;
  location_state?: string;
}

export interface NegotiationHistory {
  id: number;
  request_id: number;
  actor_id: number;
  actor_role: "buyer" | "farmer";
  actor_name: string;
  proposed_price: number;
  proposed_quantity: number;
  notes: string | null;
  action: "submitted" | "countered" | "accepted" | "rejected";
  created_at: string;
}

export interface Order {
  id: number;
  order_number: string;
  request_id: number | null;
  listing_id: number;
  buyer_id: number;
  farmer_id: number;
  crop_name: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_price: number;
  delivery_mode: "pickup" | "delivery";
  delivery_address: string | null;
  order_status: "placed" | "confirmed" | "in_transit" | "delivered" | "completed" | "cancelled";
  payment_status: "pending" | "partial" | "paid_at_counter" | "bank_transfer_pending" | "settled";
  notes: string | null;
  confirmed_at: string | null;
  completed_at: string | null;
  created_at: string;
  buyer_name?: string;
  buyer_phone?: string;
  buyer_role?: string;
  farmer_name?: string;
  farmer_phone?: string;
  farmer_code?: string;
}

export interface EnterpriseRequirement {
  id: number;
  enterprise_id: number;
  company_name?: string;
  business_type?: string;
  crop_name: string;
  category: string;
  required_quantity: number;
  unit: string;
  target_price: number | null;
  quality_specifications: string | null;
  delivery_location: string;
  delivery_deadline: string | null;
  status: "open" | "partially_fulfilled" | "fulfilled" | "closed";
  created_at: string;
  quotes_count?: number;
}

export interface EnterpriseQuotation {
  id: number;
  requirement_id: number;
  farmer_id: number;
  farmer_code: string;
  farmer_name: string;
  farmer_phone: string;
  village?: string;
  offered_quantity: number;
  offered_price: number;
  available_date: string | null;
  notes: string | null;
  status: "submitted" | "shortlisted" | "accepted" | "rejected";
  created_at: string;
}

export interface Conversation {
  id: number;
  other_user_id: number;
  other_user_name: string;
  other_user_role: string;
  other_user_lang: string;
  context_type: string;
  context_id: number | null;
  last_message_at: string;
  last_message_preview: string | null;
  unread_count: number;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number;
  receiver_id: number;
  sender_name: string;
  receiver_name: string;
  original_text: string;
  original_language: string;
  translated_text: string | null;
  target_language: string | null;
  is_ai_translated: number;
  is_read: number;
  created_at: string;
}

// =====================================================
// MARKETPLACE API METHODS
// =====================================================

export async function fetchListings(params: Record<string, string | number> = {}) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") query.append(k, String(v));
  }
  const res = await fetch(`${API_URL}/api/marketplace/listings?${query.toString()}`);
  if (!res.ok) throw new Error("Failed to fetch listings");
  return res.json() as Promise<{
    listings: CropListing[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
  }>;
}

export async function fetchListing(id: number | string) {
  const res = await fetch(`${API_URL}/api/marketplace/listings/${id}`);
  if (!res.ok) throw new Error("Listing not found");
  return res.json() as Promise<CropListing>;
}

export async function createListing(data: Record<string, unknown> | Partial<CropListing>) {
  const res = await fetch(`${API_URL}/api/marketplace/listings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to create listing");
  return json;
}

export async function fetchMyListings() {
  const res = await fetch(`${API_URL}/api/marketplace/my-listings`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch my listings");
  return res.json() as Promise<CropListing[]>;
}

export async function updateListing(
  id: number | string,
  data: Record<string, unknown> | Partial<CropListing>,
) {
  const res = await fetch(`${API_URL}/api/marketplace/listings/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to update listing");
  return json;
}

// =====================================================
// REQUESTS & NEGOTIATIONS
// =====================================================

export async function submitPurchaseRequest(data: {
  listing_id: number;
  quantity: number;
  offered_price: number;
  delivery_mode?: string | undefined;
  delivery_address?: string | undefined;
  buyer_notes?: string | undefined;
}) {
  const res = await fetch(`${API_URL}/api/marketplace/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to submit request");
  return json;
}

export async function fetchRequests() {
  const res = await fetch(`${API_URL}/api/marketplace/requests`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch requests");
  return res.json() as Promise<PurchaseRequest[]>;
}

export async function fetchRequestDetail(id: number | string) {
  const res = await fetch(`${API_URL}/api/marketplace/requests/${id}`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch request detail");
  return res.json() as Promise<{ request: PurchaseRequest; history: NegotiationHistory[] }>;
}

export async function submitCounterOffer(
  id: number | string,
  data: { counter_price: number; counter_quantity: number; notes?: string | undefined },
) {
  const res = await fetch(`${API_URL}/api/marketplace/requests/${id}/counter`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to submit counteroffer");
  return json;
}

export async function acceptOffer(id: number | string) {
  const res = await fetch(`${API_URL}/api/marketplace/requests/${id}/accept`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to accept offer");
  return json;
}

export async function rejectOffer(id: number | string, reason?: string) {
  const res = await fetch(`${API_URL}/api/marketplace/requests/${id}/reject`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify({ reason }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to reject offer");
  return json;
}

// =====================================================
// ORDERS
// =====================================================

export async function fetchOrders() {
  const res = await fetch(`${API_URL}/api/marketplace/orders`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch orders");
  return res.json() as Promise<Order[]>;
}

export async function updateOrderStatus(id: number | string, status: string, notes?: string) {
  const res = await fetch(`${API_URL}/api/marketplace/orders/${id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify({ status, notes }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to update order status");
  return json;
}

export async function updateOrderPaymentStatus(id: number | string, payment_status: string) {
  const res = await fetch(`${API_URL}/api/marketplace/orders/${id}/payment-status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify({ payment_status }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to update payment status");
  return json;
}

// =====================================================
// ENTERPRISE PROCUREMENT
// =====================================================

export async function fetchEnterpriseRequirements() {
  const res = await fetch(`${API_URL}/api/enterprise/requirements`);
  if (!res.ok) throw new Error("Failed to fetch enterprise requirements");
  return res.json() as Promise<EnterpriseRequirement[]>;
}

export async function fetchMyEnterpriseRequirements() {
  const res = await fetch(`${API_URL}/api/enterprise/my-requirements`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch your requirements");
  return res.json() as Promise<EnterpriseRequirement[]>;
}

export async function publishEnterpriseRequirement(
  data: Record<string, unknown> | Partial<EnterpriseRequirement>,
) {
  const res = await fetch(`${API_URL}/api/enterprise/requirements`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to publish requirement");
  return json;
}

export async function submitQuotation(
  requirementId: number | string,
  data: {
    offered_quantity: number;
    offered_price: number;
    available_date?: string | undefined;
    notes?: string | undefined;
  },
) {
  const res = await fetch(`${API_URL}/api/enterprise/requirements/${requirementId}/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to submit quotation");
  return json;
}

export async function fetchEnterpriseSummary() {
  const res = await fetch(`${API_URL}/api/enterprise/summary`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch enterprise summary");
  return res.json() as Promise<{
    metrics: {
      total_spend: number;
      total_volume: number;
      total_orders: number;
      total_suppliers: number;
    };
    topCrops: Array<{ crop_name: string; volume: number; spend: number; orders_count: number }>;
    recentOrders: Order[];
  }>;
}

export async function repeatEnterpriseOrder(orderId: number | string) {
  const res = await fetch(`${API_URL}/api/enterprise/orders/${orderId}/repeat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to repeat order");
  return json;
}

// =====================================================
// MESSAGES & CONVERSATIONS
// =====================================================

export async function fetchConversations() {
  const res = await fetch(`${API_URL}/api/messages/conversations`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch conversations");
  return res.json() as Promise<Conversation[]>;
}

export async function fetchMessages(conversationId: number | string) {
  const res = await fetch(`${API_URL}/api/messages/conversations/${conversationId}/messages`, {
    headers: { ...getAuthHeader() },
  });
  if (!res.ok) throw new Error("Failed to fetch messages");
  return res.json() as Promise<Message[]>;
}

export async function sendMessage(data: {
  conversation_id?: number;
  receiver_id?: number;
  text: string;
  sender_language?: string;
}) {
  const res = await fetch(`${API_URL}/api/messages/send`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to send message");
  return json as Message;
}

export async function retryMessageTranslation(messageId: number | string, targetLanguage?: string) {
  const res = await fetch(`${API_URL}/api/messages/messages/${messageId}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...getAuthHeader() },
    body: JSON.stringify({ target_language: targetLanguage }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || "Failed to translate message");
  return json;
}

// =====================================================
// AI ASSISTANT API
// =====================================================

export async function callAiChat(data: {
  message: string;
  history?: Array<{ role: string; content: string }>;
  role?: string;
  language?: string;
}) {
  const res = await fetch(`${API_URL}/api/ai/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("AI request failed");
  return res.json() as Promise<{ reply: string; isFallback?: boolean; modelUsed?: string }>;
}

export async function callListingAssistant(cropName: string, notes?: string, language = "en") {
  const res = await fetch(`${API_URL}/api/ai/listing-assistant`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ crop_name: cropName, harvest_notes: notes, language }),
  });
  if (!res.ok) throw new Error("Listing assistant request failed");
  return res.json() as Promise<{ reply: string; isFallback?: boolean }>;
}

// =====================================================
// NOTIFICATIONS API
// =====================================================

export interface AppNotification {
  id: number;
  user_id: number;
  booking_id: number | null;
  type: "sms" | "app";
  title: string | null;
  message: string;
  status: "pending" | "sent" | "failed";
  sent_at: string | null;
  created_at: string;
}

export async function fetchUserNotifications(userId: number | string): Promise<AppNotification[]> {
  const res = await fetch(`${API_URL}/api/notifications/${userId}`, {
    headers: getAuthHeader(),
  });
  if (!res.ok) throw new Error("Failed to fetch notifications");
  return res.json();
}

export async function markNotificationAsRead(notificationId: number | string): Promise<void> {
  const res = await fetch(`${API_URL}/api/notifications/${notificationId}/read`, {
    method: "PATCH",
    headers: getAuthHeader(),
  });
  if (!res.ok) throw new Error("Failed to mark notification as read");
}

export async function markAllNotificationsAsRead(): Promise<void> {
  const res = await fetch(`${API_URL}/api/notifications/read-all`, {
    method: "PATCH",
    headers: getAuthHeader(),
  });
  if (!res.ok) throw new Error("Failed to mark all notifications as read");
}

// =====================================================
// AUDIO TRANSCRIPTION API (GEMINI MULTIMODAL FALLBACK)
// =====================================================

export interface TranscriptionResponse {
  transcript: string;
  language?: string;
  error?: string;
  isFallback?: boolean;
}

export async function transcribeAudioApi({
  audioBase64,
  mimeType = "audio/webm",
  language = "en",
}: {
  audioBase64: string;
  mimeType?: string;
  language?: string;
}): Promise<TranscriptionResponse> {
  const res = await fetch(`${API_URL}/api/ai/transcribe-audio`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    body: JSON.stringify({
      audio: audioBase64,
      mime_type: mimeType,
      language,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Failed to transcribe audio recording.");
  }

  return res.json();
}
