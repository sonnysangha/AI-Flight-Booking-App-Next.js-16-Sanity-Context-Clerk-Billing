// @vitest-environment jsdom

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { seatAriaLabel } from "@/lib/seat-layout";
import type { FlightSearchInput } from "@/lib/types";
import { buildDemoSearch, buildDemoSeatMap } from "./demo-data";
import { SeatMap } from "./seat-map";

const search: FlightSearchInput = {
  tripType: "round-trip",
  originIata: "DXB",
  destinationIata: "LHR",
  departDate: "2026-08-24",
  returnDate: "2026-08-31",
  cabinClass: "economy",
};
const flight = buildDemoSearch(search).outbound.flights[0];
const map = buildDemoSeatMap(flight, "economy");

describe("visual aircraft seat booker", () => {
  it("renders First, Business, then Economy with the fixed row boundaries", () => {
    const { container } = render(
      <SeatMap
        map={map}
        selectedCabin="economy"
        onSelect={() => undefined}
        onChangeCabin={() => undefined}
      />,
    );
    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent),
    ).toEqual(["First Class", "Business Class", "Economy"]);
    expect(
      container.querySelectorAll(".cabin-first .aircraft-row"),
    ).toHaveLength(2);
    expect(
      container.querySelectorAll(".cabin-business .aircraft-row"),
    ).toHaveLength(5);
    expect(
      container.querySelectorAll(".cabin-economy .aircraft-row"),
    ).toHaveLength(18);
  });

  it("only enables seats in the selected cabin and exposes useful seat labels", () => {
    const onSelect = vi.fn();
    render(
      <SeatMap
        map={map}
        selectedCabin="economy"
        onSelect={onSelect}
        onChangeCabin={() => undefined}
      />,
    );
    expect(
      screen.getByRole("button", {
        name: /1A, First Class window, available, \$45/i,
      }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", {
        name: /3A, Business Class window, available, \$30/i,
      }),
    ).toBeDisabled();
    const economySeat = screen.getByRole("button", {
      name: /12A, Economy window, available, \$12/i,
    });
    expect(economySeat).toBeEnabled();
    fireEvent.click(economySeat);
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ seatCode: "12A", cabinClass: "economy" }),
    );
  });

  it("renders the full layout when an empty occupancy overlay is normalized to available", () => {
    const emptyOverlayMap = {
      ...map,
      cabins: map.cabins.map((section) => ({
        ...section,
        remainingSeats: section.seats.length,
        seats: section.seats.map((seat) => {
          const availableSeat = {
            ...seat,
            availability: "available" as const,
            available: true,
            selectable: seat.cabinClass === "economy",
          };
          return { ...availableSeat, ariaLabel: seatAriaLabel(availableSeat) };
        }),
      })),
    };
    const { container } = render(
      <SeatMap
        map={emptyOverlayMap}
        selectedCabin="economy"
        onSelect={() => undefined}
        onChangeCabin={() => undefined}
      />,
    );
    expect(container.querySelectorAll(".seat")).toHaveLength(136);
    expect(
      container.querySelectorAll(".cabin-first .seat:disabled"),
    ).toHaveLength(8);
    expect(
      container.querySelectorAll(".cabin-business .seat:disabled"),
    ).toHaveLength(20);
    expect(
      container.querySelectorAll(".cabin-economy .seat:not(:disabled)"),
    ).toHaveLength(108);
    expect(
      screen.getByRole("button", {
        name: /^9B, Economy middle, available, \$5$/i,
      }),
    ).toBeEnabled();
  });

  it("keeps muted cabins present with an explicit class-change explanation", () => {
    render(
      <SeatMap
        map={map}
        selectedCabin="economy"
        onSelect={() => undefined}
        onChangeCabin={() => undefined}
      />,
    );
    const firstCabin = screen.getByRole("region", {
      name: "First Class cabin",
    });
    const businessCabin = screen.getByRole("region", {
      name: "Business Class cabin",
    });
    expect(
      within(firstCabin).getByText("Choose First Class to select these seats"),
    ).toBeVisible();
    expect(
      within(businessCabin).getByText(
        "Choose Business Class to select these seats",
      ),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Change cabin" })).toBeEnabled();
  });
});
