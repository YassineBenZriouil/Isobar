import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";
import { startThemeSync } from "@/stores/theme";
import { createQueryClient } from "./queryClient";

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => startThemeSync(), []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
