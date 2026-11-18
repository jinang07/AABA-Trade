import { useQuery } from "@tanstack/react-query";
import { djangoApi } from "@/lib/api";
import type { Profile } from "@/lib/django-types";

export type { Profile };

export function useCurrentUser() {
  return useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const { data } = await djangoApi.auth.getUser();
      return data.user ?? null;
    },
    staleTime: 1000 * 60 * 2,
  });
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async (): Promise<Profile | null> => {
      const { data: auth } = await djangoApi.auth.getUser();
      if (!auth.user) return null;

      // 1. Fetch live profile from Django backend
      try {
        const { data, error } = await djangoApi
          .from("profiles")
          .select("*")
          .eq("user_id", auth.user.id)
          .maybeSingle();

        if (data && !error) {
          if (data.role === "buyer" && !data.company_registration_number && data.gst_number) {
            data.company_registration_number = data.gst_number;
          }
          if (typeof window !== "undefined") {
            localStorage.setItem("aaba_django_profile", JSON.stringify(data));
          }
          return data;
        }
      } catch {
        // Fall through to offline cache
      }

      // 2. Fallback to cached profile if server unreachable
      const cached = typeof window !== "undefined" ? localStorage.getItem("aaba_django_profile") : null;
      if (cached) {
        try {
          const parsed = JSON.parse(cached) as Profile;
          if (parsed && parsed.role === "buyer" && !parsed.company_registration_number && parsed.gst_number) {
            parsed.company_registration_number = parsed.gst_number;
          }
          return parsed;
        } catch {
          // ignore
        }
      }

      return null;
    },
    staleTime: 1000 * 30,
  });
}
