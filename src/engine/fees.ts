export const MAKER_BPS = 10n;
export const TAKER_BPS = 20n;

export const quoteAmount = (price: bigint, quantity: bigint, baseDecimals: number) => 
    (price * quantity) / 10n ** BigInt(baseDecimals);

export const feeFor = (amount: bigint, bps: bigint) => 
    (amount * bps + 9999n) / 10000n;