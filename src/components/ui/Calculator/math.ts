/** Normalize the display expression to plain arithmetic for the parser. */
function normalize(expr: string): string {
  return expr
    .replace(/(\d|\))\s*(?=\()/g, "$1*")
    .replace(/÷/g, "/")
    .replace(/×/g, "*")
    .replace(/x/g, "*");
}

/**
 * Remove binary floating-point noise while retaining useful calculator
 * precision. Fifteen significant digits stays within Number's reliable range
 * and turns values such as 0.30000000000000004 back into 0.3.
 */
export function stabilizeCalculatorNumber(value: number): number {
  if (!Number.isFinite(value)) throw new Error("Not finite");
  if (Object.is(value, -0)) return -0;
  return Number(value.toPrecision(15));
}

/** Safe recursive-descent evaluator. Throws on malformed input. */
export function evaluateExpression(raw: string): number {
  const s = normalize(raw);
  let i = 0;
  const skip = () => {
    while (s[i] === " ") i++;
  };

  const parseExpr = (): number => {
    let left = parseTerm();
    skip();
    while (s[i] === "+" || s[i] === "-") {
      const op = s[i++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
      skip();
    }
    return left;
  };
  const parseTerm = (): number => {
    let left = parseFactor();
    skip();
    while (s[i] === "*" || s[i] === "/") {
      const op = s[i++];
      const right = parseFactor();
      left = op === "*" ? left * right : left / right;
      skip();
    }
    return left;
  };
  const parseFactor = (): number => {
    skip();
    if (s[i] === "+") {
      i++;
      return parseFactor();
    }
    if (s[i] === "-") {
      i++;
      return -parseFactor();
    }
    if (s[i] === "(") {
      i++;
      const value = parseExpr();
      skip();
      if (s[i] !== ")") throw new Error("Unbalanced parentheses");
      i++;
      return value;
    }
    const start = i;
    while (i < s.length && /[0-9.]/.test(s[i])) i++;
    if (i === start) throw new Error("Expected number");
    const value = Number(s.slice(start, i));
    if (Number.isNaN(value)) throw new Error("Invalid number");
    return value;
  };

  const result = parseExpr();
  skip();
  if (i !== s.length) throw new Error("Unexpected token");
  return stabilizeCalculatorNumber(result);
}
