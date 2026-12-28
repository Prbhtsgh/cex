import {test, expect} from "bun:test";
import {MAKER_BPS, TAKER_BPS, feeFor, quoteAmount} from "../src/engine/fees.ts";

test("quoteAmount multiplies price by quantity", () => {
    expect(quoteAmount(60000000000n, 1000000n, 8)).toBe(600000000n);
    expect(quoteAmount(60200000000n, 3000000n, 8)).toBe(1806000000n);
});

test("feeFor charges the maker and taker rates", () => {
    expect(feeFor(1000000n, TAKER_BPS)).toBe(2000n);
    expect(feeFor(600000000n, MAKER_BPS)).toBe(600000n);
});

test("feeFor rounds up", () => {
    expect(feeFor(1n, MAKER_BPS)).toBe(1n);
    expect(feeFor(10001n, MAKER_BPS)).toBe(11n);
});