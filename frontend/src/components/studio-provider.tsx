"use client";

import { createContext, useContext, type ReactNode } from "react";

import { useStudioSettings } from "@/hooks/use-studio";
import {
  defaultStudioSettings,
  type StudioSettings,
} from "@/types/studio";

const StudioContext = createContext<StudioSettings>(defaultStudioSettings);

/**
 * Makes the live studio profile available to client components. The static
 * defaults render immediately, then the API value replaces them.
 */
export function StudioProvider({ children }: { children: ReactNode }) {
  const { data } = useStudioSettings();

  return (
    <StudioContext.Provider value={data ?? defaultStudioSettings}>
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio(): StudioSettings {
  return useContext(StudioContext);
}
