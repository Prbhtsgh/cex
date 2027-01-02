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
    heldChange: bigint,
    refs: {orderId?: number; tradeId?: number} = {}
) => {
    await db.query(
        `INSERT INTO wallet_transactions (user_id, asset, type, available_change, held_change, order_id, trade_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [userId, asset, type, availableChange, heldChange, refs.orderId ?? null, refs.tradeId ?? null]
    );
};

export const findTransactionsByUserId = async (
    db: Pool | PoolClient,
    userId: number,
    asset: string | null,
    limit: number,
    cursor: number | null
) => {
    const result = await db.query(
        `SELECT t.id, t.asset, t.type, t.available_change, t.held_change, t.order_id, t.trade_id, t.created_at, a.decimals
        FROM wallet_transactions t
        JOIN assets a ON a.symbol = t.asset
        WHERE t.user_id = $1
        AND ($2::text IS NULL OR T.asset = $2)
        AND ($3::int IS NULL OR t.id < $3)
        ORDER BY t.id DESC
        LIMIT $4`,
        [userId, asset, cursor, limit + 1]
    );
    return result.rows;
};

export const holdFunds = async(
    db: Pool | PoolClient,
    userId: number,
    asset: string,
    amount: bigint
) => {
    const result = await db.query(
        `UPDATE wallets
        SET available = available - $3,
        held = held + $3
        WHERE user_id = $1 AND asset = $2 AND available>= $3
        RETURNING asset, available, held`,
        [userId, asset, amount]
    );
    return result.rows[0];
};

export const releaseFunds = async (
    db: Pool | PoolClient,
    userId: number,
    asset: string,
    amount: bigint
) => {
    const result = await db.query(
        `UPDATE wallets 
        SET available = available + $3,
        held = held - $3
        WHERE user_id = $1 AND asset = $2 AND held >= $3
        RETURNING asset, available, held`,
        [userId, asset, amount]
    );
    return  result.rows[0];
};

export const spendHeld = async (
    db: Pool | PoolClient,
    userId: number,
    asset: string,
    amount: bigint
) => {
    const result = await db.query(
        `UPDATE wallets
        SET held = held - $3
        WHERE user_id = $1 AND asset = $2 AND held >= $3
        RETURNING asset, available, held`,
        [userId, asset, amount]
    );
    return result.rows[0];
};