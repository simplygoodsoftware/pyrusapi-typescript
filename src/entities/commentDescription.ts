import {TaskCommentRestRequest} from "../requests/taskCommentRestRequest";

export type CommentDescription = {
    task_id: number;
    previous_note_id: number;
    comment: TaskCommentRestRequest;
};
