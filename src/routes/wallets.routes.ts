import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import { listWallets, deposit, withdraw, listTransactions } from "../services/wallet.service.ts";
import { AppError } from "../utils/AppError.ts";

const PG_INT_MAX = 2147483647;
const router = Router();
router.use(verifyJWT);

router.get("/", async(_req, res) => {
    const wallets = await listWallets(res.locals.userId);
    return res.status(200).json({wallets});
});

router.post("/deposit", async(req, res) => {
    const {asset, amount} = req.body ?? {};
    if(typeof asset !== "string"){
        throw new AppError(404, "Asset not found");
    }

    const wallet = await deposit(res.locals.userId, asset.trim().toUpperCase(), amount);
    return res.status(201).json({message: "Deposit successful", wallet});
});

router.post("/withdraw", async(req, res) => {
    const {asset, amount} = req.body ?? {};
    if(typeof asset !== "string"){
        throw new AppError(404, "Asset not found");
    }

    const wallet = await withdraw(res.locals.userId, asset.trim().toUpperCase(), amount);
    return res.status(201).json({message: "Withdrawal successful", wallet});
});

router.get("/transactions", async(req, res) => {
    const {asset, limit, cursor} = req.query;

    const pageSize = limit === undefined ? 20 : Number(limit);
    if(!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50){
        throw new AppError(400, "Invalid limit");
    }

    const before = cursor === undefined ? null : Number(cursor);
    if(before !== null && (!Number.isInteger(before) || before < 1 || before > PG_INT_MAX)){
        throw new AppError(400, "Invalid cursor");
    }

    if(asset !== undefined && typeof asset !== "string"){
        throw new AppError(404, "Asset not found");
    }

    const symbol = asset === undefined ? null : asset.trim().toUpperCase();

    const result = await listTransactions(res.locals.userId, symbol, pageSize, before);
    return res.status(200).json(result);
});

export default router;