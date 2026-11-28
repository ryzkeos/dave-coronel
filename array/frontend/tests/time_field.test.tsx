import { useState } from "react";
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimeField } from "../src/components/common/time_field";
import { DateTimeField } from "../src/components/common/date_time_field";
import { Modal } from "../src/components/common/modal";
import { Row } from "../src/components/common/row";

function Harness({ start = "" }: { start?: string }) {
  const [value, set_value] = useState(start);
  return (
    <>
      <TimeField label="Time" empty_label="All Day" value={value} onChange={set_value} />
      <output data-testid="value">{value}</output>
    </>
  );
}

describe("TimeField", () => {
  it("shows the empty label and opens a picker with hour, minute and period", async () => {
    render(<Harness />);
    expect(screen.getByLabelText("Time")).toHaveValue("All Day");
    await userEvent.click(screen.getByLabelText("Time"));
    expect(screen.getByRole("dialog", { name: "Choose Time" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Hour" }).querySelectorAll("button")).toHaveLength(12);
    expect(screen.getByRole("group", { name: "Minute" }).querySelectorAll("button")).toHaveLength(12);
    expect(screen.getByRole("group", { name: "Period" }).querySelectorAll("button")).toHaveLength(2);
  });

  it("stores the time as 24 hour text and shows it for people", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByLabelText("Time"));
    await userEvent.click(screen.getByRole("button", { name: "6" }));
    await userEvent.click(screen.getByRole("button", { name: "30" }));
    await userEvent.click(screen.getByRole("button", { name: "PM" }));
    expect(screen.getByTestId("value")).toHaveTextContent("18:30");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getByLabelText("Time")).toHaveValue("6:30 PM");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("clears the time", async () => {
    render(<Harness start="09:30" />);
    await userEvent.click(screen.getByLabelText("Time"));
    await userEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByTestId("value")).toBeEmptyDOMElement();
  });

  it("keeps a minute that is not on the 5 minute list", async () => {
    render(<Harness start="09:07" />);
    await userEvent.click(screen.getByLabelText("Time"));
    expect(screen.getByRole("button", { name: "07" })).toHaveAttribute("aria-pressed", "true");
  });

  it("closes only the picker on escape, not the dialog under it", async () => {
    let closed = false;
    render(
      <Modal open title="Edit" onClose={() => (closed = true)}>
        <Harness />
      </Modal>,
    );
    await userEvent.click(screen.getByLabelText("Time"));
    fireEvent.keyDown(screen.getByRole("dialog", { name: "Choose Time" }), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Choose Time" })).not.toBeInTheDocument();
    expect(closed).toBe(false);
    expect(screen.getByRole("dialog", { name: "Edit" })).toBeInTheDocument();
  });
});

describe("DateTimeField", () => {
  it("joins a date and a time into one value", async () => {
    const changes: string[] = [];
    function Wrap() {
      const [value, set_value] = useState("");
      return <DateTimeField label="Start" value={value} onChange={(next) => (changes.push(next), set_value(next))} />;
    }
    render(<Wrap />);
    await userEvent.click(screen.getByLabelText("Start Date"));
    await userEvent.click(screen.getByRole("button", { name: "Today" }));
    await userEvent.click(screen.getByLabelText("Start Time"));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(screen.getByLabelText("Start Time"));
    await userEvent.click(screen.getByRole("button", { name: "9" }));
    expect(changes.at(-1)).toMatch(/^\d{4}-\d{2}-\d{2}T09:00$/);
  });
});

describe("Row", () => {
  it("applies the justify and wrap classes", () => {
    render(
      <Row justify="around" wrap data-testid="row">
        <span>a</span>
      </Row>,
    );
    expect(screen.getByTestId("row")).toHaveClass("row", "row_around", "row_wrap");
  });
});

describe("Escape on the trigger", () => {
  it("closes only the picker when focus is on the field", async () => {
    let closed = false;
    render(
      <Modal open title="Edit" onClose={() => (closed = true)}>
        <Harness />
      </Modal>,
    );
    await userEvent.click(screen.getByLabelText("Time"));
    screen.getByLabelText("Time").focus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Choose Time" })).not.toBeInTheDocument();
    expect(closed).toBe(false);
  });
});
