import {TaskCommentRestRequest} from "./taskCommentRestRequest";

export type MultipleTasksChangeItem = {
    task_id: number;
    /** The last known comment ID. Omit it to skip the task version check. */
    previous_note_id?: number;
    comment: TaskCommentRestRequest;
};

export type MultipleTasksChangeRequest = {
    comments: MultipleTasksChangeItem[];
    no_tasks_in_response?: boolean;
};
