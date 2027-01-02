import {randomUUID} from "node:crypto";
import {pool, withTransaction} from "../db/index.ts";
import {computeFills} from "../engine/matching.ts";
import type {Side} from "../engine/matching.ts";
import { heldFor, releaseOrder, settleFill } from "../engine/settle.ts";
import { lockMarketBySymbol, lockMarketById, findMarketBySymbol } from "../models/market.ts";
import {createOrder, findOrderById, findRestingOrders, findOrdersByUserId, findOrderDetails} from "../models/order.ts";
import type { OrderFilters } from "../models/order.ts";
import { createWalletTransaction, holdFunds } from "../models/wallet.ts";
import { AppError } from "../utils/AppError.ts";
import { formatAmount, parseAmount } from "../utils/amount.ts";
import { deleteOrderBook } from "../redis/cache.ts";

const MAX_PRICE = 10_000_000n;
const MAX_QUANTITY = 1_000n;

type LimitOrderInput = {
    market: string;
    side: Side;
    price: unknown;
    quantity: unknown;
    clientOrderId?: string;
};

const parseStep = (text: unknown, decimals: number, max: bigint, step: bigint, name: string, stepName: string) => {
    const value = parseAmount(text, decimals);
    if(value === null || value === 0n || value > max * 10n ** BigInt(decimals)){
        throw new AppError(400, `Invalid ${name}`);
    }
    if(value % step !== 0n){
        throw new AppError(400, `${name} must be a multiple of ${stepName}`);
    }
    return value;
};

export const formatOrder = (order: any, market: any) => ({
    id: order.id,
    market: market.symbol,
    client_order_id: order.client_order_id,
    side: order.side,
    type: order.type,
    price: order.price === null ? null : formatAmount(BigInt(order.price), market.quote_decimals),
    quantity: formatAmount(BigInt(order.quantity), market.base_decimals),
    remaining_quantity: formatAmount(BigInt(order.remaining_quantity), market.base_decimals),
    status: order.status,
    created_at: order.created_at,
});

const placeInTransaction = (userId: number, input: LimitOrderInput) => withTransaction(async(client) => {
    const {side} = input;

    const market = await lockMarketBySymbol(client, input.market);
    if(!market){
        throw new AppError(404, "Market not found");
    }

    const price = parseStep(input.price, market.quote_decimals, MAX_PRICE, BigInt(market.tick_size), "price", "tick_size");
    const quantity = parseStep(input.quantity, market.base_decimals, MAX_QUANTITY, BigInt(market.lot_size), "quantity", "lot_size");
    if(market.status !== "active"){
        throw new AppError(409, "Market is halted");
    }

    const hold = heldFor(market, side, price, quantity);
    if(!(await holdFunds(client, userId, hold.asset, hold.amount))){
        throw new AppError(409, "Not enough balance");
    }
    const order = await createOrder(client, {
        userId,
        marketId: market.id,
        clientOrderId: input.clientOrderId ?? randomUUID(),
        side,
        type: "limit",
        price,
        quantity
    });

    await createWalletTransaction(client, userId, hold.asset, "order_hold", -hold.amount, hold.amount, {orderId: order.id});

    const otherSide: Side = side === "buy" ? "sell" : "buy";
    const rows = await findRestingOrders(client, market.id, otherSide, price);
    const resting = rows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        price: BigInt(row.price),
        remaining: BigInt(row.remaining_quantity),
    }));

    const {fills, selfCrossed} = computeFills(userId, side, price, quantity, resting);

    for(const own of selfCrossed){
        await releaseOrder(client, market, otherSide, own);
    }

    const trades = [];
    for(const fill of fills){
        const trade = await settleFill(client, market, {id: order.id, userId, side, price}, fill);
        trades.push({
            id: trade.id,
            price: formatAmount(trade.price, market.quote_decimals),
            quantity: formatAmount(trade.quantity, market.base_decimals),
            fee: formatAmount(trade.fee, side === "buy" ? market.base_decimals : market.quote_decimals),
            fee_asset: side === "buy" ? market.base_asset : market.quote_asset,
        });
    }

    const updated = await findOrderById(client, order.id);
    return {
        order: formatOrder(updated, market),
        trades,
        self_trade_cancelled: selfCrossed.map((own) => own.id),
    };
});

export const placeOrder = async (userId: number, input: LimitOrderInput) => {
    try{
        const result = await placeInTransaction(userId, input);
        await deleteOrderBook(input.market);
        return result;
    } catch (err: any){
        if(err.code === "23505" && err.constraint === "orders_user_id_client_order_id_key"){
            throw new AppError(409, "client_order_id already used");
        }
        throw err;
    }
};

const cancelInTransaction = (userId: number, orderId: number) =>
    withTransaction(async (client) => {
        const found = await findOrderById(client, orderId);
        if(!found || found.user_id !== userId){
            throw new AppError(404, "Order not found");
        }
        const market = await lockMarketById(client, found.market_id);
        const order = await findOrderById(client, orderId);
        if(order.status !== "open"){
            throw new AppError(409, "Order is not open");
        }
        const {asset, amount} = await releaseOrder(client, market, order.side, {
            id: order.id,
            userId: order.user_id,
            price: BigInt(order.price),
            remaining: BigInt(order.remaining_quantity),
        });
        const decimals = order.side === "buy" ? market.quote_decimals : market.base_decimals;
        return {symbol: market.symbol, released: {asset, amount: formatAmount(amount, decimals)}};
    });

export const cancelUserOrder = async (userId: number, orderId: number) => {
    const {symbol, released} = await cancelInTransaction(userId, orderId);
    await deleteOrderBook(symbol);
    return released;
};

 export const getOrder = async (userId: number, orderId: number) => {
    const row = await findOrderDetails(pool, orderId);
    if(!row || row.user_id !== userId){
        throw new AppError(404, "Order not found");
    }
    return formatOrder(row, row);
};

export const listOrders = async (userId: number, filters: OrderFilters, limit: number, cursor: number | null) => {
    if(filters.market !== null && !(await findMarketBySymbol(pool, filters.market))){
        throw new AppError(404, "Market not found");
    }

    const rows = await findOrdersByUserId(pool, userId, filters, limit, cursor);
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);

    return {
        orders: page.map((row) => formatOrder(row, row)),
        next_cursor: hasMore ? page.at(-1).id : null,
    };
};