import {pool} from "../db/index.ts";
import { findWalletsByUserId } from "../models/wallet.ts";
import { formatAmount } from "../utils/amount.ts";

export const listWallets = async (userId: number) => {
    const rows = await findWalletsByUserId(pool, userId);
    return rows.map((row) => ({
        asset: row.asset,
        available: formatAmount(BigInt(row.available), row.decimals),
        held: formatAmount(BigInt(row.held), row.decimals),
    }));
};