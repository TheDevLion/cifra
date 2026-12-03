import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { SheetPage } from "./modules/sheet/SheetPage.tsx";
import "./styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("missing root");

createRoot(root).render(
  <StrictMode>
    <SheetPage />
  </StrictMode>,
);
