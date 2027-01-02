import {pool} from "../db/index.ts";
import {findMarketBySymbol} from "../models/market.ts";
import {findTradesByUserId} from "../models/trade.ts";
import {AppError} from "../utils/AppError.ts";
import {formatAmount} from "../utils/amount.ts";

const formatUserTrade = (row: any) => {
    const isBuyer = row.side === "buy";
    return {
        id: row.id,
        market: row.symbol,
        order_id: row.order_id,
        side: row.side,
        role: row.side === row.taker_side ? "taker" : "maker",
        price: formatAmount(BigInt(row.price), row.quote_decimals),
        quantity: formatAmount(BigInt(row.quantity), row.base_decimals),
        quote_amount: formatAmount(BigInt(row.quote_amount), row.quote_decimals),
        fee: isBuyer
            ? formatAmount(BigInt(row.buyer_fee), row.base_decimals)
            : formatAmount(BigInt(row.seller_fee), row.quote_decimals),
        fee_asset: isBuyer ? row.base_asset : row.quote_asset,
        created_at: row.created_at,
    };
};

export const listUserTrades = async (userId: number, market: string | null, limit: number, cursor: number | null) => {
    if(market !== null && !(await findMarketBySymbol(pool, market))){
        throw new AppError(404, "Market not found");
    }

    const rows = await findTradesByUserId(pool, userId, market, limit, cursor);
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return {
        trades: page.map(formatUserTrade),
        next_cursor: hasMore ? page.at(-1).id : null,
    };
};