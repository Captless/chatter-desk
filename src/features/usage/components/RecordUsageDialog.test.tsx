import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { db } from "../../../lib/db/database";
import { ToastProvider } from "../../../components/ui/ToastProvider";
import { createFan } from "../../fans/services/fans-service";
import { createCategory, createScript } from "../../scripts/services/scripts-service";
import { deleteUsageEvent, recordUsage } from "../services/usage-service";
import { RecordUsageDialog } from "./RecordUsageDialog";

beforeEach(async () => {
  await Promise.all([
    db.usageEvents.clear(),
    db.scriptFanUses.clear(),
    db.fans.clear(),
    db.categories.clear(),
    db.scripts.clear(),
  ]);
});

async function seedScript(text = "Opening message.") {
  return createScript({ text, categoryId: null, tags: [] });
}

async function seedFan(name: string) {
  return createFan({ displayName: name, note: null });
}

describe("RecordUsageDialog", () => {
  it("records the chosen script for the preset fan", async () => {
    const user = userEvent.setup();
    const fan = await seedFan("NightOwl");
    const script = await seedScript("Hey there, welcome back.");

    render(
      <ToastProvider>
        <RecordUsageDialog
          preset={{ script, fan }}
          onClose={() => {}}
        />
      </ToastProvider>,
    );

    expect(screen.getAllByText("Hey there, welcome back.").length).toBeGreaterThan(0);
    await user.click(screen.getByRole("button", { name: "Record as used" }));

    await waitFor(async () => expect(await db.usageEvents.count()).toBe(1));
    const event = await db.usageEvents.toArray();
    expect(event[0]).toMatchObject({
      fanId: fan.id,
      scriptId: script.id,
      textSnapshot: "Hey there, welcome back.",
      usageType: "original",
      note: null,
    });
  });

  it("shows only the chosen script, with no edit, custom, or note controls", async () => {
    const script = await seedScript("Chosen script text.");

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan: null }} onClose={() => {}} />
      </ToastProvider>,
    );

    expect(screen.getAllByText("Chosen script text.").length).toBeGreaterThan(0);
    expect(screen.queryByText(/Edit before recording/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Record a custom message instead/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Add a note to this record/)).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: /Record note/ })).not.toBeInTheDocument();
  });

  it("filters the script picker by category and tags", async () => {
    const category = await createCategory({ name: "Warm" });
    const warm = await createScript({
      text: "Warm hello.",
      categoryId: category.id,
      tags: ["first"],
    });
    const cold = await createScript({
      text: "Cold hello.",
      categoryId: null,
      tags: ["second"],
    });
    const user = userEvent.setup();

    render(
      <ToastProvider>
        <RecordUsageDialog onClose={() => {}} />
      </ToastProvider>,
    );

    expect(await screen.findByText("Warm hello.")).toBeInTheDocument();
    expect(screen.getByText("Cold hello.")).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText("Filter by category"), category.id);
    await waitFor(() =>
      expect(screen.queryByText("Cold hello.")).not.toBeInTheDocument(),
    );

    await user.type(screen.getByRole("searchbox", { name: /Find the script used/ }), "nope");
    await waitFor(() =>
      expect(screen.queryByText("Warm hello.")).not.toBeInTheDocument(),
    );
    expect(warm.text).toContain("Warm");
    expect(cold.text).toContain("Cold");
  });

  it("creates a fan alias inline before recording a script use", async () => {
    const user = userEvent.setup();
    const script = await seedScript("Inline fan message.");

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan: null }} onClose={() => {}} />
      </ToastProvider>,
    );

    await user.type(screen.getByRole("searchbox", { name: /Find or create a fan/ }), "MoonFox");
    await user.click(screen.getByRole("button", { name: /Add .*MoonFox/ }));
    await user.click(screen.getByRole("button", { name: "Record as used" }));

    await waitFor(async () => expect(await db.usageEvents.count()).toBe(1));
    const [event] = await db.usageEvents.toArray();
    const [fan] = await db.fans.toArray();
    expect(fan?.displayName).toBe("MoonFox");
    expect(event?.fanId).toBe(fan?.id);
    expect(event?.scriptId).toBe(script.id);
  });

  it("records the same script use for multiple fans", async () => {
    const user = userEvent.setup();
    const script = await seedScript("Group message.");
    await seedFan("NightOwl");
    await seedFan("MoonFox");

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan: null }} onClose={() => {}} />
      </ToastProvider>,
    );

    await user.click(await screen.findByRole("button", { name: /NightOwl/ }));
    await user.click(await screen.findByRole("button", { name: /MoonFox/ }));
    await user.click(screen.getByRole("button", { name: "Record as used" }));

    await waitFor(async () => expect(await db.usageEvents.count()).toBe(2));
    const events = await db.usageEvents.toArray();
    expect(events.map((event) => event.textSnapshot)).toEqual([
      "Group message.",
      "Group message.",
    ]);
    expect(new Set(events.map((event) => event.fanId)).size).toBe(2);
  });

  it("hides selected fans from the picker results", async () => {
    const user = userEvent.setup();
    await seedFan("NightOwl");
    const fan = await db.fans.toArray();

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ fan: fan[0] ?? null }} onClose={() => {}} />
      </ToastProvider>,
    );

    expect(screen.getByText("NightOwl")).toBeInTheDocument();
    await user.type(screen.getByRole("searchbox", { name: /Find or create a fan/ }), "Night");
    expect(screen.queryByRole("button", { name: /^NightOwlAdd$/ })).not.toBeInTheDocument();
  });

  it("lists every active fan when no search is entered", async () => {
    await seedFan("Alpha");
    await seedFan("Bravo");

    render(
      <ToastProvider>
        <RecordUsageDialog onClose={() => {}} />
      </ToastProvider>,
    );

    expect(await screen.findByRole("button", { name: /Alpha/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Bravo/ })).toBeInTheDocument();
  });

  it("warns before discarding a changed preset fan", async () => {
    const user = userEvent.setup();
    const fan = await seedFan("NightOwl");
    const script = await seedScript("Discard fan message.");

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan }} onClose={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Remove NightOwl" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Discard this record?")).toBeInTheDocument();
  });

  it("warns before discarding a changed preset script", async () => {
    const user = userEvent.setup();
    const script = await seedScript("Discard script message.");

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan: null }} onClose={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Change" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByText("Discard this record?")).toBeInTheDocument();
  });

  it("does not record a use when changes are discarded", async () => {
    const user = userEvent.setup();
    const fan = await seedFan("NightOwl");
    const script = await seedScript("Discarded message.");
    const onClose = vi.fn();

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan }} onClose={onClose} />
      </ToastProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Remove NightOwl" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(await screen.findByRole("button", { name: "Discard" }));

    expect(onClose).toHaveBeenCalled();
    expect(await db.usageEvents.count()).toBe(0);
  });

  it("shows the used badge and blocks a preset fan/script pair", async () => {
    const fan = await seedFan("NightOwl");
    const script = await seedScript("Already sent.");
    await recordUsage({
      fan: { kind: "existing", fanId: fan.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan }} onClose={() => {}} />
      </ToastProvider>,
    );

    expect(await screen.findByText(/Used with NightOwl/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record as used" })).toBeDisabled();
  });

  it("disables an already-used script in the picker", async () => {
    const fan = await seedFan("NightOwl");
    const used = await seedScript("Used script text.");
    await seedScript("Fresh script text.");
    await recordUsage({
      fan: { kind: "existing", fanId: fan.id },
      usageType: "original",
      scriptId: used.id,
      text: "",
      note: null,
    });

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ fan }} onClose={() => {}} />
      </ToastProvider>,
    );

    const usedButton = (await screen.findByText("Used script text.")).closest("button");
    expect(usedButton).not.toBeNull();
    await waitFor(() => expect(usedButton).toBeDisabled());
    expect(await screen.findByText(/Used with NightOwl/)).toBeInTheDocument();
  });

  it("keeps the used badge after the usage record is deleted", async () => {
    const fan = await seedFan("NightOwl");
    const script = await seedScript("Permanent block.");
    const recorded = await recordUsage({
      fan: { kind: "existing", fanId: fan.id },
      usageType: "original",
      scriptId: script.id,
      text: "",
      note: null,
    });
    await deleteUsageEvent(recorded.event.id);

    render(
      <ToastProvider>
        <RecordUsageDialog preset={{ script, fan }} onClose={() => {}} />
      </ToastProvider>,
    );

    expect(await screen.findByText(/Used with NightOwl/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Record as used" })).toBeDisabled();
  });
});
