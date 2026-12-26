import {pool, withTransaction} from "../db/index.ts";
import { AppError } from "../utils/AppError.ts";
import { createUser } from "../models/user.ts";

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