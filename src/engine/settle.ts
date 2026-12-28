import type { Pool, PoolClient } from "pg";
import { cancelOrder, fillOrder } from "../models/order.ts";
import {createTrade} from "../models/trade.ts";
import {addAvailable, createWalletTransaction, releaseFunds, spendHeld} from "../models/wallet.ts";
import { MAKER_BPS, TAKER_BPS, feeFor, quoteAmount } from "./fees.ts";
import type {Fill, RestingOrder, Side} from "./matching.ts";

export type TakerOrder = {id: number; userId: number; side: Side; price: bigint};

const mustExist = <T>(row: T | undefined, what: string): T => {
    if(!row){
        throw new Error(`Settlement failed: ${what}`);
    }
    return row;
};

export const heldFor = (market: any, side: Side, price: bigint, quantity: bigint) => 
    side === "buy"
        ? {asset: market.quote_asset, amount: quoteAmount(price, quantity, market.base_decimals)}
        : {asset: market.base_asset, amount: quantity};

export const releaseOrder = async (client: PoolClient, market: any, side: Side, order: RestingOrder) => {
    const {asset, amount} = heldFor(market, side, order.price, order.remaining);
    mustExist(await cancelOrder(client, order.id), "order is not open");
    mustExist(await releaseFunds(client, order.userId, asset, amount), "held balance too low");
    await createWalletTransaction(client, order.userId, asset, "order_release", amount, -amount, {orderId: order.id});
    return {asset, amount};
};

export const settleFill = async (client: PoolClient, market: any, taker: TakerOrder, fill: Fill) => {
    const {resting, quantity} = fill;
    const takerParty = {orderId: taker.id, userId: taker.userId, price: taker.price, bps: TAKER_BPS};
    const makerParty = {orderId: resting.id, userId: resting.userId, price: resting.price, bps: MAKER_BPS};
    const buyer = taker.side === "buy" ? takerParty : makerParty;
    const seller = taker.side === "buy" ? makerParty : takerParty;

    const cost = quoteAmount(resting.price, quantity, market.base_decimals);
    const buyerHeld = quoteAmount(buyer.price, quantity, market.base_decimals);
    const refund = buyerHeld - cost;
    const buyerFee = feeFor(quantity, buyer.bps);
    const sellerFee = feeFor(cost, seller.bps);

    const trade = await createTrade(client, {
        marketId: market.id,
        buyOrderId: buyer.orderId,
        sellOrderId: seller.orderId,
        takerSide: taker.side,
        price: resting.price,
        quantity,
        quoteAmount: cost,
        buyerFee,
        sellerFee
    });
    
    mustExist(await fillOrder(client, buyer.orderId, quantity), "buy order is not open");
    mustExist(await fillOrder(client, seller.orderId, quantity), "sell order is not open");

    const pay = async (party: typeof buyer, asset: string, amount: bigint, extraHeld: bigint) => {
        const refs = {orderId: party.orderId, tradeId: trade.id};
        if(extraHeld > 0n){
            mustExist(await releaseFunds(client, party.userId, asset, extraHeld), "held balance too low");
        }
        mustExist(await spendHeld(client, party.userId, asset, amount), "held balance too low");
        await createWalletTransaction(client, party.userId, asset, "trade", extraHeld, -(amount + extraHeld), refs);
    };

    const receive = async(party: typeof buyer, asset: string, amount: bigint) => {
        if(amount === 0n) return;
        const refs = {orderId: party.orderId, tradeId: trade.id};
        await addAvailable(client, party.userId, asset, amount);
        await createWalletTransaction(client, party.userId, asset, "trade", amount, 0n, refs);
    };

    await pay(buyer, market.quote_asset, cost, refund);
    await pay(seller, market.base_asset, quantity, 0n);
    await receive(buyer, market.base_asset, quantity - buyerFee);
    await receive(seller, market.quote_asset, cost - sellerFee);

    return {
        id: trade.id as number,
        price: resting.price,
        quantity,
        fee: taker.side === "buy" ? buyerFee : sellerFee,
    };
};
