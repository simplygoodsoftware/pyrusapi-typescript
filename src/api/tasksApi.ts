import {BaseApi} from "./baseApi";
import {Endpoints} from "../settings/endpoints";
import {ById} from "../helpers/types";
import {TaskResponse} from "../responses/taskResponse";
import {TaskRequest} from "../requests/taskRequest";
import {toJson} from "../helpers/functions";
import {TaskCommentRestRequest} from "../requests/taskCommentRestRequest";
import {MultipleTasksChangeRequest} from "../requests/multipleTasksChangeRequest";
import {MultipleTasksChangeResponse} from "../responses/multipleTasksChangeResponse";

function validatePinComment(comment: unknown): void {
    if (comment === null || typeof comment !== "object") return;

    const fields = Object.keys(comment);
    if (
        fields.includes("pin") &&
        fields.some(
            (field) =>
                field !== "pin" &&
                field !== "skip_notification" &&
                field !== "skip_auto_reopen",
        )
    ) {
        throw new TypeError(
            "pin can only be combined with skip_notification and skip_auto_reopen.",
        );
    }
}

export class TasksApi extends BaseApi {
    protected _moduleSubPath = Endpoints.Tasks;

    public async get({id}: ById) {
        return await this.fetchApi<TaskResponse>(
            (await this.getModulePath()) + `/${id}`,
            "GET",
        );
    }

    /**
     *
     * @param request
     * If "form_id" specified it will be Form task,
     * else - Simple task.
     */
    public async create(request: TaskRequest) {
        return await this.fetchApi<TaskResponse>(
            await this.getModulePath(),
            "POST",
            toJson(request),
        );
    }

    /** Applies comment changes to at least two tasks. Each task ID must be distinct. */
    public async commentMultipleTasksInOneTransaction(
        request: MultipleTasksChangeRequest,
    ) {
        const body = toJson(request);
        const payload = JSON.parse(body) as MultipleTasksChangeRequest | null;
        if (Array.isArray(payload?.comments)) {
            for (const item of payload.comments) {
                validatePinComment(item?.comment);
            }
        }

        return await this.fetchApi<MultipleTasksChangeResponse>(
            (await this.getModulePath()) + Endpoints.TasksComments,
            "POST",
            body,
        );
    }

    public async addComment(id: number, request: TaskCommentRestRequest) {
        const body = toJson(request);
        validatePinComment(JSON.parse(body));

        return await this.fetchApi<TaskResponse>(
            (await this.getModulePath()) + `/${id}` + Endpoints.TasksComments,
            "POST",
            body,
        );
    }
}
