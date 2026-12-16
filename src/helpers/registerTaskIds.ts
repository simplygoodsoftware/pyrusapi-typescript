// Generated from the OpenAPI register filter encoding.
function formatTaskId(value: number): string {
    if (!Number.isInteger(value) || value < -2147483648 || value > 2147483647)
        throw new RangeError("Expected an int32 task ID.");
    return String(value);
}

function listValue(values: readonly number[]): string {
    if (values.length < 2)
        throw new RangeError("Expected at least two task IDs.");
    return values.map(formatTaskId).join(",");
}

export function taskIdLessThan(value: number): string {
    return "lt" + formatTaskId(value);
}

export function taskIdGreaterThan(value: number): string {
    return "gt" + formatTaskId(value);
}

export function taskIdEqualTo(value: number): string {
    return formatTaskId(value);
}

export function taskIdBetween(start: number, end: number): string {
    return "gt" + formatTaskId(start) + "," + "lt" + formatTaskId(end);
}

export function taskIdIsIn(values: readonly number[]): string {
    return listValue(values);
}
