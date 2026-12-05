import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import packageJson from "../../../../package.json";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { SettingsPage } from "./SettingsPage";

describe("SettingsPage", () => {
  it("shows the package version", () => {
    render(
      <ToastProvider>
        <SettingsPage />
      </ToastProvider>,
    );

    expect(screen.getByText(`Version ${packageJson.version}`)).toBeInTheDocument();
  });
});
