import type {Pool, PoolClient} from "pg";

type MarketStatus = "active" | "halted";

export const createMarket = async (
    db: Pool | PoolClient,
    symbol: string,
    baseAsset: string,
    quoteAsset: string,
    tickSize: bigint,
    lotSize: bigint
) => {
    const result = await db.query(
        `INSERT INTO markets(symbol, base_asset, quote_asset, tick_size, lot_size)
        VALUES($1, $2, $3, $4, $5)
        RETURNING *`,
        [symbol, baseAsset, quoteAsset, tickSize, lotSize]
    );
    return result.rows[0];
};

export const findMarkets = async (
    db: Pool | PoolClient,
    status: MarketStatus | null
) => {
    const result = await db.query(
        `SELECT m.*, b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM markets m
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE ($1::market_status IS NULL OR m.status = $1)
        ORDER BY m.symbol`,
        [status]
    );
    return result.rows;
};

export const findMarketBySymbol = async (
    db: Pool | PoolClient,
    symbol: string
) => {
    const result = await db.query(
        `SELECT m.*, b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM markets m
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE m.symbol = $1`,
        [symbol]
    );
    return result.rows[0];
};

export const updateMarketStatus = async (
    db: Pool | PoolClient,
    symbol: string,
    status: MarketStatus
) => {
    const result = await db.query(
        `UPDATE markets
        SET status = $2
        WHERE symbol = $1 AND status <> $2
        RETURNING *`,
        [symbol, status]
    );
    return result.rows[0];
};

export const lockMarketBySymbol = async (db: PoolClient, symbol: string) => {
    const result = await db.query(
        `SELECT m.*, b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM markets m
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE m.symbol = $1
        FOR UPDATE OF m`,
        [symbol]
    );
    return result.rows[0];
};

export const lockMarketById = async (
    db: PoolClient, id: number
) => {
    const result = await db.query(
        `SELECT m.*, b.decimals AS base_decimals, q.decimals AS quote_decimals
        FROM markets m
        JOIN assets b ON b.symbol = m.base_asset
        JOIN assets q ON q.symbol = m.quote_asset
        WHERE m.id = $1
        FOR UPDATE OF m`,
        [id]
    );
    return result.rows[0];
}