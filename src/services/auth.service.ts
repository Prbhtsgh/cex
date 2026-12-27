import {pool, withTransaction} from "../db/index.ts";
import { AppError } from "../utils/AppError.ts";
import { createUser, findByUsername } from "../models/user.ts";
import { issueTokens, hashToken } from "../utils/token.ts";
import { consumeRefreshToken, deleteRefreshToken } from "../models/refreshToken.ts";

export const signup = async (username: string, email: string, password: string) => {
    const passwordHash = await Bun.password.hash(password);

    try{
        return await withTransaction(async(client) => {
            const user = await createUser(client, username, email, passwordHash);
            return user;
        });
    } catch(err: any){
        if(err.code === "23505"){
            if(err.constraint === "users_username_key"){
                throw new AppError(409, "Username already taken");
            }
            if(err.constraint === "users_email_key"){
                throw new AppError(409, "Email already taken");
            }
        }
        throw err;
    }
};

export const login = async(username: string, password: string) => {
    const user = await findByUsername(pool, username);
    if(!user){
        throw new AppError(401, "Invalid username or password");
    }
    const valid = await Bun.password.verify(password, user.password_hash);
    if(!valid){
        throw new AppError(401, "Invalid username or password");
    }
    
    return issueTokens(pool, user.id);
};

export const refresh = async (refreshToken: string) => {
    return withTransaction(async(client) => {
        const stored = await consumeRefreshToken(client, hashToken(refreshToken));
        if(!stored || stored.expires_at <= new Date()){
            throw new AppError(401, "Invalid or expired refresh token");
        }
        return issueTokens(client, stored.user_id);
    });
};

export const logout = async(refreshToken: string) => {
    await deleteRefreshToken(pool, hashToken(refreshToken));
};