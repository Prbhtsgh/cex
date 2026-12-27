import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import { listWallets, deposit, withdraw } from "../services/wallet.service.ts";
import { AppError } from "../utils/AppError.ts";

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

export default router;