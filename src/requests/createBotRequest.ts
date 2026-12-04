export type CreateBotRequest = {
    name: string;
    hook_url?: string;
    add_supervisors?: number[];
    external_id?: string;
    type?: "webhook" | "ai";
    prompt?: string;
    execution_delay_seconds?: number;
    allow_write_to_external_channels?: boolean;
};
