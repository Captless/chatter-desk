import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import { App } from "./app/App";
import { installSwipeBackGuard } from "./app/blockSwipeBack";
import { applyTheme, getTheme } from "./app/theme";
import "./styles/global.css";

registerSW({ immediate: true });
installSwipeBackGuard();
applyTheme(getTheme());

const container = document.getElementById("root");
if (!container) {
  throw new Error("Application root element is missing");
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
