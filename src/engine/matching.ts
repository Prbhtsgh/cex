export type Side = "buy" | "sell";

export type RestingOrder = {
    id: number;
    userId: number;
    price: bigint;
    remaining: bigint;
};

export type Fill = {
    resting: RestingOrder;
    quantity: bigint;
};

const crosses = (side: Side, price: bigint | null, restingPrice: bigint) => {
    if(price === null) return true;
    return side === "buy" ? price >= restingPrice : price <= restingPrice;
};

export const computeFills = (
    userId: number,
    side: Side,
    price: bigint | null,
    quantity: bigint,
    restingOrders: RestingOrder[]
) => {
    const fills: Fill[] = [];
    const selfCrossed: RestingOrder[] = [];
    let remaining = quantity;

    for(const resting of restingOrders){
        if(remaining === 0n || !crosses(side, price, resting.price)) break;

        if(resting.userId === userId){
            selfCrossed.push(resting);
            continue;
        }

        const traded = remaining < resting.remaining ? remaining : resting.remaining;
        fills.push({resting, quantity: traded});
        remaining -= traded;
    }

    return {fills, selfCrossed, remaining};
}