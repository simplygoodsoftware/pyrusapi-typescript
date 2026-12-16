import {afterEach, describe, expect, expectTypeOf, it, vi} from "vitest";
import {
    ApiError,
    BpmnTokenEventType,
    BpmnTokenStatus,
    ChannelType,
    ErrorCodeType,
    FormFieldType,
    PyrusApiClient,
    fromJson,
} from "../../index";
import type {
    BotHookRequest,
    BotHookResponse,
    BpmnToken,
    BpmnTransition,
    CommentDescription,
    MultipleTasksChangeItem,
    MultipleTasksChangeRequest,
    TaskCommentPin,
    TaskCommentPinRequest,
    TaskCommentRequest,
    TaskCommentRestRequest,
} from "../../index";

import type {TaskWithComments} from "../entities/TaskWithComments";

const apiUrl = "https://api.example.com/v4";
const client = () =>
    new PyrusApiClient("test-token", {apiUrl, authUrl: apiUrl});

function mockTask(task: object) {
    return vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify({task}), {
            headers: {"Content-Type": "application/json"},
        }),
    );
}

afterEach(() => vi.restoreAllMocks());

it("sends and reads a HeadHunter channel comment", async () => {
    const channel = {type: "head_hunter"};
    const fetchMock = mockTask({id: 123, comments: [{channel}]});
    const response = await client().tasks.addComment(123, {
        text: "Reply",
        channel: {type: ChannelType.HeadHunter},
    });

    expect(fetchMock).toHaveBeenCalledWith(
        `${apiUrl}/tasks/123/comments`,
        expect.objectContaining({
            method: "POST",
            body: JSON.stringify({text: "Reply", channel}),
        }),
    );
    expect(response.task.comments[0].channel?.type).toBe(
        ChannelType.HeadHunter,
    );
});

describe("Task BPMN API", () => {
    it("reads parallel tokens, event dates and consumed/suspended transitions in tasks and bot hooks", async () => {
        const tokens: BpmnToken[] = [
            {
                token_id: 1,
                node_id: 0,
                status: BpmnTokenStatus.Active,
                node_type: "Activity",
                node_name: "Approval",
            },
            {
                token_id: 2,
                node_id: 3,
                status: BpmnTokenStatus.Waiting,
                event_type: BpmnTokenEventType.Timer,
                event_time: new Date("2026-10-21T12:00:00Z"),
            },
        ];
        const transitions: BpmnTransition[] = [
            {token_id: 3},
            {token_id: 4, node_id: 8, status: BpmnTokenStatus.Suspended},
        ];
        const task = {
            id: 123,
            bpmn_version: 0,
            bpmn_suspended: false,
            bpmn_tokens: tokens,
            comments: [{bpmn_transitions: transitions}],
        };
        const fetchMock = mockTask(task);
        const result = (await client().tasks.get({id: 123})).task;
        expect(fetchMock).toHaveBeenCalledWith(
            `${apiUrl}/tasks/123`,
            expect.objectContaining({method: "GET"}),
        );
        expect(result.bpmn_version).toBe(0);
        expect(result.bpmn_suspended).toBe(false);
        expect(result.bpmn_tokens).toEqual(tokens);
        expect(result.bpmn_tokens![1].event_time).toBeInstanceOf(Date);
        expect(result.comments[0].bpmn_transitions).toEqual(transitions);
        const hook = fromJson<BotHookRequest>(
            JSON.stringify({task, event: "comment", task_id: 123}),
        );
        expect(hook.task.bpmn_tokens).toEqual(tokens);
        expect(
            hook.task.comments[0].bpmn_transitions![0].node_id,
        ).toBeUndefined();
    });

    it("accepts ordinary tasks without BPMN data", async () => {
        const task: Partial<TaskWithComments> = {id: 123, comments: []};
        mockTask(task);
        const result = (await client().tasks.get({id: 123})).task;
        expect(result.bpmn_version).toBeUndefined();
        expect(result.bpmn_suspended).toBeUndefined();
        expect(result.bpmn_tokens).toBeUndefined();
    });

    it.each<TaskCommentRequest>([
        {approval_choice: "approved", bpmn_node_id: 0},
        {bpmn_resume_processing: true},
        {
            bpmn_token_moves: [
                {token_id: 0, node_id: 0},
                {token_id: 2, node_id: 3},
            ],
        },
    ])(
        "sends BPMN comment commands with unchanged IDs: %j",
        async (request) => {
            const fetchMock = mockTask({
                id: 123,
                comments: [
                    {
                        bpmn_transitions: [
                            {token_id: 0, node_id: 0, status: "Active"},
                        ],
                    },
                ],
            });
            const result = await client().tasks.addComment(123, request);
            expect(fetchMock).toHaveBeenCalledWith(
                `${apiUrl}/tasks/123/comments`,
                expect.objectContaining({
                    method: "POST",
                    body: JSON.stringify(request),
                }),
            );
            expect(result.task.comments[0].bpmn_transitions![0].node_id).toBe(
                0,
            );
        },
    );
});

