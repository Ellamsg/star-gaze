import apiClient from "./client";
import type { ApiResponse } from "@/types/api";
import type {
  StudioSettings,
  UpdateStudioSettingsPayload,
} from "@/types/studio";

/** Public contact details used by the marketing and booking pages. */
export async function fetchStudioSettings(): Promise<StudioSettings> {
  const response = await apiClient.get<ApiResponse<StudioSettings>>(
    "/api/studio"
  );
  return response.data.data;
}

/** Admin-only save. Requires the settings:write permission. */
export async function updateStudioSettings(
  payload: UpdateStudioSettingsPayload
): Promise<StudioSettings> {
  const response = await apiClient.put<ApiResponse<StudioSettings>>(
    "/api/admin/studio",
    payload
  );
  return response.data.data;
}
