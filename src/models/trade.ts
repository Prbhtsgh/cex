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