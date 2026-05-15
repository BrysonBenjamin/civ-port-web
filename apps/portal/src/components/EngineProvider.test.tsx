import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EngineProvider, normalizeEngineUrl } from "./EngineProvider";

function getEngineIframe(): HTMLIFrameElement {
  return screen.getByTitle("Game Engine") as HTMLIFrameElement;
}

function createEngineWindow() {
  return {
    postMessage: vi.fn(),
  } as unknown as Window;
}

function attachEngineWindow(iframe: HTMLIFrameElement, engineWindow: Window) {
  Object.defineProperty(iframe, "contentWindow", {
    configurable: true,
    value: engineWindow,
  });
}

function dispatchEngineReady(engineWindow: Window) {
  const readyEvent = new MessageEvent("message", { data: { type: "ENGINE_READY" } });
  Object.defineProperty(readyEvent, "source", {
    configurable: true,
    value: engineWindow,
  });
  window.dispatchEvent(readyEvent);
}

afterEach(() => {
  vi.useRealTimers();
});

describe("EngineProvider", () => {
  it("normalizes bare production hostnames to https URLs", () => {
    expect(normalizeEngineUrl("civ-port-web.pages.dev")).toBe("https://civ-port-web.pages.dev");
  });

  it("normalizes local hostnames to http URLs", () => {
    expect(normalizeEngineUrl("localhost:5173")).toBe("http://localhost:5173");
  });

  it("shows the engine unavailable overlay when the iframe never signals ready", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    act(() => {
      vi.advanceTimersByTime(1601);
    });

    expect(screen.getByTestId("engine-unavailable-overlay")).toBeInTheDocument();
    expect(screen.getByText("pnpm dev:play")).toBeInTheDocument();
    expect(screen.getByText("apps/engine")).toBeInTheDocument();
    expect(getEngineIframe()).toHaveClass("opacity-0");
  });

  it("increments the iframe attempt when Retry now is clicked", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    act(() => {
      vi.advanceTimersByTime(1601);
    });

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("attempt=1"));

    fireEvent.click(screen.getByRole("button", { name: "Retry now" }));

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("attempt=2"));
  });

  it("recovers from unreachable when ENGINE_READY arrives later", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    act(() => {
      vi.advanceTimersByTime(1601);
    });

    const engineWindow = createEngineWindow();
    attachEngineWindow(getEngineIframe(), engineWindow);
    act(() => {
      dispatchEngineReady(engineWindow);
    });

    expect(screen.queryByTestId("engine-unavailable-overlay")).not.toBeInTheDocument();
    expect(getEngineIframe()).toHaveClass("opacity-100");
  });

  it("stays out of the unreachable state when the engine connects normally", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    const engineWindow = createEngineWindow();
    const iframe = getEngineIframe();
    attachEngineWindow(iframe, engineWindow);

    act(() => {
      dispatchEngineReady(engineWindow);
    });

    act(() => {
      vi.advanceTimersByTime(1601);
    });

    expect(screen.queryByTestId("engine-unavailable-overlay")).not.toBeInTheDocument();
    expect(getEngineIframe()).toHaveClass("opacity-100");
  });
});
