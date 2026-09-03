import { describe, expect, it } from "vitest";

import { evaluateExpression, stabilizeCalculatorNumber } from "./math";

describe("calculator precision", () => {
  it.each([
    ["0.1 + 0.2", 0.3],
    ["1.005 + 0.005", 1.01],
    ["2.51 × 100", 251],
    ["(0.7 + 0.1) × 10", 8],
    ["10 ÷ 4", 2.5],
  ])("evaluates %s without visible floating-point noise", (expression, expected) => {
    expect(evaluateExpression(expression)).toBe(expected);
  });

  it("keeps useful precision for non-terminating results", () => {
    expect(evaluateExpression("1 / 3")).toBe(0.333333333333333);
  });

  it("stabilizes immediate-operation results", () => {
    expect(stabilizeCalculatorNumber(0.1 + 0.2)).toBe(0.3);
  });
});
