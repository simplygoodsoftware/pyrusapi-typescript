import {CommentDescription} from "../entities/commentDescription";

export type MultipleTasksChangeRequest = {
    comments: (Omit<CommentDescription, "previous_note_id"> & {previous_note_id?: number})[];
    no_tasks_in_response?: boolean;
};
