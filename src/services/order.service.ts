import {randomUUID} from "node:crypto";
import {withTransaction} from "../db/index.ts";
import {computeFills} from "../engine/matching.ts";
import type {Side} from "../engine/matching.ts";
import { heldFor, releaseOrder, settleFill } from "../engine/settle.ts";
import { lockMarketBySymbol } from "../models/market.ts";
import {createOrder, findOrderById, findRestingOrders} from "../models/order.ts";
import { createWalletTransaction, holdFunds } from "../models/wallet.ts";
import { AppError } from "../utils/AppError.ts";
import { formatAmount, parseAmount } from "../utils/amount.ts";
import { parse } from "node:path";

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

