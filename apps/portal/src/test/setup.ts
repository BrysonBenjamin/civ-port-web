import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll } from "vitest";

beforeAll(() => {
  if (!("gpu" in navigator)) {
    Object.defineProperty(navigator, "gpu", {
      configurable: true,
      value: {},
    });
  }
});

afterEach(() => {
  cleanup();
});
