const AMOUNT_REGEX = /^\d+(\.\d+)?$/;

export const parseAmount = (text: unknown, decimals: number): bigint | null => {
    if(typeof text !== "string" || !AMOUNT_REGEX.test(text)){
        return null;
    }

    const [whole = "", fraction = ""] = text.split(".");
    if(fraction.length > decimals){
        return null;
    }

    return BigInt(whole + fraction.padEnd(decimals, "0"));
};

export const formatAmount = (units: bigint, decimals: number): string => {
    const sign = units < 0n ? "-" : "";
    const digits = (units < 0n ? -units : units).toString().padStart(decimals + 1, "0");
    if(decimals === 0){
        return sign + digits;
    }
    
    const whole = digits.slice(0, -decimals);
    const fraction = digits.slice(-decimals);
    return `${sign}${whole}.${fraction}`;
};