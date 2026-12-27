import type {Request, Response, NextFunction} from "express";
import {redis} from "../redis/index.ts";
import { AppError } from "../utils/AppError";

const FIFTEEN_MINUTES = 15 * 60;
const ONE_HOUR = 60 * 60;

const hitLimit = async(key: string, limit: number, windowSeconds: number, message: string) => {
    let count: number;
    try{
        const [hits] = await redis.multi()
        .incr(key)
        .expire(key, windowSeconds, "NX")
        .exec();
        count = Number(hits);
    } catch(error){
        console.error("Rate limiter skipped", error);
        return;
    }

    if(count > limit){
        throw new AppError(429, message);
    }
};

const loginUserKey = (username: string) => 
    `rateLimit:login:user:${username.trim().toLowerCase()}`;

export const loginLimiter = async (req: Request, _res: Response, next: NextFunction) => {
    const message = "Too many login attempts, try again later";
    await hitLimit(`rateLimit:login:ip:${req.ip}`, 20, FIFTEEN_MINUTES, message);

    const username = req.body?.username;
    if(typeof username === "string"){
        await hitLimit(loginUserKey(username), 5, FIFTEEN_MINUTES, message);
    }
    next();
};

export const resetLoginLimit = async(username: string) => {
    try{
        await redis.del(loginUserKey(username));
    } catch(error){
        console.error("Could not reset login limit", error);
    }
};

export const signupLimiter = async(req: Request, _res: Response, next: NextFunction) => {
    await hitLimit(`rateLimit:signup:ip:${req.ip}`, 10, ONE_HOUR, "Too many accounts created, try again later");
    next();
};