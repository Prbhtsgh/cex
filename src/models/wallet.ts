import type {Pool, PoolClient} from "pg";

export const findWalletsByUserId = async (
    db: Pool | PoolClient,
    userId: number
) => {
    const result = await db.query(
        `SELECT w.asset, w.available, w.held, a.decimals
        FROM wallets w
        JOIN assets a ON a.symbol = w.asset
        WHERE w.user_id = $1
        ORDER BY w.asset`,
        [userId]
    );
    return result.rows;
};

export const addAvailable = async (
    db: Pool | PoolClient,
    userId: number,
    asset: string,
    amount: bigint
) => {
    const result = await db.query(
        `INSERT INTO wallets (user_id, asset, available)
        VALUES($1, $2, $3)
        ON CONFLICT (user_id, asset)
        DO UPDATE SET available = wallets.available + EXCLUDED.available
        RETURNING asset, available, held`,
        [userId, asset, amount]
    );
    return result.rows[0];
};

export const subtractAvailable = async (
    db: Pool | PoolClient,
    userId: number,
    asset: string,
    amount: bigint
) => {
    const result = await db.query(
        `UPDATE wallets
        SET available = available - $3
        WHERE user_id = $1 AND asset = $2 AND available >= $3
        RETURNING asset, available, held`,
        [userId, asset, amount]
    );
    return result.rows[0];
};

type TransactionType = "deposit" | "withdrawal" | "order_hold" | "order_release" | "trade";

export const createWalletTransaction = async (
    db: Pool | PoolClient,
    userId: number,
    asset: string,
    type: TransactionType,
    availableChange: bigint,
    heldChange: bigint
) => {
    await db.query(
        `INSERT INTO wallet_transactions (user_id, asset, type, available_change, held_change)
        VALUES ($1, $2, $3, $4, $5)`,
        [userId, asset, type, availableChange, heldChange]
    );
};