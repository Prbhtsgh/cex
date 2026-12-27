import {createClient} from "redis";

if(!process.env.REDIS_URL){
    throw new Error("REDIS_URL is not set");
}

export const redis = createClient({
    url: process.env.REDIS_URL,
    disableOfflineQueue: true,
});

redis.on("error", (error) => {
    console.error("Redis error", error);
});

redis.on("ready", () => {
    console.log("Connected to Redis");
})

export const connectRedis = async () => {
    await redis.connect();
};