describe("Batch task comments", () => {
    it("serializes frozen date fields without changing the request", async () => {
        const date = new Date("2026-12-08T12:34:56.789Z");
        const dateField = Object.freeze({
            id: 1,
            type: FormFieldType.Date,
            value: date,
        });
        const dateTimeField = Object.freeze({
            id: 2,
            type: FormFieldType.DueDateTime,
            value: date,
        });
        const request = {
            comments: [
                {
                    task_id: 123,
                    comment: {field_updates: [dateField, dateTimeField]},
                },
                {task_id: 124, comment: {text: "Update"}},
            ],
        };
        const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
            new Response(JSON.stringify({tasks: []}), {
                headers: {"Content-Type": "application/json"},
            }),
        );

        await client().tasks.commentMultipleTasksInOneTransaction(request);

        const body = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
        expect(body.comments[0].comment.field_updates).toEqual([
            {...dateField, value: "2026-12-08"},
            {...dateTimeField, value: "2026-12-08T12:34:56Z"},
        ]);
        expect(dateField.value).toBe(date);
        expect(dateTimeField.value).toBe(date);
    });

    it("sends the previous comment ID and handles an empty batch response", async () => {
        const request: MultipleTasksChangeRequest = {
            no_tasks_in_response: true,
            comments: [
                {
                    task_id: 123,
                    previous_note_id: 4294967296,
                    comment: {text: "First"},
                },
                {task_id: 124, comment: {text: "Second"}},
            ],
        };
        const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
            new Response("{}", {
                headers: {"Content-Type": "application/json"},
            }),
        );

        const result =
            await client().tasks.commentMultipleTasksInOneTransaction(request);

        expect(fetchMock).toHaveBeenCalledWith(
            `${apiUrl}/tasks/comments`,
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify(request),
            }),
        );
        expect(result.tasks).toBeUndefined();
    });

    it.each([
        [409, "conflict", ErrorCodeType.Conflict],
        [
            400,
            "less_than_two_or_not_unique_tasks",
            ErrorCodeType.LessThanTwoOrNotUniqueTasks,
        ],
    ])(
        "exposes the API error for HTTP %i (%s)",
        async (status, error_code, errorCode) => {
            vi.spyOn(globalThis, "fetch").mockResolvedValue(
                new Response(
                    JSON.stringify({error_code, error: "Batch rejected"}),
                    {status},
                ),
            );

            await expect(
                client().tasks.commentMultipleTasksInOneTransaction({
                    comments: [
                        {task_id: 123, comment: {text: "First"}},
                        {task_id: 124, comment: {text: "Second"}},
                    ],
                }),
            ).rejects.toEqual(
                expect.objectContaining({name: ApiError.name, errorCode}),
            );
        },
    );
});

