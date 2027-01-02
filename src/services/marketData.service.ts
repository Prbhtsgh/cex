import {pool} from "../db/index.ts";
import {findMarketBySymbol} from "../models/market.ts";
import {findBookLevels} from "../models/order.ts";
import {findTradesByMarketId} from "../models/trade.ts";
import {AppError} from "../utils/AppError.ts";
import {formatAmount} from "../utils/amount.ts";

const mustFindMarket = async (symbol: string) => {
    const market = await findMarketBySymbol(pool, symbol);
    if(!market){
        throw new AppError(404, "Market not found");
    }
    return market;
};

export const listMarketTrades = async (symbol: string, limit: number) => {
    const market = await mustFindMarket(symbol);
    const rows = await findTradesByMarketId(pool, market.id, limit);
    return rows.map((row) => ({
        id: row.id,
        price: formatAmount(BigInt(row.price), market.quote_decimals),
        quantity: formatAmount(BigInt(row.quantity), market.base_decimals),
        taker_side: row.taker_side,
        created_at: row.created_at,
    }));
};

export const getOrderBook = async (symbol: string, depth: number) => {
    const market = await mustFindMarket(symbol);
    const formatLevel = (row: any) => ({
        price: formatAmount(BigInt(row.price), market.quote_decimals),
        quantity: formatAmount(BigInt(row.quantity), market.base_decimals),
    });

    const bids = await findBookLevels(pool, market.id, "buy", depth);
    const asks = await findBookLevels(pool, market.id, "sell", depth);
    return {bids: bids.map(formatLevel), asks: asks.map(formatLevel)};
};