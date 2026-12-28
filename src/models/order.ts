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
        (user_id, market_id, client_order_id, side, type, price, quantity, remaining_quantiy)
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

export const fillOrder = async (db: PoolClient, id: number, quantiy: bigint) => {
    const result = await db.query(
        `UPDATE orders
        SET remaining_quantity = remaining_quantiy - $2,
        status = CASE WHEN remaining_quantiy = $2
        THEN 'filled'::order_status ELSE status END
        WHERE id = $1 AND status = 'open'
        RETURNING *`,
        [id, quantiy]
    );
    return result.rows[0];
};