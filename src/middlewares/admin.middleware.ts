import type {Request, Response, NextFunction} from "express";
import {pool} from "../db/index.ts";
import { findByUserId } from "../models/user";
import { AppError } from "../utils/AppError.ts";

export const requrieAdmin = async (_req: Request, res: Response, next: NextFunction) => {
    const user = await findByUserId(pool, res.locals.userId);
    if(!user?.is_admin){
        throw new AppError(403, "Admins only");
    }
    next();
};