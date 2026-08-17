import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { ResearchDecisionView } from "./ResearchDecisionView";
import { useGameStore } from "@/store/useGameStore";

describe("ResearchDecisionView", () => {
  beforeEach(() => {
    act(() => {
      useGameStore.getState().resetGame({ mapSize: 16, seed: 8_080 });
    });
  });

  it("renders technology from live turn, player, progression, and DAG state", () => {
    render(<ResearchDecisionView kind="tech" />);

    expect(screen.getByTestId("research-active-player")).toHaveTextContent("Player 1");
    expect(screen.getByTestId("research-turn")).toHaveTextContent("1");
    expect(screen.getByTestId("active-research-name")).toHaveTextContent("No target selected");
    expect(screen.getByText("0/5")).toBeInTheDocument();

    const mining = screen.getByTestId("research-node-MINING");
    expect(within(mining).getByRole("button", { name: "Research Mining" })).toBeEnabled();

    const masonry = screen.getByTestId("research-node-MASONRY");
    expect(within(masonry).getByText("Missing Mining")).toBeInTheDocument();
    expect(within(masonry).getByRole("button", { name: "Locked" })).toBeDisabled();
  });

  it("dispatches a legal technology choice into active-player state", () => {
    render(<ResearchDecisionView kind="tech" />);

    fireEvent.click(screen.getByRole("button", { name: "Research Mining" }));

    expect(
      useGameStore.getState().state.players[0]?.scienceProgress?.activeResearch,
    ).toBe("MINING");
    expect(screen.getByTestId("active-research-name")).toHaveTextContent("Mining");
    expect(
      within(screen.getByTestId("research-node-MINING")).getByRole("button", {
        name: "Researching",
      }),
    ).toBeDisabled();
  });

  it("dispatches a legal civic choice into culture research", () => {
    render(<ResearchDecisionView kind="civics" />);

    expect(screen.getByText("0/3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Research Code of Laws" }));

    expect(
      useGameStore.getState().state.players[0]?.cultureProgress?.activeResearch,
    ).toBe("CODE_OF_LAWS");
    expect(screen.getByTestId("active-research-name")).toHaveTextContent("Code of Laws");
  });

  it("unlocks dependent decisions from authoritative progress", () => {
    act(() => {
      const current = useGameStore.getState().state;
      useGameStore.setState({
        state: {
          ...current,
          players: current.players.map((player, index) =>
            index === current.activePlayerIndex
              ? {
                  ...player,
                  scienceProgress: {
                    unlockedNodes: ["MINING"],
                    activeResearch: null,
                    accumulatedProgress: {},
                  },
                }
              : player,
          ),
        },
      });
    });

    render(<ResearchDecisionView kind="tech" />);

    expect(
      within(screen.getByTestId("research-node-MASONRY")).getByRole("button", {
        name: "Research Masonry",
      }),
    ).toBeEnabled();
  });
});
