import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TimeField } from "../src/components/common/time_field";

describe("TimeField", () => {
  it("lists All Day first and picks a time in 15 minute steps", async () => {
    const changes: string[] = [];
    render(<TimeField label="Time" value="" onChange={(value) => changes.push(value)} />);
    const select = screen.getByLabelText("Time");
    expect((select as HTMLSelectElement).options[0]?.text).toBe("All Day");
    expect((select as HTMLSelectElement).options).toHaveLength(97);
    await userEvent.selectOptions(select, "18:30");
    expect(changes).toEqual(["18:30"]);
  });

  it("keeps a time that is not on the list", () => {
    render(<TimeField label="Time" value="09:07" onChange={() => {}} />);
    expect(screen.getByRole("option", { name: "9:07 AM" })).toBeInTheDocument();
  });
});