describe("Task comment pinning", () => {
    it("rejects pin with text before sending a single comment", async () => {
        const request: TaskCommentPinRequest = {
            pin: {comment_id: 4294967296, is_pinned: true},
        };
        Object.assign(request, {text: ""});
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockRejectedValue(new Error("Unexpected fetch"));

        await expect(client().tasks.addComment(123, request)).rejects.toThrow(
            "pin can only be combined with skip_notification and skip_auto_reopen.",
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("rejects a batch before sending any comments when a pin action includes field updates", async () => {
        const pinRequest: TaskCommentPinRequest = {
            pin: {comment_id: 4294967296, is_pinned: false},
        };
        Object.assign(pinRequest, {field_updates: []});
        const fetchMock = vi
            .spyOn(globalThis, "fetch")
            .mockRejectedValue(new Error("Unexpected fetch"));

        await expect(
            client().tasks.commentMultipleTasksInOneTransaction({
                comments: [
                    {task_id: 123, comment: {text: "Reply"}},
                    {task_id: 124, comment: pinRequest},
                ],
            }),
        ).rejects.toThrow(
            "pin can only be combined with skip_notification and skip_auto_reopen.",
        );
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("sends an unpin action with options and omits undefined fields", async () => {
        const pin = {comment_id: 4294967296, is_pinned: false};
        const fetchMock = mockTask({id: 123, comments: [{pin}]});

        const request: TaskCommentPinRequest = {
            pin,
            skip_notification: true,
            skip_auto_reopen: false,
        };
        Object.assign(request, {text: undefined});
        const result = await client().tasks.addComment(123, request);

        expect(fetchMock).toHaveBeenCalledWith(
            `${apiUrl}/tasks/123/comments`,
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({
                    pin,
                    skip_notification: true,
                    skip_auto_reopen: false,
                }),
            }),
        );
        expect(result.task.comments[0].pin).toEqual(pin);
        expect(result.task.comments[0].text).toBeUndefined();
    });

    it("sends pin and unpin actions for distinct tasks and reads the resulting pin state", async () => {
        const firstTaskId = 123;
        const secondTaskId = 124;
        const pin = {comment_id: 4294967296, is_pinned: true};
        const unpin = {comment_id: 4294967297, is_pinned: false};
        const request = {
            comments: [
                {task_id: firstTaskId, comment: {pin}},
                {
                    task_id: secondTaskId,
                    comment: {pin: unpin, skip_auto_reopen: true},
                },
            ],
        };
        const tasks = [
            {
                id: firstTaskId,
                comments: [{id: pin.comment_id, is_pinned: true}, {pin}],
            },
            {
                id: secondTaskId,
                comments: [{id: unpin.comment_id}, {pin: unpin}],
            },
        ];
        const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
            new Response(JSON.stringify({tasks}), {
                headers: {"Content-Type": "application/json"},
            }),
        );

        const result =
            await client().tasks.commentMultipleTasksInOneTransaction(request);

        expect(fetchMock).toHaveBeenCalledWith(
            `${apiUrl}/tasks/comments`,
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify(request),
            }),
        );
        expect(
            result.tasks?.[0].comments.map(({is_pinned}) => is_pinned),
        ).toEqual([true, undefined]);
        expect(result.tasks?.[0].comments[1].pin).toEqual(pin);
        expect(result.tasks?.[1].comments[0].is_pinned).toBeUndefined();
        expect(result.tasks?.[1].comments[1].pin).toEqual(unpin);
    });

    it("accepts typed ordinary webhook responses and only sends pin actions through REST", () => {
        type BatchComment =
            MultipleTasksChangeRequest["comments"][number]["comment"];
        type PinWithText = {pin: TaskCommentPin; text: string};
        type PinWithFields = {
            pin: TaskCommentPin;
            field_updates: TaskCommentRequest["field_updates"];
        };

        expectTypeOf<() => TaskCommentRequest>().toExtend<
            () => BotHookResponse
        >();
        expectTypeOf<
            CommentDescription["comment"]
        >().toEqualTypeOf<TaskCommentRequest>();
        expectTypeOf<TaskCommentPinRequest>().not.toExtend<BotHookResponse>();
        expectTypeOf<TaskCommentPinRequest>().not.toExtend<TaskCommentRequest>();
        expectTypeOf<TaskCommentPinRequest>().toExtend<BatchComment>();
        expectTypeOf<PinWithText>().not.toExtend<BotHookResponse>();
        expectTypeOf<{
            pin: TaskCommentPin;
            skip_notification: boolean;
            skip_auto_reopen: boolean;
        }>().toExtend<TaskCommentRestRequest>();
        expectTypeOf<PinWithText>().not.toExtend<TaskCommentRestRequest>();
        expectTypeOf<PinWithFields>().not.toExtend<BatchComment>();
    });

    it("rejects mixed pin payloads when batch array types are inferred", () => {
        const ordinaryComment: TaskCommentRequest = {text: "Reply"};
        const pinRequest: TaskCommentPinRequest = {
            pin: {comment_id: 4294967296, is_pinned: true},
        };
        const ordinaryItem = {task_id: 123, comment: ordinaryComment};

        const validComments = [
            ordinaryItem,
            {task_id: 124, comment: pinRequest},
        ];
        const commentsWithText = [
            ordinaryItem,
            {task_id: 124, comment: {...pinRequest, text: "Reply"}},
        ];
        const fieldUpdates: NonNullable<TaskCommentRequest["field_updates"]> =
            [];
        const commentsWithFields = [
            ordinaryItem,
            {
                task_id: 124,
                comment: {...pinRequest, field_updates: fieldUpdates},
            },
        ];

        expectTypeOf(validComments).toExtend<MultipleTasksChangeItem[]>();
        expectTypeOf(commentsWithText).not.toExtend<
            MultipleTasksChangeItem[]
        >();
        expectTypeOf(commentsWithFields).not.toExtend<
            MultipleTasksChangeItem[]
        >();
    });
});
