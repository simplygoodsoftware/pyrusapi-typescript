import {TaskCommentPin} from "../entities/taskCommentPin";
import {TaskCommentRequest} from "./taskCommentRequest";

type PinOptions = Pick<TaskCommentRequest, "skip_notification" | "skip_auto_reopen">;

/** Pins or unpins an existing comment through the REST API. */
export type TaskCommentPinRequest = PinOptions & {
    pin: TaskCommentPin;
} & Partial<Record<Exclude<keyof TaskCommentRequest, keyof PinOptions>, never>>;

export type TaskCommentRestRequest =
    | (TaskCommentRequest & {pin?: never})
    | TaskCommentPinRequest;
