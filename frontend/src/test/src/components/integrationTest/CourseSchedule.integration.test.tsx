
import React from "react";
import {
  screen,
  within,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { rest } from "msw";

import CourseSchedule from "../../../../components/CourseScheduleComponent/CourseSchedule/CourseSchedule";
import { server } from "../../../mocks/server";
import { renderWithProviders } from "../../../utils/renderWithProviders";

const renderSchedule = (data: unknown = []) =>
  renderWithProviders(
    <CourseSchedule
      id="integration-schedule"
      term="Fall"
      year="2026"
      days="MWF"
      data={data}
    />
  );

const getTable = (): HTMLElement => {
  const table = document.getElementById("integration-schedule");

  if (!table) {
    throw new Error("CourseSchedule table not found");
  }

  return table;
};

const getRows = () =>
  within(getTable()).queryAllByRole("row").slice(1);

const getFields = (rowIndex: number) =>
  within(getRows()[rowIndex]).getAllByRole("textbox");

describe("CourseSchedule integration", () => {
  let alertSpy: jest.SpyInstance;

  beforeEach(() => {
    alertSpy = jest
      .spyOn(window, "alert")
      .mockImplementation(() => {});
  });

  afterEach(() => {
    alertSpy.mockRestore();
  });

  test("renders the schedule toolbar and table", () => {
    renderSchedule();

    expect(
      screen.getByRole("button", {
        name: /generate schedule/i,
      })
    ).toBeInTheDocument();

    expect(
      within(getTable()).getByText("Date")
    ).toBeInTheDocument();
  });

  test("adds a new row", async () => {
    const user = userEvent.setup();
    renderSchedule();

    const initialCount = getRows().length;

    await user.click(
      screen.getByRole("button", {
        name: "Add row",
      })
    );

    expect(getRows()).toHaveLength(initialCount + 1);
  });

  test("edits a schedule topic", async () => {
    const user = userEvent.setup();
    renderSchedule();

    const topic = getFields(0)[2];

    await user.type(
      topic,
      "Introduction to Programming"
    );

    expect(topic).toHaveValue(
      "Introduction to Programming"
    );
  });

  test("deletes a row", async () => {
    const user = userEvent.setup();
    renderSchedule();

    await user.click(
      screen.getByRole("button", {
        name: "Add row",
      })
    );

    const count = getRows().length;

    await user.click(
      screen.getAllByRole("button", {
        name: "Delete row",
      })[0]
    );

    expect(getRows()).toHaveLength(count - 1);
  });

  test("clears edited schedule data", async () => {
    const user = userEvent.setup();
    renderSchedule();

    await user.type(
      getFields(0)[2],
      "Temporary topic"
    );

    expect(getFields(0)[2]).toHaveValue(
      "Temporary topic"
    );

    await user.click(
      screen.getByRole("button", {
        name: "Clear Schedule",
      })
    );

    expect(getFields(0)[2]).toHaveValue("");
  });

  test("changes date format selection", async () => {
    const user = userEvent.setup();
    renderSchedule();

    const select = screen.getByRole("combobox", {
      name: /date format/i,
    });

    expect(select).toHaveValue("mm/dd/yyyy");

    await user.selectOptions(select, "mm/dd");

    expect(select).toHaveValue("mm/dd");
  });

  test("enables Thursday formatting options", async () => {
    const user = userEvent.setup();
    renderSchedule();

    const checkbox = screen.getByRole("checkbox", {
      name: /use one-letter days/i,
    });

    expect(checkbox).not.toBeChecked();

    await user.click(checkbox);

    expect(checkbox).toBeChecked();

    expect(
      screen.getByRole("combobox", {
        name: /thursday/i,
      })
    ).toBeInTheDocument();
  });

  test("generates a schedule through the API", async () => {
    const user = userEvent.setup();

    let receivedRequest: unknown;

    server.use(
      rest.post(
        "*/generateSchedule/",
        (req, res, ctx) => {
          receivedRequest = req.body;

          return res(
            ctx.status(200),
            ctx.json({
              schedule: [
                {
                  Date: "09/02/2026",
                  Day: "Wednesday",
                  Description:
                    "Introduction to Programming",
                },
              ],
            })
          );
        }
      )
    );

    renderSchedule();

    await user.click(
      screen.getByRole("button", {
        name: /generate schedule/i,
      })
    );

    await waitFor(() => {
      expect(receivedRequest).toEqual({
        term: "Fall",
        year: "2026",
        days: "MWF",
      });
    });

    await waitFor(() => {
      expect(
        screen.getByDisplayValue(
          "Introduction to Programming"
        )
      ).toBeInTheDocument();
    });
  });

  test("handles an application-level API error", async () => {
    const user = userEvent.setup();

    server.use(
      rest.post(
        "*/generateSchedule/",
        (_req, res, ctx) => {
          return res(
            ctx.status(200),
            ctx.json({
              error: "Invalid course information",
            })
          );
        }
      )
    );

    renderSchedule();

    await user.click(
      screen.getByRole("button", {
        name: /generate schedule/i,
      })
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Schedule can’t be generated: Invalid course information"
      );
    });
  });

  test("handles an invalid API response", async () => {
    const user = userEvent.setup();

    server.use(
      rest.post(
        "*/generateSchedule/",
        (_req, res, ctx) => {
          return res(
            ctx.status(200),
            ctx.json({})
          );
        }
      )
    );

    renderSchedule();

    await user.click(
      screen.getByRole("button", {
        name: /generate schedule/i,
      })
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Schedule can’t be generated: invalid response from server."
      );
    });
  });

  test("handles an HTTP 500 response", async () => {
    const user = userEvent.setup();

    server.use(
      rest.post(
        "*/generateSchedule/",
        (_req, res, ctx) => {
          return res(
            ctx.status(500),
            ctx.json({
              error: "Server unavailable",
            })
          );
        }
      )
    );

    renderSchedule();

    await user.click(
      screen.getByRole("button", {
        name: /generate schedule/i,
      })
    );

    await waitFor(() => {
      expect(alertSpy).toHaveBeenCalledWith(
        "Schedule can’t be generated: Server unavailable"
      );
    });
  });

  test("handles a network failure", async () => {
    const user = userEvent.setup();

    const consoleSpy = jest
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      server.use(
        rest.post(
          "*/generateSchedule/",
          (_req, res) => {
            return res.networkError(
              "Network connection failed"
            );
          }
        )
      );

      renderSchedule();

      await user.click(
        screen.getByRole("button", {
          name: /generate schedule/i,
        })
      );

      await waitFor(() => {
        expect(alertSpy).toHaveBeenCalledWith(
          "Schedule can’t be generated. Please check your term, year, and days, or try again later."
        );
      });
    } finally {
      consoleSpy.mockRestore();
    }
  });

  test("disables generation when required data is missing", () => {
    renderWithProviders(
      <CourseSchedule
        id="integration-schedule"
        term=""
        year=""
        days=""
        data={[]}
      />
    );

    expect(
      screen.getByRole("button", {
        name: /generate schedule/i,
      })
    ).toBeDisabled();

    expect(
      screen.getByText(
        /enter a term, year, and days/i
      )
    ).toBeInTheDocument();
  });
});
