import { expect, test, type ConsoleMessage, type Page } from "@playwright/test";

const RELIEF_RENDER_PROFILES = [
  "default",
  "production",
  "gameDemo",
  "lowPolyFacets",
] as const;

interface SteadyMetricRow {
  readonly scenario: string;
  readonly profile: string;
  readonly tiles: number;
  readonly meanFrameMs: number;
  readonly p95FrameMs: number;
  readonly maxFrameMs: number;
  readonly meanFps: number;
  readonly longFramePct: number;
}

function parseSteadyMetric(text: string): SteadyMetricRow | null {
  const prefix = "[Perf][engine][steady] ";
  if (!text.startsWith(prefix)) return null;

  const payload = JSON.parse(text.slice(prefix.length)) as Partial<SteadyMetricRow> & {
    sceneId?: string;
    renderProfile?: string;
  };

  if (
    typeof payload.sceneId !== "string" ||
    typeof payload.renderProfile !== "string" ||
    typeof payload.tiles !== "number" ||
    typeof payload.meanFrameMs !== "number" ||
    typeof payload.p95FrameMs !== "number" ||
    typeof payload.maxFrameMs !== "number" ||
    typeof payload.meanFps !== "number" ||
    typeof payload.longFramePct !== "number"
  ) {
    return null;
  }

  return {
    scenario: payload.sceneId,
    profile: payload.renderProfile,
    tiles: payload.tiles,
    meanFrameMs: payload.meanFrameMs,
    p95FrameMs: payload.p95FrameMs,
    maxFrameMs: payload.maxFrameMs,
    meanFps: payload.meanFps,
    longFramePct: payload.longFramePct,
  };
}

function waitForSteadyMetric(
  page: Page,
  scenario: string,
  profile: string,
  messages: readonly ConsoleMessage[],
): Promise<SteadyMetricRow> {
  const existing = messages
    .map((message) => parseSteadyMetric(message.text()))
    .find((row) => row?.profile === profile && row.scenario === scenario);
  if (existing) {
    return Promise.resolve(existing);
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      page.off("console", onConsole);
      reject(new Error(`Timed out waiting for relief steady metric for ${scenario}:${profile}`));
    }, 45_000);

    const onConsole = (message: ConsoleMessage) => {
      const row = parseSteadyMetric(message.text());
      if (row?.profile !== profile || row.scenario !== scenario) return;
      clearTimeout(timeout);
      page.off("console", onConsole);
      resolve(row);
    };

    page.on("console", onConsole);
  });
}

const RELIEF_SCENARIOS = [
  { id: "relief-stress-test", expectedTiles: 77 * 48 },
  { id: "low-poly-gameplay-fixture", expectedTiles: 24 * 18 },
] as const;

test("captures steady-frame low-poly comparison metrics across sandbox fixtures", async ({ page }) => {
  const consoleMessages: ConsoleMessage[] = [];
  const consoleErrors: string[] = [];
  const rows: SteadyMetricRow[] = [];

  page.on("console", (message) => {
    consoleMessages.push(message);
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });
  page.on("pageerror", (error) => {
    consoleErrors.push(error.message);
  });

  for (const scenario of RELIEF_SCENARIOS) {
    for (const profile of RELIEF_RENDER_PROFILES) {
      const metricPromise = waitForSteadyMetric(page, scenario.id, profile, consoleMessages);
      await page.goto(`/?env=sandbox&scenario=${scenario.id}&renderProfile=${profile}&perfframes=90`);
      await expect(page.locator("#root canvas").first()).toBeVisible({ timeout: 20_000 });
      rows.push(await metricPromise);
    }
  }

  console.table(rows);

  expect(rows).toHaveLength(RELIEF_RENDER_PROFILES.length * RELIEF_SCENARIOS.length);
  for (const scenario of RELIEF_SCENARIOS) {
    expect(rows.filter((row) => row.scenario === scenario.id).every((row) => row.tiles === scenario.expectedTiles)).toBe(true);
  }
  expect(consoleErrors).toEqual([]);
});
