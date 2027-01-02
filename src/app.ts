import express from "express";
import authRouter from "./routes/auth.routes.ts"
import walletsRouter from "./routes/wallets.routes.ts";
import marketsRouter from "./routes/markets.routes.ts";
import ordersRouter from "./routes/orders.routes.ts";
import tradesRouter from "./routes/trades.routes.ts";
import type {Request, Response, NextFunction} from "express";
import { AppError } from "./utils/AppError";

export const app = express();
app.use(express.json());

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/wallets", walletsRouter);
app.use("/api/v1/markets", marketsRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/trades", tradesRouter);

app.use((_req: Request, res: Response, _next: NextFunction) => {
    throw new AppError(404, "Route not found");
});

app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if(err.type === "entity.parse.failed"){
        return res.status(400).json({message: "Invalid JSON"});
    }
    if(err instanceof AppError){
        return res.status(err.status).json({message: err.message});
    }
    console.error(err);
    return res.status(500).json({message: "Something went wrong"});
});