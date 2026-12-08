import type { UseMutationResult } from "@tanstack/react-query";

import type { CourseScheduleRow } from "../types/courseScheduleTypes";
import { generatedScheduleItemsToRows } from "../utilities/mapper";

import type {
    GenerateScheduleRequest,
    GenerateScheduleResponse,
} from "../api/courseScheduleApi";

type GenerateScheduleMutation = UseMutationResult<
    GenerateScheduleResponse,
    Error,
    GenerateScheduleRequest
>;

type GenerateScheduleRowsInput = {
    mutation: GenerateScheduleMutation;
    term: string;
    year: string;
    days: string;
    dateParsingYear: number;
    missingScheduleInformation: boolean;
};

type GenerateScheduleRowsResult =
    | {
    ok: true;
    generatedRows: CourseScheduleRow[];
}
    | {
    ok: false;
    error: string;
};

export const generateScheduleRows = async ({
                                               mutation,
                                               term,
                                               year,
                                               days,
                                               dateParsingYear,
                                               missingScheduleInformation,
                                           }: GenerateScheduleRowsInput): Promise<GenerateScheduleRowsResult> => {
    if (missingScheduleInformation) {
        return {
            ok: false,
            error:
                "Please provide valid term, year, and days before generating a schedule.",
        };
    }

    try {
        const scheduleData = await mutation.mutateAsync({
            term,
            year,
            days,
        });

        if (scheduleData.error) {
            return {
                ok: false,
                error: `Schedule can’t be generated: ${scheduleData.error}`,
            };
        }

        if (!Array.isArray(scheduleData.schedule)) {
            return {
                ok: false,
                error: "Schedule can’t be generated: invalid response from server.",
            };
        }

        return {
            ok: true,
            generatedRows: generatedScheduleItemsToRows(
                scheduleData.schedule,
                dateParsingYear
            ),
        };
    } catch (error: unknown) {
        console.error("Error generating schedule", error);

        let apiMessage = "";

        if (error && typeof error === "object") {
            const kyError = error as {
                data?: unknown;
                response?: Response;
            };

            // Prefer the already-parsed response from ky.
            if (
                kyError.data &&
                typeof kyError.data === "object" &&
                "error" in kyError.data &&
                typeof kyError.data.error === "string"
            ) {
                apiMessage = kyError.data.error;
            }

            // Fallback for ky versions that don't populate data.
            if (!apiMessage && kyError.response) {
                try {
                    const body = await kyError.response
                        .clone()
                        .json();

                    if (
                        body &&
                        typeof body === "object" &&
                        "error" in body &&
                        typeof body.error === "string"
                    ) {
                        apiMessage = body.error;
                    }
                } catch {
                    // The response body may already be consumed.
                }
            }
        }

        return {
            ok: false,
            error: apiMessage
                ? `Schedule can’t be generated: ${apiMessage}`
                : "Schedule can’t be generated. Please check your term, year, and days, or try again later.",
        };
    }
};