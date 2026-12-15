import {TaskCommentPin} from "../entities/taskCommentPin";
import {TaskCommentRequest} from "./taskCommentRequest";

type TaskCommentPinOptions = Pick<
    TaskCommentRequest,
    "skip_notification" | "skip_auto_reopen"
>;

/** Pins or unpins an existing comment through the REST API. */
export type TaskCommentPinRequest = TaskCommentPinOptions & {
    pin: TaskCommentPin;
} & Partial<
        Record<
            Exclude<
                keyof TaskCommentRequest,
                keyof TaskCommentPinOptions | "pin"
            >,
            never
        >
    >;

export type TaskCommentRestRequest = TaskCommentRequest | TaskCommentPinRequest;
