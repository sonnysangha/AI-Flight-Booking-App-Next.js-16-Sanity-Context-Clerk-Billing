// @vitest-environment jsdom

import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CONCIERGE_SUGGESTIONS } from "@/components/concierge/concierge-prompts";
import { ConciergeToolPart } from "@/components/concierge/concierge-result";

const noopApproval = () => undefined;

describe("flight concierge experience", () => {
  it("offers the natural London-to-Paris relative-date brief as a real prompt", () => {
    expect(CONCIERGE_SUGGESTIONS[0]).toEqual({
      label: "Find a flight",
      prompt:
        "I need a flight in 2 days' time, early morning around 9am, from London to Paris. Window seat preferred—find the cheapest ticket available.",
    });
  });

  it("renders semantic resolution and hard filters as a safe Sanity Context trace", () => {
    render(
      <ConciergeToolPart
        onApproval={noopApproval}
        part={{
          type: "tool-search_context_flights",
          state: "output-available",
          input: { rawQuery: "*[_type == 'flight']{secretImplementation}" },
          output: {
            source: "sanity-context",
            resolution: {
              origin: [
                { city: "London", iataCode: "LHR", name: "London Heathrow" },
              ],
              destination: [
                {
                  city: "Paris",
                  iataCode: "CDG",
                  name: "Paris Charles de Gaulle",
                },
              ],
            },
            filters: {
              departureLocalDate: "2026-08-22",
              targetDepartureLocalTime: "09:00",
              earliestDepartureAt: "2026-08-22T06:30:00.000Z",
              latestDepartureAt: "2026-08-22T09:30:00.000Z",
              cabinClass: "cheapest-available",
              seatPreference: "window",
            },
            flights: [{ id: "flight-lhr-cdg" }],
            trace: [
              "Sanity Context semantic airport resolution",
              "Sanity Context hard GROQ flight and fare filtering",
            ],
          },
        }}
      />,
    );

    const trace = screen.getByRole("group", {
      name: "Sanity Context flight discovery trace",
    });
    expect(
      within(trace).getByRole("article", {
        name: /Semantic airport resolution/i,
      }),
    ).toHaveTextContent("London (LHR) → Paris (CDG)");
    expect(
      within(trace).getByRole("article", {
        name: "Hard GROQ flight and fare filters",
      }),
    ).toHaveTextContent(
      "Sat 22 Aug · around 09:00 · cheapest available cabin · 1 published match",
    );
    expect(
      within(trace).getByText(
        "Window seat preference will be checked against live seats next.",
      ),
    ).toBeVisible();
    expect(
      screen.queryByText(
        /secretImplementation|earliestDepartureAt|2026-08-22T06:30/i,
      ),
    ).not.toBeInTheDocument();
  });

  it("renders verified single-leg tool output as exact flight cards", () => {
    render(
      <ConciergeToolPart
        onApproval={noopApproval}
        part={{
          type: "tool-render_flight_options",
          state: "output-available",
          output: {
            cabinClass: "economy",
            flights: [
              {
                id: "flight-lhr-cdg",
                flightNumber: "SC301",
                origin: { iata: "LHR", timezone: "Europe/London" },
                destination: { iata: "CDG", timezone: "Europe/Paris" },
                departureAt: "2026-08-22T08:00:00.000Z",
                arrivalAt: "2026-08-22T09:20:00.000Z",
                cabinClass: "economy",
                currency: "USD",
                baseFareMinor: 8900,
                remainingSeats: 104,
              },
            ],
          },
        }}
      />,
    );

    const group = screen.getByRole("group", {
      name: "Economy single-leg flight options",
    });
    expect(within(group).getByText("MATCHING DEPARTURE OPTIONS")).toBeVisible();
    const flight = within(group).getByRole("article", {
      name: /SC301, LHR to CDG, departing Sat 22 Aug, 09:00, \$89/i,
    });
    expect(within(flight).getByText("LHR → CDG · Economy")).toBeVisible();
    expect(within(flight).getByText("104 seats left")).toBeVisible();
    expect(within(group).queryByText("RETURN OPTIONS")).not.toBeInTheDocument();
  });

  it("renders exact local schedule, route, cabin, fare and capacity from structured tool output", () => {
    render(
      <ConciergeToolPart
        onApproval={noopApproval}
        part={{
          type: "tool-render_round_trip_options",
          state: "output-available",
          output: {
            cabinClass: "economy",
            outbound: [
              {
                id: "flight-lhr-cdg",
                flightNumber: "AD204",
                origin: { iata: "LHR", timezone: "Europe/London" },
                destination: { iata: "CDG", timezone: "Europe/Paris" },
                departureAt: "2026-08-21T07:55:00.000Z",
                arrivalAt: "2026-08-21T09:15:00.000Z",
                cabinClass: "economy",
                currency: "USD",
                baseFareMinor: 8900,
                remainingSeats: 7,
              },
            ],
            inbound: [
              {
                id: "flight-cdg-lhr",
                flightNumber: "AD205",
                origin: { iata: "CDG", timezone: "Europe/Paris" },
                destination: { iata: "LHR", timezone: "Europe/London" },
                departureAt: "2026-08-24T16:00:00.000Z",
                arrivalAt: "2026-08-24T17:20:00.000Z",
                cabinClass: "economy",
                currency: "USD",
                baseFareMinor: 9200,
                remainingSeats: 5,
              },
            ],
          },
        }}
      />,
    );

    const outbound = screen.getByRole("article", {
      name: /AD204, LHR to CDG/i,
    });
    expect(within(outbound).getByText("LHR → CDG · Economy")).toBeVisible();
    expect(
      within(outbound).getByText(/Departs Fri 21 Aug, 08:55/i),
    ).toBeVisible();
    expect(within(outbound).getByText("$89")).toBeVisible();
    expect(within(outbound).getByText("7 seats left")).toBeVisible();
    expect(
      screen.getByRole("article", { name: /AD205, CDG to LHR/i }),
    ).toBeVisible();
  });

  it("shows only live seat options returned by the seat tool with their real fees", () => {
    render(
      <ConciergeToolPart
        onApproval={noopApproval}
        onQuickReply={() => undefined}
        part={{
          type: "tool-get_live_seat_options",
          state: "output-available",
          output: {
            flightId: "flight-lhr-cdg",
            cabinClass: "economy",
            options: [
              {
                seatCode: "12A",
                position: "window",
                product: "standard",
                seatFeeMinor: 1200,
                available: true,
              },
            ],
          },
        }}
      />,
    );

    const seat = screen.getByRole("button", {
      name: "Choose 12A, Window, Standard, $12 seat fee",
    });
    expect(within(seat).getByText("Window · Standard")).toBeVisible();
    expect(within(seat).getByText("$12 seat fee")).toBeVisible();
  });

  it("renders an authoritative quote breakdown and explicit approval controls", () => {
    const onApproval = vi.fn();
    const { rerender } = render(
      <ConciergeToolPart
        onApproval={onApproval}
        part={{
          type: "tool-quote_round_trip",
          state: "output-available",
          output: {
            cabinClass: "economy",
            currency: "USD",
            baseFareMinor: 18100,
            seatFeesMinor: 1920,
            proDiscountMinor: 480,
            totalMinor: 20020,
          },
        }}
      />,
    );

    const quote = screen.getByLabelText("Live round-trip quote $200.20");
    expect(within(quote).getByText("$200.20")).toBeVisible();
    expect(
      within(quote).getByText("Base $181 · seats $19.20 · Pro saved $4.80"),
    ).toBeVisible();

    rerender(
      <ConciergeToolPart
        onApproval={onApproval}
        part={{
          type: "tool-hold_round_trip",
          state: "approval-requested",
          approval: { id: "approval-1", isAutomatic: false },
          input: {
            cabinClass: "economy",
            outbound: { flightId: "flight-lhr-cdg", seatCode: "12A" },
            inbound: { flightId: "flight-cdg-lhr", seatCode: "14F" },
          },
        }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Continue booking" }));
    expect(onApproval).toHaveBeenCalledWith("approval-1", true);
  });

  it("makes the real Sanity Context query stage visible without exposing raw GROQ", () => {
    render(
      <ConciergeToolPart
        onApproval={noopApproval}
        part={{
          type: "dynamic-tool",
          toolName: "groq_query",
          state: "input-available",
          input: { query: "sensitive implementation detail" },
        }}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Sanity Context → querying the published schedule…",
    );
    expect(
      screen.queryByText("sensitive implementation detail"),
    ).not.toBeInTheDocument();
  });
});
