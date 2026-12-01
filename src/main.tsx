import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/styles/index.css";
import { AppProviders } from "@/app/providers";

function Placeholder() {
  return <main className="p-panel-x text-headline">Weather</main>;
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <Placeholder />
    </AppProviders>
  </StrictMode>,
);
