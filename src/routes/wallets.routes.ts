import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import { listWallets } from "../services/wallet.service.ts";

const router = Router();
router.use(verifyJWT);

router.get("/", async(_req, res) => {
    const wallets = await listWallets(res.locals.userId);
    return res.status(200).json({wallets});
});

export default router;