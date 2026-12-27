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