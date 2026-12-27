import type {Pool, PoolClient} from "pg";

export const findAssetBySymbol = async(
    db: Pool | PoolClient,
    symbol: string
) => {
    const result = await db.query(
        `SELECT symbol, name, decimals
        FROM assets
        WHERE symbols = $1`,
        [symbol]
    );
    return result.rows[0];
};