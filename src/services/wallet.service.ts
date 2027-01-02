import {pool, withTransaction} from "../db/index.ts";
import { findAssetBySymbol } from "../models/asset.ts";
import { findWalletsByUserId, createWalletTransaction, addAvailable, subtractAvailable, findTransactionsByUserId } from "../models/wallet.ts";
import { formatAmount, parseAmount } from "../utils/amount.ts";
import {AppError} from "../utils/AppError.ts";

const MAX_WHOLE_UNITS = 1_000_000n;

export const listWallets = async (userId: number) => {
    const rows = await findWalletsByUserId(pool, userId);
    return rows.map((row) => ({
        asset: row.asset,
        available: formatAmount(BigInt(row.available), row.decimals),
        held: formatAmount(BigInt(row.held), row.decimals),
    }));
};

export const deposit = async (userId: number, symbol: string, amountText: unknown) => {
    const asset = await findAssetBySymbol(pool, symbol);
    if(!asset){
        throw new AppError(404, "Asset not found");
    }

    const amount = parseAmount(amountText, asset.decimals);
    const max = MAX_WHOLE_UNITS * 10n ** BigInt(asset.decimals);
    if(amount === null || amount === 0n || amount > max){
        throw new AppError(400, "Invalid amount");
    }

    return withTransaction(async(client) => {
        const wallet = await addAvailable(client, userId, asset.symbol, amount);
        await createWalletTransaction(client, userId, asset.symbol, "deposit", amount, 0n);
        return {
            asset: wallet.asset,
            available: formatAmount(BigInt(wallet.available), asset.decimals),
            held: formatAmount(BigInt(wallet.held), asset.decimals),
        };
    });
};

export const withdraw = async (userId: number, symbol: string, amountText: unknown) => {
    const asset = await findAssetBySymbol(pool, symbol);
    if(!asset){
        throw new AppError(404, "Asset not found");
    }

    const amount = parseAmount(amountText, asset.decimals);
    const max = MAX_WHOLE_UNITS * 10n ** BigInt(asset.decimals);
    if(amount === null || amount === 0n || amount > max){
        throw new AppError(400, "Invalid amount");
    }

    return withTransaction(async(client) => {
        const wallet = await subtractAvailable(client, userId, asset.symbol, amount);
        if(!wallet){
            throw new AppError(409, "Not enough balance");
        }
        await createWalletTransaction(client, userId, asset.symbol, "withdrawal", -amount, 0n);
        return {
            asset: wallet.asset,
            available: formatAmount(BigInt(wallet.available), asset.decimals),
            held: formatAmount(BigInt(wallet.held), asset.decimals),
        };
    });
};

export const listTransactions = async(userId: number, asset: string | null, limit: number, cursor: number | null) => {
    if(asset !== null && !(await findAssetBySymbol(pool, asset))){
        throw new AppError(404, "Asset not found");
    }

    const rows = await findTransactionsByUserId(pool, userId, asset, limit, cursor);
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return {
        transactions: page.map((row) => ({
            id: row.id,
            asset: row.asset,
            type: row.type,
            available_change: formatAmount(BigInt(row.available_change), row.decimals),
            held_change: formatAmount(BigInt(row.held_change), row.decimals),
            order_id: row.order_id,
            trade_id: row.trade_id,
            created_at: row.created_at,
        })),
        next_cursor: hasMore ? page.at(-1).id: null,
    };
};