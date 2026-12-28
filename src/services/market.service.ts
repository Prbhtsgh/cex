import {pool} from "../db/index.ts";
import { findAssetBySymbol } from "../models/asset.ts";
import { createMarket, findMarketBySymbol, findMarkets, updateMarketStatus } from "../models/market.ts";
import {AppError} from "../utils/AppError.ts";
import { formatAmount, parseAmount } from "../utils/amount";

type MarketStatus = "active" | "halted";

const MAX_WHOLE_UNITS = 1_000_000n;

const formatMarket = (market: any, baseDecimals: number, quoteDecimals: number) => ({
    id: market.id,
    symbol: market.symbol,
    base_asset: market.base_asset,
    quote_asset: market.quote_asset,
    tick_size: formatAmount(BigInt(market.tick_size), quoteDecimals),
    lot_size: formatAmount(BigInt(market.lot_size), baseDecimals),
    status: market.status,
    created_at: market.created_at,
});

const parseSize = (text: unknown, decimals: number, name: string) => {
    const size = parseAmount(text, decimals);
    if(size === null || size === 0n || size > MAX_WHOLE_UNITS * 10n ** BigInt(decimals)){
        throw new AppError(400, "Invalid ${name}");
    }
    return size;
};

export const addMarket = async (
    baseSymbol: string,
    quoteSymbol: string,
    tickText: unknown,
    lotText: unknown
) => {
    if(baseSymbol === quoteSymbol){
        throw new AppError(400, "base_asset and quote_asset must be different");
    }

    const base = await findAssetBySymbol(pool, baseSymbol);
    const quote = await findAssetBySymbol(pool, quoteSymbol);
    if(!base || !quote){
        throw new AppError(404, "Asset not found");
    }

    const tick = parseSize(tickText, quote.decimals, "tick_size");
    const lot = parseSize(lotText, base.decimals, "lot_size");
    if((tick * lot) % 10n ** BigInt(base.decimals) !== 0n){
        throw new AppError(400, "tick_size and lot_size are too small together");
    }

    try{
        const symbol = `${base.symbol}_${quote.symbol}`;
        const market = await createMarket(pool, symbol, base.symbol, quote.symbol, tick, lot);
        return formatMarket(market, base.decimals, quote.decimals);
    } catch(err: any){
        if(err.code === "23505"){
            throw new AppError(409, "Market already exists");
        }
        throw err;
    }
};

export const listMarkets = async(status: MarketStatus | null) => {
    const rows = await findMarkets(pool, status);
    return rows.map((row) => formatMarket(row, row.base_decimals, row.quote_decimals));
};

export const getMarket = async (symbol: string) => {
    const market = await findMarketBySymbol(pool, symbol);
    if(!market){
        throw new AppError(404, "Market not found");
    }
    return formatMarket(market, market.base_decimals, market.quote_decimals);
};

export const changeMarketStatus = async (symbol: string, status: MarketStatus) => {
    await getMarket(symbol);
    const updated = await updateMarketStatus(pool, symbol, status);
    if(!updated){
        throw new AppError(409, `Market is already ${status}`);
    }
};