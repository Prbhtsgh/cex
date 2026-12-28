import {test, expect} from "bun:test";
import {computeFills} from "../src/engine/matching.ts";

const asks = [
    {id: 1, userId: 2, price: 60000n, remaining: 1n},
    {id: 2, userId: 2, price: 60500n, remaining: 2n},
];

const bids = [
    {id: 3, userId: 2, price: 59900n, remaining: 5n},
    {id: 4, userId: 3, price: 59900n, remaining: 1n},
];

test("a buy stops at the first price that is too high", () => {
    const {fills, remaining} = computeFills(1, "buy", 60200n, 3n, asks);
    expect(fills.length).toBe(1);
    expect(fills[0]?.resting.id).toBe(1);
    expect(fills[0]?.quantity).toBe(1n);
    expect(remaining).toBe(2n);
});

test("a sell fills the oldest older first at the same price", () => {
    const {fills, remaining} = computeFills(1, "sell", 59900n, 6n, bids);
    expect (fills.map((fill) => fill.resting.id)).toEqual([3, 4]);
    expect (fills.map((fill) => fill.quantity)).toEqual([5n, 1n]);
    expect (remaining).toBe(0n);
});

test("an order that crosses nothing has no fills", () => {
    const {fills, remaining} = computeFills(1, "buy", 59950n, 1n, asks);
    expect(fills).toEqual([]);
    expect(remaining).toBe(1n);
});

test("a market order accepts any price", () => {
    const {fills, remaining} = computeFills(1, "buy", null, 5n, asks);
    expect(fills.length).toBe(2);
    expect(remaining).toBe(2n);
});

test("my own order is skipped and matching continues", () => {
    const book = [
        {id: 1, userId: 1, price: 60000n, remaining: 1n },
        {id: 2, userId:2, price: 60500n, remaining: 2n},
    ];
    const {fills, selfCrossed, remaining} = computeFills(1, "buy", 61000n, 2n, book);
    expect(selfCrossed.map((order) => order.id)).toEqual([1]);
    expect(fills.map((fill) => fill.resting.id)).toEqual([2]);
    expect(remaining).toBe(0n);
});