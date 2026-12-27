import type { Pool, PoolClient } from "pg";

export const saveRefreshToken = async(db: Pool | PoolClient, userId: number, tokenHash: string, expiresAt: Date) => {
    await db.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)`,
        [userId, tokenHash, expiresAt]
    );
};

export const consumeRefreshToken = async(
    db: Pool | PoolClient,
    tokenHash: string
) => {
    const result = await db.query(
        `DELETE FROM refresh_tokens
        WHERE token_hash = $1
        RETURNING user_id, expires_at`,
        [tokenHash]
    );
    return result.rows[0];
};

export const deleteRefreshToken = async (db: Pool | PoolClient, tokenHash: string) => {
    await db.query(
        `DELETE FROM refresh_tokens WHERE token_hash = $1`,
        [tokenHash]
    );
};