"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  fetchStudioSettings,
  updateStudioSettings,
} from "@/lib/api/studio";
import type { UpdateStudioSettingsPayload } from "@/types/studio";

export const studioKeys = {
  all: ["studio"] as const,
  settings: () => [...studioKeys.all, "settings"] as const,
};

/**
 * Studio contact details. The public site and the admin form share this cache,
 * so saving in admin updates every mounted page immediately.
 */
export function useStudioSettings() {
  return useQuery({
    queryKey: studioKeys.settings(),
    queryFn: fetchStudioSettings,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useUpdateStudioSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateStudioSettingsPayload) =>
      updateStudioSettings(payload),
    onSuccess: (settings) => {
      queryClient.setQueryData(studioKeys.settings(), settings);
    },
  });
}
