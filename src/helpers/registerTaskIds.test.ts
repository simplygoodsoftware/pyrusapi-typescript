import {describe, expect, it} from "vitest";
import {
    taskIdBetween,
    taskIdEqualTo,
    taskIdGreaterThan,
    taskIdIsIn,
    taskIdLessThan,
} from "./registerTaskIds";

describe("register task ID filters", () => {
    it("encodes each operator for the id parameter", () => {
        expect(taskIdEqualTo(42)).toBe("42");
        expect(taskIdLessThan(42)).toBe("lt42");
        expect(taskIdGreaterThan(42)).toBe("gt42");
        expect(taskIdBetween(-2147483648, 2147483647)).toBe(
            "gt-2147483648,lt2147483647",
        );
        expect(taskIdIsIn([2, 1, 3])).toBe("2,1,3");
    });

    it.each([NaN, Infinity, 1.5, 2147483648, -2147483649])(
        "rejects a non-int32 operand %s",
        (value) => {
            expect(() => taskIdBetween(1, value)).toThrow(RangeError);
            expect(() => taskIdIsIn([value, 1])).toThrow(RangeError);
        },
    );

    it("requires at least two operands for membership", () => {
        expect(() => taskIdIsIn([])).toThrow(RangeError);
        expect(() => taskIdIsIn([42])).toThrow(RangeError);
    });
});
