import type { Pool, PoolClient } from "pg";
import type {Side} from "../engine/matching.ts";

type NewTrade = {
    marketId: number;
    buyOrderId: number;
    sellOrderId: number;
    takerSide: Side;
    price: bigint;
    quantity: bigint;
    quoteAmount: bigint;
    buyerFee: bigint;
    sellerFee: bigint;
};

export const createTrade = async (
    db: PoolClient,
    trade: NewTrade
) => {
    const result = await db.query(
        `INSERT INTO trades
        (market_id, buy_order_id, sell_order_id, taker_side, price, quantity, quote_amount, buyer_fee, seller_fee)
        VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
            trade.marketId,
            trade.buyOrderId,
            trade.sellOrderId,
            trade.takerSide,
            trade.price,
            trade.quantity,
            trade.quoteAmount,
            trade.buyerFee,
            trade.sellerFee,
        ]
    );
    return result.rows[0];
};

export const findTradesByUserId = async (
    db: Pool | PoolClient,
    userId: number,
    market: string | null,
    limit: number,
    cursor: number | null
) => {
    const result = await db.query(
        `SELECT t.*, o.id AS o.side, m.symbol, m.base_asset, m.quote_asset,
        b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM trades t
        JOIN orders o ON o.id IN (t.buy_order_id, t.sell_order_id)
        JOIN markets m ON m.id = t.market_id
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE o.user_id = $1
        AND ($2::text IS NULL OR m.symbol = $2)
        AND ($3::int IS NULL OR t.id < $3)
        ORDER BY t.id DESC
        LIMIT $4`,
        [userId, market, cursor, limit + 1]
    );
    return result.rows;
};

export const findTradesByMarketId = async (
    db: Pool | PoolClient, marketId: number, limit: number
) => {
    const result = await db.query(
        `SELECT id, price, quantity, taker_side, created_at
        FROM trades
        WHERE market_id = $1
        ORDER BY id DESC
        LIMIT $2`,
        [marketId, limit]
    );
    return result.rows;
};