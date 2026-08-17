import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LiveGameHud } from "./LiveGameHud";
import { useGameStore } from "@/store/useGameStore";

const engineMocks = vi.hoisted(() => ({
  sendToEngine: vi.fn(),
}));

vi.mock("@/components/EngineProvider", () => ({
  useEngine: () => ({ sendToEngine: engineMocks.sendToEngine }),
}));

const canvasContext = {
  clearRect: vi.fn(),
  fillRect: vi.fn(),
  fillStyle: "",
};

describe("LiveGameHud", () => {
  beforeEach(() => {
    engineMocks.sendToEngine.mockReset();
    window.localStorage.clear();
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      configurable: true,
      value: vi.fn(() => canvasContext),
    });
    act(() => {
      useGameStore.getState().resetGame({ mapSize: 16, seed: 8_080 });
    });
  });

  it("renders live turn, player, connection, navigation, and minimap state", () => {
    render(<LiveGameHud engineConnected />);

    expect(screen.getByTestId("active-player-name")).toHaveTextContent("Player 1");
    expect(screen.getByTestId("current-turn")).toHaveTextContent("1");
    expect(screen.getByText("Renderer Ready")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Technology" })).toHaveAttribute("href", "/play/tech");
    expect(screen.getByRole("link", { name: "Civics" })).toHaveAttribute("href", "/play/civics");
    expect(screen.getByTitle("Click to pan camera")).toBeInTheDocument();
    expect(screen.queryByText("MYCENAE")).not.toBeInTheDocument();
  });

  it("renders live Gold and Faith treasury values", () => {
    act(() => {
      const current = useGameStore.getState().state;
      useGameStore.setState({
        state: {
          ...current,
          players: current.players.map((player, index) =>
            index === current.activePlayerIndex
              ? { ...player, treasury: { gold: 137, faith: 19 } }
              : player,
          ),
        },
      });
    });

    render(<LiveGameHud engineConnected />);

    const hud = within(screen.getByTestId("live-game-hud"));
    expect(hud.getByText("Gold").parentElement).toHaveTextContent("137");
    expect(hud.getByText("Faith").parentElement).toHaveTextContent("19");
  });

  it("dispatches End Turn through the live store", () => {
    render(<LiveGameHud engineConnected={false} />);

    fireEvent.click(screen.getByRole("button", { name: "End Turn" }));

    expect(screen.getByTestId("active-player-name")).toHaveTextContent("AI Opponent");
    expect(screen.getByText("Connecting")).toBeInTheDocument();
  });

  it("shows canvas-selected units and their legal command surface", () => {
    const settler = useGameStore.getState().state.units.find(
      (unit) => unit.owner_id === "p1" && unit.type_id === "SETTLER",
    );
    expect(settler).toBeDefined();
    if (!settler) return;

    act(() => useGameStore.getState().pickHex(settler.position));
    render(<LiveGameHud engineConnected />);

    expect(screen.getByTestId("selection-title")).toHaveTextContent("Settler");
    expect(screen.getByRole("button", { name: /^Found City/ })).toBeInTheDocument();
  });

  it("opens live city details after a settler founds a city", () => {
    const settler = useGameStore.getState().state.units.find(
      (unit) => unit.owner_id === "p1" && unit.type_id === "SETTLER",
    );
    expect(settler).toBeDefined();
    if (!settler) return;

    act(() => {
      useGameStore.getState().selectUnit(settler.unit_id);
      useGameStore.getState().dispatch({
        type: "FOUND_CITY",
        unit_id: settler.unit_id,
        city_name: "Test Capital",
      });
    });
    render(<LiveGameHud engineConnected />);

    expect(screen.getByText("Test Capital")).toBeInTheDocument();
    expect(screen.getByText("City Overview")).toBeInTheDocument();
  });

  it("saves and restores the authoritative game through the browser slot", () => {
    render(<LiveGameHud engineConnected />);

    fireEvent.click(screen.getByRole("button", { name: "Session" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Game" }));
    expect(screen.getByText("Saved turn 1.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "End Turn" }));
    expect(screen.getByTestId("active-player-name")).toHaveTextContent("AI Opponent");

    fireEvent.click(screen.getByRole("button", { name: "Load Game" }));
    expect(screen.getByTestId("active-player-name")).toHaveTextContent("Player 1");
    expect(
      screen.getByText("Game loaded and verified."),
    ).toBeInTheDocument();
  });

  it("reports a corrupt browser save without replacing the live game", () => {
    window.localStorage.setItem(
      "civ.play.save-slot.v1",
      JSON.stringify({
        version: 1,
        savedAt: new Date(0).toISOString(),
        serialized: "not-json",
      }),
    );
    render(<LiveGameHud engineConnected />);

    fireEvent.click(screen.getByRole("button", { name: "Session" }));
    fireEvent.click(screen.getByRole("button", { name: "Load Game" }));

    expect(screen.getByText(/This save could not be loaded/)).toBeInTheDocument();
    expect(screen.getByTestId("active-player-name")).toHaveTextContent("Player 1");
    expect(screen.getByTestId("current-turn")).toHaveTextContent("1");
  });
});
