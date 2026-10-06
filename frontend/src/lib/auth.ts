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
  });
}

export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async (): Promise<Profile | null> => {
      const { data: auth } = await djangoApi.auth.getUser();
      if (!auth.user) return null;
      const { data, error } = await djangoApi
        .from("profiles")
        .select("*")
        .eq("user_id", auth.user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
}
