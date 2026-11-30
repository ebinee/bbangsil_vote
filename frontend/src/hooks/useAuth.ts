import useSWR from "swr";
import type { MeResponse } from "@/lib/types";

export function useAuth() {
  const { data, error, isLoading, mutate } = useSWR<MeResponse>("/auth/me", {
    shouldRetryOnError: false,
  });

  return {
    user: data,
    isLoading,
    isLoggedIn: !error && !!data,
    mutate,
  };
}
