import {redis} from "./index.ts";

const ORDER_BOOK_SECONDS = 5;

const orderBookKey = (symbol: string) => `cache:orderbook:${symbol}`;

type Level = {price: string; quantity: string};
export type OrderBook = {bids: Level[]; asks: Level[]};

export const readOrderBook = async(symbol: string): Promise<OrderBook | null> => {
    try{
        const text = await redis.get(orderBookKey(symbol));
        return text === null ? null : JSON.parse(text);
    } catch(error){
        console.error("Could not read the cached order book", error);
        return null;
    }
};

