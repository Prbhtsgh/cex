import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import {listUserTrades} from "../services/trade.service.ts";
import {AppError} from "../utils/AppError.ts";

const PG_INT_MAX = 2147483647;
const router = Router();
router.use(verifyJWT);

router.get("/", async(req, res) => {
    const {market, limit, cursor} = req.query;

    const pageSize = limit === undefined ? 20 : Number(limit);
    if(!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50){
        throw new AppError(400, "Invalid limit");
    }

    const before = cursor === undefined ? null : Number(cursor);
    if(before !== null && (!Number.isInteger(before) || before < 1 || before > PG_INT_MAX)){
        throw new AppError(400, "Invalid cursor")
    }

    if(market !== undefined && typeof market !== "string"){
        throw new AppError(404, "Market not found");
    }

    const symbol = market === undefined ? null : market.trim().toUpperCase();

    const result = await listUserTrades(res.locals.userId, symbol, pageSize, before);
    return res.status(200).json(result);
});

export default router;