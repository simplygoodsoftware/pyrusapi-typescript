import {TaskCommentRequest} from "../requests/taskCommentRequest";

export type BotHookResponse = (TaskCommentRequest & {pin?: never}) | void;
