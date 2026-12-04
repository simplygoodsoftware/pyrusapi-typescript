import {afterEach, describe, expect, it, vi} from "vitest";
import {PyrusApiClient} from "../../index";
import type {Bot, CreateBotRequest, UpdateBotRequest} from "../../index";

const apiUrl = "https://api.example.com/v4";
const client = () =>
    new PyrusApiClient("test-token", {apiUrl, authUrl: apiUrl});

const aiBot: Pick<
    Bot,
    | "id"
    | "name"
    | "type"
    | "prompt"
    | "execution_delay_seconds"
    | "allow_write_to_external_channels"
> = {
    id: 123,
    name: "Support assistant",
    type: "ai",
    prompt: "Summarize the request",
    execution_delay_seconds: 15,
    allow_write_to_external_channels: true,
};

function mockResponse(body: object) {
    return vi.spyOn(globalThis, "fetch").mockResolvedValue(
        new Response(JSON.stringify(body), {
            headers: {"Content-Type": "application/json"},
        }),
    );
}

afterEach(() => vi.restoreAllMocks());

describe("Bot API", () => {
    it("sends AI settings on creation and reads them from the response", async () => {
        const request: CreateBotRequest = {
            name: aiBot.name,
            type: "ai",
            prompt: aiBot.prompt,
            execution_delay_seconds: aiBot.execution_delay_seconds,
            allow_write_to_external_channels:
                aiBot.allow_write_to_external_channels,
        };
        const fetchMock = mockResponse(aiBot);

        expect(await client().bot.create(request)).toEqual(aiBot);
        expect(fetchMock).toHaveBeenCalledWith(
            `${apiUrl}/bots`,
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify(request),
            }),
        );
    });

    it("sends zero delay and false permission on update", async () => {
        const request: UpdateBotRequest = {
            id: aiBot.id,
            execution_delay_seconds: 0,
            allow_write_to_external_channels: false,
        };
        const updatedBot = {...aiBot, ...request};
        const fetchMock = mockResponse(updatedBot);

        expect(await client().bot.update(request)).toEqual(updatedBot);
        expect(fetchMock).toHaveBeenCalledWith(
            `${apiUrl}/bots/${request.id}`,
            expect.objectContaining({
                method: "PUT",
                body: JSON.stringify(request),
            }),
        );
    });

    it("reads AI, script and legacy bots from the same list", async () => {
        const script = {id: 456, name: "Script bot", type: "script"};
        const legacy = {id: 789, name: "Webhook bot"};
        mockResponse({bots: [aiBot, script, legacy]});

        expect((await client().bot.getAll()).bots).toEqual([
            aiBot,
            script,
            legacy,
        ]);
    });
});
