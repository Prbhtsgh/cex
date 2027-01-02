import {Router} from "express";
import type {Request} from "express";
import { verifyJWT } from "../middlewares/auth.middleware.ts";
import { requireAdmin } from "../middlewares/admin.middleware.ts";
import { addMarket, changeMarketStatus, getMarket, listMarkets } from "../services/market.service.ts";
import { getOrderBook, listMarketTrades } from "../services/marketData.service.ts";
import { AppError } from "../utils/AppError.ts";

const router = Router();

const marketSymbol = (req: Request) => String(req.params.symbol).toUpperCase();

router.post("/", verifyJWT, requireAdmin, async(req, res) => {
    const {base_asset, quote_asset, tick_size, lot_size} = req.body ?? {};
    if(typeof base_asset !== "string" || typeof quote_asset !== "string"){
        throw new AppError(404, "Asset not found");
    }

    const market = await addMarket(
        base_asset.trim().toUpperCase(),
        quote_asset.trim().toUpperCase(),
        tick_size,
        lot_size
    );
    return res.status(201).json({message: "Market created", market});
});

router.get("/", async(req, res) => {
    const {status} = req.query;
    if(status !== undefined && status !== "active" && status !== "halted"){
        throw new AppError(400, "Invalid status");
    }

    const markets = await listMarkets(status ?? null);
    return res.status(200).json({markets});
});

router.get("/:symbol", async(req, res) => {
    const market = await getMarket(marketSymbol(req));
    return res.status(200).json({market});
});

router.post("/:symbol/halt", verifyJWT, requireAdmin, async(req, res) => {
    await changeMarketStatus(marketSymbol(req), "halted");
    return res.status(200).json({message: "Market halted"});
});

router.post("/:symbol/resume", verifyJWT, requireAdmin, async (req, res) => {
    await changeMarketStatus(marketSymbol(req), "active");
    return res.status(200).json({message: "Market resumed"});
});

router.get("/:symbol/trades", async(req, res) => {
    const {limit} = req.query;
    const count = limit === undefined ? 50 : Number(limit);
    if(!Number.isInteger(count) || count < 1 || count > 100){
        throw new AppError(400, "Invalid limit");
    }

    const trades = await listMarketTrades(marketSymbol(req), count);
    return res.status(200).json({trades});
});

router.get("/:symbol/orderbook", async(req, res) => {
    const {depth} = req.query;
    const levels = depth === undefined ? 20 : Number(depth);
    if(!Number.isInteger(levels) || levels < 1 || levels > 100){
        throw new AppError(400, "Invalide depth");
    }

    const book = await getOrderBook(marketSymbol(req), levels);
    return res.status(200).json(book);
})

export default router;