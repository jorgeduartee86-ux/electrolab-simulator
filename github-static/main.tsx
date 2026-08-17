import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import ElectroLab from "../app/ElectroLab";
import "../app/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ElectroLab />
  </StrictMode>,
);
