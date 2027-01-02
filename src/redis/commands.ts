import {redis} from "./index.ts";

export const COMMAND_STREAM = "engine:commands";

export type EngineCommand = {
    commandId: string;
    type: "place" | "cancel";
    userId: number;
    payload: unknown;
};

export const sendCommand = async(command: EngineCommand) => {
    return await redis.xAdd(COMMAND_STREAM, "*", {
        command_id: command.commandId,
        type: command.type,
        user_id: String(command.userId),
        payload: JSON.stringify(command.payload),
    });
};