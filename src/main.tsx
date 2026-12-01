import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import "@/styles/index.css";
import { AppProviders } from "@/app/providers";
import { createAppRouter } from "@/app/router";

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

const router = createAppRouter();

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
);
