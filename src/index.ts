import {app} from "./app.ts";
import {connectDB} from "./db/index.ts";
import { connectRedis } from "./redis/index.ts";

const port = Number(process.env.PORT ?? 3000);

connectDB()
.then(async () => {
    await connectRedis();
    app.listen(port, () => {
        console.log(`Server running on port ${port}`);
    });
})
.catch((err) => {
    console.error("Server failed to start", err);
    process.exit(1);
});