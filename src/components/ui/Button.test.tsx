import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("exposes a busy, disabled state while loading", () => {
    render(<Button loading>Save script</Button>);

    const button = screen.getByRole("button", { name: "Save script" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("derives an accessible name from an icon button's text", () => {
    const Icon = () => <svg aria-hidden />;
    render(
      <Button>
        <Icon />
        Record usage
      </Button>,
    );

    expect(screen.getByRole("button", { name: "Record usage" })).toBeInTheDocument();
  });
});
