# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: engine-relief-render-profiles.spec.ts >> captures steady-frame low-poly comparison metrics across sandbox fixtures
- Location: e2e/engine-relief-render-profiles.spec.ts:91:5

# Error details

```
Error: Timed out waiting for relief steady metric for relief-stress-test:production
```

```
Error: page.goto: net::ERR_ABORTED; maybe frame was detached?
Call log:
  - navigating to "http://127.0.0.1:5173/?env=sandbox&scenario=relief-stress-test&renderProfile=production&perfframes=90", waiting until "load"

```

# Test source

```ts
  9   | 
  10  | interface SteadyMetricRow {
  11  |   readonly scenario: string;
  12  |   readonly profile: string;
  13  |   readonly tiles: number;
  14  |   readonly meanFrameMs: number;
  15  |   readonly p95FrameMs: number;
  16  |   readonly maxFrameMs: number;
  17  |   readonly meanFps: number;
  18  |   readonly longFramePct: number;
  19  | }
  20  | 
  21  | function parseSteadyMetric(text: string): SteadyMetricRow | null {
  22  |   const prefix = "[Perf][engine][steady] ";
  23  |   if (!text.startsWith(prefix)) return null;
  24  | 
  25  |   const payload = JSON.parse(text.slice(prefix.length)) as Partial<SteadyMetricRow> & {
  26  |     sceneId?: string;
  27  |     renderProfile?: string;
  28  |   };
  29  | 
  30  |   if (
  31  |     typeof payload.sceneId !== "string" ||
  32  |     typeof payload.renderProfile !== "string" ||
  33  |     typeof payload.tiles !== "number" ||
  34  |     typeof payload.meanFrameMs !== "number" ||
  35  |     typeof payload.p95FrameMs !== "number" ||
  36  |     typeof payload.maxFrameMs !== "number" ||
  37  |     typeof payload.meanFps !== "number" ||
  38  |     typeof payload.longFramePct !== "number"
  39  |   ) {
  40  |     return null;
  41  |   }
  42  | 
  43  |   return {
  44  |     scenario: payload.sceneId,
  45  |     profile: payload.renderProfile,
  46  |     tiles: payload.tiles,
  47  |     meanFrameMs: payload.meanFrameMs,
  48  |     p95FrameMs: payload.p95FrameMs,
  49  |     maxFrameMs: payload.maxFrameMs,
  50  |     meanFps: payload.meanFps,
  51  |     longFramePct: payload.longFramePct,
  52  |   };
  53  | }
  54  | 
  55  | function waitForSteadyMetric(
  56  |   page: Page,
  57  |   scenario: string,
  58  |   profile: string,
  59  |   messages: readonly ConsoleMessage[],
  60  | ): Promise<SteadyMetricRow> {
  61  |   const existing = messages
  62  |     .map((message) => parseSteadyMetric(message.text()))
  63  |     .find((row) => row?.profile === profile && row.scenario === scenario);
  64  |   if (existing) {
  65  |     return Promise.resolve(existing);
  66  |   }
  67  | 
  68  |   return new Promise((resolve, reject) => {
  69  |     const timeout = setTimeout(() => {
  70  |       page.off("console", onConsole);
  71  |       reject(new Error(`Timed out waiting for relief steady metric for ${scenario}:${profile}`));
  72  |     }, 45_000);
  73  | 
  74  |     const onConsole = (message: ConsoleMessage) => {
  75  |       const row = parseSteadyMetric(message.text());
  76  |       if (row?.profile !== profile || row.scenario !== scenario) return;
  77  |       clearTimeout(timeout);
  78  |       page.off("console", onConsole);
  79  |       resolve(row);
  80  |     };
  81  | 
  82  |     page.on("console", onConsole);
  83  |   });
  84  | }
  85  | 
  86  | const RELIEF_SCENARIOS = [
  87  |   { id: "relief-stress-test", expectedTiles: 77 * 48 },
  88  |   { id: "low-poly-gameplay-fixture", expectedTiles: 24 * 18 },
  89  | ] as const;
  90  | 
  91  | test("captures steady-frame low-poly comparison metrics across sandbox fixtures", async ({ page }) => {
  92  |   const consoleMessages: ConsoleMessage[] = [];
  93  |   const consoleErrors: string[] = [];
  94  |   const rows: SteadyMetricRow[] = [];
  95  | 
  96  |   page.on("console", (message) => {
  97  |     consoleMessages.push(message);
  98  |     if (message.type() === "error") {
  99  |       consoleErrors.push(message.text());
  100 |     }
  101 |   });
  102 |   page.on("pageerror", (error) => {
  103 |     consoleErrors.push(error.message);
  104 |   });
  105 | 
  106 |   for (const scenario of RELIEF_SCENARIOS) {
  107 |     for (const profile of RELIEF_RENDER_PROFILES) {
  108 |       const metricPromise = waitForSteadyMetric(page, scenario.id, profile, consoleMessages);
> 109 |       await page.goto(`/?env=sandbox&scenario=${scenario.id}&renderProfile=${profile}&perfframes=90`);
      |                  ^ Error: page.goto: net::ERR_ABORTED; maybe frame was detached?
  110 |       await expect(page.locator("#root canvas").first()).toBeVisible({ timeout: 20_000 });
  111 |       rows.push(await metricPromise);
  112 |     }
  113 |   }
  114 | 
  115 |   console.table(rows);
  116 | 
  117 |   expect(rows).toHaveLength(RELIEF_RENDER_PROFILES.length * RELIEF_SCENARIOS.length);
  118 |   for (const scenario of RELIEF_SCENARIOS) {
  119 |     expect(rows.filter((row) => row.scenario === scenario.id).every((row) => row.tiles === scenario.expectedTiles)).toBe(true);
  120 |   }
  121 |   expect(consoleErrors).toEqual([]);
  122 | });
  123 | 
```