import {test, expect} from  "bun:test";
import { parseAmount, formatAmount } from "../src/utils/amount";

test("parseAmount accepts valid amounts", () => {
    expect(parseAmount("1.5", 8)).toBe(150000000n);
    expect(parseAmount("0.01", 8)).toBe(1000000n);
    expect(parseAmount("2.5", 6)).toBe(2500000n);
    expect(parseAmount("5000", 6)).toBe(5000000000n);
});

test("parseAmount rejects invalid amounts", () => {
    expect(parseAmount("0.123456789", 8)).toBeNull();
    expect(parseAmount("1e5", 8)).toBeNull();
    expect(parseAmount("-1", 8)).toBeNull();
    expect(parseAmount(".5", 8)).toBeNull();
    expect(parseAmount("", 8)).toBeNull();
    expect(parseAmount(1.5, 8)).toBeNull();
});

test("formatAmount shows all decimals", () => {
    expect(formatAmount(1000000n, 8)).toBe("0.01000000");
    expect(formatAmount(0n, 6)).toBe("0.000000");
    expect(formatAmount(-5n, 6)).toBe("-0.000005");
});