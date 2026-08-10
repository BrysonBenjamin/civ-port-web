import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildEngineReadyEvent, type EngineRuntimeEnvironment } from "@civ/protocol";
import { WORLDGEN_SEARCH_UPDATED_EVENT } from "@/lib/worldgenShare";
import { EngineProvider, getEngineOrigin, normalizeEngineUrl } from "./EngineProvider";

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

function dispatchEngineReady(
  engineWindow: Window,
  origin = "http://localhost:5173",
  environment: EngineRuntimeEnvironment = "production",
) {
  const readyEvent = new MessageEvent("message", {
    data: buildEngineReadyEvent({
      environment,
      renderProfile: "lowPolyFacets",
    }, 1_000),
    origin,
  });
  Object.defineProperty(readyEvent, "source", {
    configurable: true,
    value: engineWindow,
  });
  window.dispatchEvent(readyEvent);
}

afterEach(() => {
  vi.useRealTimers();
  window.history.replaceState({}, "", "/");
  delete window.__CIV_ENGINE_TELEMETRY;
  delete window.__CIV_PLAY_PERF;
});

describe("EngineProvider", () => {
  it("normalizes bare production hostnames to https URLs", () => {
    expect(normalizeEngineUrl("civ-port-web.pages.dev")).toBe("https://civ-port-web.pages.dev");
  });

  it("normalizes local hostnames to http URLs", () => {
    expect(normalizeEngineUrl("localhost:5173")).toBe("http://localhost:5173");
  });

  it("fails closed instead of using a wildcard for an invalid engine URL", () => {
    expect(getEngineOrigin("https://%")).toBeNull();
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

  it("defaults the iframe renderProfile to lowPolyFacets when the URL omits it", () => {
    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("renderProfile=lowPolyFacets"));
    expect(getEngineIframe()).toHaveAttribute("referrerpolicy", "origin");
    const frameUrl = new URL(getEngineIframe().src);
    expect(frameUrl.searchParams.get("portalOrigin")).toBe(window.location.origin);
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

  it("preserves the selected renderProfile across automatic and manual retries", () => {
    vi.useFakeTimers();
    window.history.replaceState({}, "", "/play?renderProfile=lowPolyTokens");

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("renderProfile=lowPolyTokens"));

    act(() => {
      vi.advanceTimersByTime(1601);
    });

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("renderProfile=lowPolyTokens"));
    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("attempt=1"));

    fireEvent.click(screen.getByRole("button", { name: "Retry now" }));

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("renderProfile=lowPolyTokens"));
    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("attempt=2"));
  });

  it("updates the iframe src when the play renderProfile changes", () => {
    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("renderProfile=lowPolyFacets"));

    act(() => {
      window.history.replaceState({}, "", "/play?renderProfile=default");
      window.dispatchEvent(new Event(WORLDGEN_SEARCH_UPDATED_EVENT));
    });

    expect(getEngineIframe()).toHaveAttribute("src", expect.stringContaining("renderProfile=default"));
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
    expect(window.__CIV_ENGINE_TELEMETRY?.readiness?.context).toEqual({
      environment: "production",
      renderProfile: "lowPolyFacets",
    });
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

  it("rejects readiness from the wrong engine origin", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    const engineWindow = createEngineWindow();
    attachEngineWindow(getEngineIframe(), engineWindow);

    act(() => {
      dispatchEngineReady(engineWindow, "https://attacker.example");
      vi.advanceTimersByTime(1601);
    });

    expect(screen.getByTestId("engine-unavailable-overlay")).toBeInTheDocument();
    expect(getEngineIframe()).toHaveClass("opacity-0");
  });

  it("rejects readiness from a different window even at the engine origin", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    attachEngineWindow(getEngineIframe(), createEngineWindow());

    act(() => {
      dispatchEngineReady(createEngineWindow());
      vi.advanceTimersByTime(1601);
    });

    expect(screen.getByTestId("engine-unavailable-overlay")).toBeInTheDocument();
    expect(getEngineIframe()).toHaveClass("opacity-0");
  });

  it("does not connect to a trusted iframe that reports non-production telemetry", () => {
    vi.useFakeTimers();

    render(
      <EngineProvider>
        <div>portal shell</div>
      </EngineProvider>,
    );

    const engineWindow = createEngineWindow();
    attachEngineWindow(getEngineIframe(), engineWindow);

    act(() => {
      dispatchEngineReady(engineWindow, "http://localhost:5173", "sandbox");
      vi.advanceTimersByTime(1601);
    });

    expect(screen.getByTestId("engine-unavailable-overlay")).toBeInTheDocument();
    expect(getEngineIframe()).toHaveClass("opacity-0");
    expect(window.__CIV_ENGINE_TELEMETRY).toBeUndefined();
  });
});
