import type {Pool, PoolClient} from "pg";
import type {Side} from "../engine/matching.ts";

type NewOrder = {
    userId: number;
    marketId: number;
    clientOrderId: string;
    side: Side;
    type: "limit" | "market";
    price: bigint | null;
    quantity: bigint;
};

export const createOrder = async(db: Pool | PoolClient, order: NewOrder) => {
    const result = await db.query(
        `INSERT INTO orders
        (user_id, market_id, client_order_id, side, type, price, quantity, remaining_quantity)
        VALUES($1, $2, $3, $4, $5, $6, $7, $7)
        RETURNING *`,
        [
            order.userId,
            order.marketId,
            order.clientOrderId,
            order.side,
            order.type,
            order.price,
            order.quantity
        ]
    );
    return result.rows[0];
};

export const fillOrder = async (db: PoolClient, id: number, quantity: bigint) => {
    const result = await db.query(
        `UPDATE orders
        SET remaining_quantity = remaining_quantity - $2,
        status = CASE WHEN remaining_quantity = $2
        THEN 'filled'::order_status ELSE status END
        WHERE id = $1 AND status = 'open'
        RETURNING *`,
        [id, quantity]
    );
    return result.rows[0];
};

export const cancelOrder = async (db: PoolClient, id: number) => {
    const result = await db.query(
        `UPDATE orders
        SET status = 'cancelled'
        WHERE id = $1 AND status = 'open'
        RETURNING *`,
        [id]
    );
    return result.rows[0];
};

export const findRestingOrders = async(
    db: PoolClient,
    marketId: number,
    side: Side,
    priceLimit: bigint | null
) => {
    const comparison = side === "sell" ? "<=" : ">=";
    const direction = side === "sell" ? "ASC" : "DESC";
    const result = await db.query(
        `SELECT id, user_id, price, remaining_quantity
        FROM orders
        WHERE market_id = $1 AND side = $2 AND status = 'open'
        AND ($3::bigint IS NULL OR price ${comparison} $3)
        ORDER BY price ${direction}, id ASC
        FOR UPDATE`,
        [marketId, side, priceLimit]
    );
    return result.rows;
};

export const findOrderById = async(
    db: Pool | PoolClient,
    id: number
) => {
    const result = await db.query(`SELECT * FROM orders WHERE id = $1`, [id]);
    return result.rows[0];
};

export const findOrderDetails = async (db: Pool | PoolClient, id: number) => {
    const result = await db.query(
        `SELECT o.*, m.symbol, b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM orders o
        JOIN markets m ON m.id = o.market_id
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE o.id = $1`,
        [id]
    );
    return result.rows[0];
};

export type OrderFilters = {
    market: string | null;
    status: string | null;
    clientOrderId: string | null;
};

export const findOrdersByUserId = async (
    db: Pool | PoolClient,
    userId: number,
    filters: OrderFilters,
    limit: number,
    cursor: number | null
) => {
    const result = await db.query(
        `SELECT o.*, m.symbol, b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM orders o
        JOIN markets m ON m.id = o.market_id
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE o.user_id = $1
        AND ($2::text IS NULL OR m.symbol = $2)
        AND ($3::order_status IS NULL OR o.status = $3)
        AND ($4::text IS NULL OR o.client_order_id = $4)
        AND ($5::int IS NULL OR o.id < $5)
        ORDER BY o.id DESC
        LIMIT $6`,
        [userId, filters.market, filters.status, filters.clientOrderId, cursor, limit + 1]
    );
    return result.rows;
};

export const findBookLevels = async (db: Pool | PoolClient, marketId: number, side: Side, depth: number) => {
    const direction = side === "sell" ? "ASC" : "DESC";
    const result = await db.query(
        `SELECT price, SUM(remaining_quantity) AS quantity
        FROM orders
        WHERE market_id = $1 AND side = $2 AND status = 'open'
        GROUP BY price
        ORDER BY price ${direction}
        LIMIT $3`,
        [marketId, side, depth]
    );
    return result.rows;
};