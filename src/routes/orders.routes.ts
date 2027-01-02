import {Router} from "express";
import {verifyJWT} from "../middlewares/auth.middleware.ts";
import { placeOrder, cancelUserOrder } from "../services/order.service.ts";
import { AppError } from "../utils/AppError.ts";

const router = Router();
router.use(verifyJWT);

router.post("/", async(req, res) => {
    const {market, side, type, price, quantity, client_order_id} = req.body ?? {};

    if(typeof market !== "string"){
        throw new AppError(404, "Market not found");
    }
    if(side !== "buy" && side !== "sell"){
        throw new AppError(400, "side must be buy or sell");
    }
    if(type !== "limit"){
        throw new AppError(400, "type must be limit or market");
    }
    if(price === undefined){
        throw new AppError(400, "price is required for limit orders");
    }
    if(client_order_id !== undefined && (typeof client_order_id !== "string" || client_order_id.length < 1 || client_order_id.length > 36)){
        throw new AppError(400, "client_order_id must be 1-36 characters");
    }

    const result = await placeOrder(res.locals.userId, {
        market: market.trim().toUpperCase(),
        side,
        price,
        quantity,
        clientOrderId: client_order_id,
    });
    return res.status(201).json({message: "Order placed", ...result});
});

router.post("/:id/cancel", async(req, res) => {
    const id = Number(req.params.id);
    if(!Number.isInteger(id) || id < 1 || id > 2147483647){
        throw new AppError(400, "Invalid order id");
    }

    const released = await cancelUserOrder(res.locals.userId, id);
    return res.status(200).json({message: "Order cancelled", released});
});

export default router;