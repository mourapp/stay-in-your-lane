import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { initAds } from "./ads";

void initAds();

const blockZoom = (event: Event) => event.preventDefault();
document.addEventListener("gesturestart", blockZoom);
document.addEventListener("gesturechange", blockZoom);
document.addEventListener("gestureend", blockZoom);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
