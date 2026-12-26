import type {Pool, PoolClient} from "pg";

export const createUser = async(
    db: Pool | PoolClient,
    username: string,
    email: string,
    passwordHash: string
) => {
    const result = await db.query(
        `INSERT into users (username, email, password_hash)
        VALUES ($1, $2, $3)
        RETURNING id, username, email, is_admin, created_at`,
        [username, email, passwordHash]
    );
    return result.rows[0];
}