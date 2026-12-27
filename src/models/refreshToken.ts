import type { Pool, PoolClient } from "pg";

export const saveRefreshToken = async(db: Pool | PoolClient, userId: number, tokenHash: string, expiresAt: Date) => {
    await db.query(
        `INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
        VALUES ($1, $2, $3)`,
        [userId, tokenHash, expiresAt]
    );
};