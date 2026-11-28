import { useEffect, useState } from "react";

export type AppRole = "farmer" | "staff" | "admin" | "individual_buyer" | "enterprise_buyer";

export interface FarmerProfile {
  id: number;
  farmer_id: string;
  village: string | null;
  address: string | null;
}

export interface BuyerProfile {
  id: number;
  delivery_address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
}

export interface EnterpriseProfile {
  id: number;
  company_name: string;
  business_type: string;
  gst_number: string | null;
  contact_person: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  business_address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  verification_status: string;
}

export type AppUser = {
  id: number;
  name: string;
  phone: string;
  role: AppRole;
  preferred_language?: string;
  email?: string | null;
  farmer_record_id?: number | null;
  profile?: FarmerProfile | BuyerProfile | EnterpriseProfile | null;
};

export const API_URL = "http://localhost:5000";

export function useSession() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  function syncAuthSession() {
    const savedUser = localStorage.getItem("agronex_user");
    const token = localStorage.getItem("agronex_token");

    if (savedUser && token) {
      try {
        const parsed = JSON.parse(savedUser);
        setUser(parsed);
        // Verify with backend
        fetch(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((res) => {
            if (res.ok) {
              return res.json();
            } else if (res.status === 401 || res.status === 403) {
              // Token expired or invalid
              localStorage.removeItem("agronex_token");
              localStorage.removeItem("agronex_user");
              setUser(null);
              return null;
            }
            return null;
          })
          .then((data) => {
            if (data?.user) {
              setUser(data.user);
              localStorage.setItem("agronex_user", JSON.stringify(data.user));
            }
          })
          .catch(() => {});
      } catch {
        localStorage.removeItem("agronex_user");
        localStorage.removeItem("agronex_token");
        setUser(null);
      }
    } else {
      setUser(null);
    }
    setLoading(false);
  }

  useEffect(() => {
    syncAuthSession();

    window.addEventListener("agronex_auth_change", syncAuthSession);
    window.addEventListener("storage", syncAuthSession);

    return () => {
      window.removeEventListener("agronex_auth_change", syncAuthSession);
      window.removeEventListener("storage", syncAuthSession);
    };
  }, []);

  return {
    session: user ? { user } : null,
    user,
    loading,
    syncAuthSession,
  };
}

export function useRole(user: AppUser | null) {
  return {
    data: user?.role ?? null,
    isLoading: false,
    error: null,
  };
}

export function useProfile(user: AppUser | null) {
  return {
    data: user
      ? {
          id: user.id,
          full_name: user.name,
          phone: user.phone,
          role: user.role,
          preferred_language: user.preferred_language,
          profile: user.profile,
        }
      : null,
    isLoading: false,
    error: null,
  };
}

export async function loginUser(phone: string, password: string) {
  const response = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      phone,
      password,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Login failed");
  }

  localStorage.setItem("agronex_token", data.token);
  localStorage.setItem("agronex_user", JSON.stringify(data.user));

  if (data.user.preferred_language) {
    localStorage.setItem("agronex_lang", data.user.preferred_language);
  }

  window.dispatchEvent(new Event("agronex_auth_change"));

  return data;
}

export interface RegisterPayload {
  name: string;
  phone: string;
  password: string;
  role: AppRole;
  preferred_language?: string | undefined;
  email?: string | undefined;
  village?: string | undefined;
  address?: string | undefined;
  delivery_address?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  pincode?: string | undefined;
  company_name?: string | undefined;
  business_type?: string | undefined;
  gst_number?: string | undefined;
  contact_person?: string | undefined;
  contact_email?: string | undefined;
  contact_phone?: string | undefined;
  business_address?: string | undefined;
}

export async function registerUser(payload: RegisterPayload) {
  const response = await fetch(`${API_URL}/api/auth/register`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Registration failed");
  }

  if (data.token) {
    localStorage.setItem("agronex_token", data.token);
    localStorage.setItem("agronex_user", JSON.stringify(data.user));
    if (data.user.preferred_language) {
      localStorage.setItem("agronex_lang", data.user.preferred_language);
    }
    window.dispatchEvent(new Event("agronex_auth_change"));
  }

  return data;
}

export function logoutUser() {
  localStorage.removeItem("agronex_token");
  localStorage.removeItem("agronex_user");
  window.dispatchEvent(new Event("agronex_auth_change"));
  window.location.href = "/auth";
}
