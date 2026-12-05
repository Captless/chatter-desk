import { createBrowserRouter, Navigate } from "react-router-dom";
import { AppShell } from "./AppShell";
import { RouteErrorPage } from "./RouteErrorPage";
import { QuickCopyPage } from "../features/scripts/pages/QuickCopyPage";
import { ScriptsPage } from "../features/scripts/pages/ScriptsPage";
import { FansPage } from "../features/fans/pages/FansPage";
import { FlowsPage } from "../features/flows/pages/FlowsPage";
import { SettingsPage } from "../features/settings/pages/SettingsPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <Navigate to="/scripts" replace /> },
      { path: "quick", element: <QuickCopyPage /> },
      { path: "scripts", element: <ScriptsPage /> },
      { path: "scripts/:scriptId", element: <ScriptsPage /> },
      { path: "fans", element: <FansPage /> },
      { path: "fans/:fanId", element: <FansPage /> },
      { path: "flows", element: <FlowsPage /> },
      { path: "flows/:flowId", element: <FlowsPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "*", element: <Navigate to="/scripts" replace /> },
    ],
  },
]);
