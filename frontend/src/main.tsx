import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";
import "./styles.css";

// Normalize Capacitor Android initial path if loaded as /index.html
if (
  typeof window !== "undefined" &&
  (window.location.pathname === "/index.html" || window.location.pathname.endsWith("/index.html"))
) {
  window.history.replaceState(null, "", "/");
}

const router = getRouter();

const rootElement = document.getElementById("root");
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(<RouterProvider router={router} />);
}
