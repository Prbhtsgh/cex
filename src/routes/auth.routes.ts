import {Router} from "express";
import {pool} from "../db/index.ts";
import { signup, login, refresh, logout } from "../services/auth.service.ts";
import { AppError } from "../utils/AppError.ts";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import { findByUserId } from "../models/user.ts";
import { loginLimiter, signupLimiter, resetLoginLimit } from "../middlewares/rateLimit.middleware.ts";

const router = Router();

const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,15}$/;

router.post("/signup", signupLimiter, async(req, res) => {
    const {username, email, password} = req.body ?? {};

    if(typeof username !== "string" || typeof email !== "string" || typeof password !== "string" ||
        !username || !email || !password
    ){
        throw new AppError(400, "All fields are required");
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();
    if(!USERNAME_REGEX.test(cleanUsername)){
        throw new AppError(400, "Username must be 3-15 characters: letters, numbers or _");
    }
    if(!cleanEmail || cleanEmail.length > 254){
        throw new AppError(400, "Email can be at most 254 characters");
    }
    if(password.length < 8 || password.length > 128){
        throw new AppError(400, "Password must be 8-128 characters");
    }

    const user = await signup(cleanUsername, cleanEmail, password);
    return res.status(201).json({message: "User created", user});
});

router.post("/login", loginLimiter, async (req, res) => {
    const {username, password} = req.body ?? {};
    if(typeof username !== "string" || typeof password !== "string" || !username || !password){
        throw new AppError(400, "Username and password are required");
    }
    
    const cleanUsername = username.trim().toLowerCase();

    const token = await login(cleanUsername, password);
    await resetLoginLimit(cleanUsername);
    return res.status(200).json({message: "Login successful", ...token});
});

router.get("/me", verifyJWT, async(_req, res) => {
    const user = await findByUserId(pool, res.locals.userId);
    if(!user){
        throw new AppError(404, "User not found");
    }
    return res.status(200).json({user});
});

router.post("/refresh", async(req, res) => {
    const {refreshToken} = req.body ?? {};
    if(typeof refreshToken !== "string" || !refreshToken){
        throw new AppError(400, "Refresh token is required");
    }

    const tokens = await refresh(refreshToken);
    return res.status(200).json(tokens);
});

router.post("/logout", async(req, res) => {
    const {refreshToken} = req.body ?? {};
    if(typeof refreshToken !== "string" || !refreshToken){
        throw new AppError(400, "Refresh token is required");
    }
    await logout(refreshToken);
    return res.status(204).send();
})

export default router;