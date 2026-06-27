/*
 * Copyright 2021-2025 Avaiga Private Limited
 *
 * Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with
 * the License. You may obtain a copy of the License at
 *
 *        http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on
 * an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the
 * specific language governing permissions and limitations under the License.
 */

import { render, waitFor, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import { useDispatch } from "taipy-gui";
import JobSelector from "./JobSelector";

// guiMock.js returns a new jest.fn() on every useDispatch() call, which causes
// infinite re-render loops when dispatch is in a useEffect dependency array.
// Override it here to always return the same stable reference.
const stableDispatch = jest.fn();
beforeEach(() => {
    (useDispatch as jest.Mock).mockReturnValue(stableDispatch);
    stableDispatch.mockClear();
});

// job tuple: [id, name, [], submitted_id, submitted_label, submission_id, creation_date, status, not_deletable, not_readable, not_editable]
// status values from StatusChip: 1=SUBMITTED, 2=BLOCKED, 3=PENDING, 4=RUNNING, 5=CANCELED, 6=FAILED, 7=COMPLETED, 8=SKIPPED, 9=ABANDONED
const makeJob = (
    id: string,
    name: string,
    submittedId: string,
    submittedLabel: string,
    submissionId: string,
    creationDate: string,
    status: number,
): [string, string, [], string, string, string, string, number, string, string, string] =>
    [id, name, [], submittedId, submittedLabel, submissionId, creationDate, status, "false", "false", "false"];

const jobs = [
    makeJob("job-1", "Job Alpha", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 7), // COMPLETED
    makeJob("job-2", "Job Beta",  "sc-2", "Scenario B", "sub-2", "2024-01-12T08:00:00", 6), // FAILED
    makeJob("job-3", "Job Gamma", "sc-3", "Scenario C", "sub-3", "2024-01-11T09:00:00", 5), // CANCELED
];

const baseProps = {
    onJobAction: "onJobAction",
    height: "50vh",
    updateVars: "",
    showId: true,
    showDate: true,
    showCancel: true,
    showDelete: true,
    jobs: [] as any,
};

describe("JobSelector Component", () => {
    it("renders without jobs", () => {
        const { container } = render(<JobSelector {...baseProps} />);
        expect(container.querySelector("table")).toBeInTheDocument();
    });

    it("renders with jobs", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => expect(screen.getByText("Job Alpha")).toBeInTheDocument());
        expect(screen.getByText("Job Beta")).toBeInTheDocument();
        expect(screen.getByText("Job Gamma")).toBeInTheDocument();
    });

    it("renders sortable column headers", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} showDate />);
        const sortLabels = document.querySelectorAll(".MuiTableSortLabel-root");
        expect(sortLabels.length).toBeGreaterThan(0);
    });

    it("renders sortable column headers with sort labels", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        const sortLabels = document.querySelectorAll(".MuiTableSortLabel-root");
        expect(sortLabels.length).toBeGreaterThan(0);
    });

    it("activates aria-sort on column header after clicking", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));

        const sortLabels = document.querySelectorAll(".MuiTableSortLabel-root");
        expect(sortLabels.length).toBeGreaterThan(0);
        await userEvent.click(sortLabels[0]);

        // After one click the TableCell should have aria-sort set (MUI sets this via sortDirection prop)
        await waitFor(() =>
            expect(document.querySelector('[aria-sort="ascending"]')).toBeInTheDocument()
        );
    });

    it("toggles aria-sort direction on second column header click", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));

        const sortLabels = document.querySelectorAll(".MuiTableSortLabel-root");
        // First click → asc
        await userEvent.click(sortLabels[0]);
        await waitFor(() =>
            expect(document.querySelector('[aria-sort="ascending"]')).toBeInTheDocument()
        );
        // Second click → desc
        await userEvent.click(sortLabels[0]);
        await waitFor(() =>
            expect(document.querySelector('[aria-sort="descending"]')).toBeInTheDocument()
        );
    });

    it("applies default_sort desc: sets aria-sort=descending on the column header", async () => {
        // column 6 = creation_date; the TableCell receives sortDirection="desc" which becomes aria-sort="descending"
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                showDate
                defaultSort='{"column": 6, "order": "desc"}'
            />
        );
        await waitFor(() =>
            expect(document.querySelector('[aria-sort="descending"]')).toBeInTheDocument()
        );
    });

    it("applies default_sort asc: sets aria-sort=ascending on the column header", async () => {
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                showDate
                defaultSort='{"column": 6, "order": "asc"}'
            />
        );
        await waitFor(() =>
            expect(document.querySelector('[aria-sort="ascending"]')).toBeInTheDocument()
        );
    });

    it("applies default_filters prop to hide completed jobs", async () => {
        // data: 7 = status, operator: isnot, value: completed
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                defaultFilters='[{"data": 7, "operator": "isnot", "value": "completed"}]'
            />
        );
        // Job Alpha is COMPLETED — should be filtered out
        await waitFor(() => expect(screen.queryByText("Job Alpha")).not.toBeInTheDocument());
        expect(screen.getByText("Job Beta")).toBeInTheDocument();
        expect(screen.getByText("Job Gamma")).toBeInTheDocument();
    });

    it("shows filter count badge when default_filters are applied", async () => {
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                defaultFilters='[{"data": 7, "operator": "is", "value": "failed"}]'
            />
        );
        await waitFor(() => expect(screen.getByText("1 filter")).toBeInTheDocument());
    });

    it("gracefully ignores invalid default_sort JSON", async () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        render(<JobSelector {...baseProps} jobs={jobs as any} defaultSort="not-json" />);
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining("default_sort"),
            expect.anything(),
        );
        warnSpy.mockRestore();
    });

    it("gracefully ignores invalid default_filters JSON", async () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        render(<JobSelector {...baseProps} jobs={jobs as any} defaultFilters="{bad}" />);
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(warnSpy).toHaveBeenCalledWith(
            expect.stringContaining("default_filters"),
            expect.anything(),
        );
        warnSpy.mockRestore();
    });

    // --- Row interactions ---
    // Note: <TableRow role="checkbox"> makes getAllByRole("checkbox") include <tr> elements.
    // Order: [0]=select-all input, [1]=first data <tr>, [2]=first row's <input>, [3]=second <tr>, ...
    // MUI Tooltip title ≠ HTML title attr — use data-testid of the icon inside the button instead.

    it("checks a job row via checkbox click and shows selected count", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // checkboxes[2] = the <input type="checkbox"> inside the first data row
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[2]);
        await waitFor(() =>
            expect(screen.getByText("1 selected")).toBeInTheDocument()
        );
    });

    it("selects all jobs via select-all checkbox", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // checkboxes[0] = the select-all <input> in the header
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[0]);
        await waitFor(() =>
            expect(screen.getByText("3 selected")).toBeInTheDocument()
        );
    });

    it("deselects all when select-all clicked twice", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[0]);
        await waitFor(() => screen.getByText("3 selected"));
        await userEvent.click(checkboxes[0]);
        await waitFor(() =>
            expect(screen.queryByText("3 selected")).not.toBeInTheDocument()
        );
    });

    it("shows cancel icon in toolbar when cancelable jobs are checked", async () => {
        // status 0 = SUBMITTED — cancelable; toolbar cancel button appears when checked
        const cancelableJobs = [
            makeJob("job-c1", "Job Sub1", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 0),
        ];
        render(<JobSelector {...baseProps} jobs={cancelableJobs as any} showCancel showDelete />);
        await waitFor(() => screen.getByText("Job Sub1"));
        // checkboxes[2] = actual checkbox input for the first row
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[2]);
        // After checking, "1 selected" appears and the cancel toolbar icon shows
        await waitFor(() => screen.getByText("1 selected"));
        expect(screen.getAllByTestId("StopCircleOutlinedIcon").length).toBeGreaterThan(0);
    });

    it("shows delete icon in toolbar when deletable jobs are checked", async () => {
        // status 7 = COMPLETED — deletable; toolbar delete button appears when checked
        render(<JobSelector {...baseProps} jobs={jobs as any} showCancel showDelete />);
        await waitFor(() => screen.getByText("Job Alpha"));
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[2]);
        await waitFor(() => screen.getByText("1 selected"));
        expect(screen.getAllByTestId("DeleteOutlinedIcon").length).toBeGreaterThan(0);
    });

    it("shows cancel icon on SUBMITTED row", async () => {
        // status 0 = SUBMITTED; status 2 = BLOCKED; status 3 = PENDING — all show cancel
        const submittedJob = [
            makeJob("job-s1", "Job Pending", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 0),
        ];
        render(<JobSelector {...baseProps} jobs={submittedJob as any} showCancel />);
        await waitFor(() => screen.getByText("Job Pending"));
        expect(screen.getByTestId("StopCircleOutlinedIcon")).toBeInTheDocument();
    });

    it("shows delete icon on COMPLETED row", async () => {
        const completedJob = [
            makeJob("job-d1", "Job Done", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 7),
        ];
        render(<JobSelector {...baseProps} jobs={completedJob as any} showDelete />);
        await waitFor(() => screen.getByText("Job Done"));
        expect(screen.getByTestId("DeleteOutlinedIcon")).toBeInTheDocument();
    });

    it("shows submission id column when showSubmissionId is true", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} showSubmissionId />);
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(screen.getByText("sub-1")).toBeInTheDocument();
    });

    it("shows submitted label column when showSubmittedLabel is true", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} showSubmittedLabel />);
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(screen.getByText("Scenario A")).toBeInTheDocument();
    });

    it("shows submitted id column when showSubmittedId is true (only)", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} showSubmittedId showSubmittedLabel={false} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(screen.getByText("sc-1")).toBeInTheDocument();
    });

    it("opens filter popover when filter icon is clicked", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // FilterList icon is rendered inside the filter IconButton
        const filterIcon = screen.getByTestId("FilterListIcon");
        await userEvent.click(filterIcon);
        await waitFor(() =>
            expect(screen.getAllByText("Column").length).toBeGreaterThan(0)
        );
    });

    it("selects a row via row click and dispatches update", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // checkboxes[1] is the first data <tr role="checkbox"> — clicking it fires handleSelection
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[1]);
        // handleSelection dispatches a send update action
        await waitFor(() => expect(stableDispatch).toHaveBeenCalled());
    });

    it("closes filter popover when Apply is clicked", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));

        await userEvent.click(screen.getByTestId("FilterListIcon"));
        await waitFor(() => screen.getAllByText("Column"));

        const applyBtn = screen.getByRole("button", { name: /apply/i });
        await userEvent.click(applyBtn);
        await waitFor(() =>
            expect(screen.queryByRole("button", { name: /apply/i })).not.toBeInTheDocument()
        );
        expect(screen.getByText("Job Alpha")).toBeInTheDocument();
    });

    it("props.value prop is accepted without error", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} value='["job-1"]' />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // All jobs still render (value selects, not filters)
        expect(screen.getByText("Job Beta")).toBeInTheDocument();
    });

    it("unchecks a job when its checkbox is clicked again", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[2]); // check
        await waitFor(() => screen.getByText("1 selected"));
        await userEvent.click(checkboxes[2]); // uncheck — covers splice branch (601-602)
        await waitFor(() =>
            expect(screen.queryByText("1 selected")).not.toBeInTheDocument()
        );
    });

    it("deselects a row when it is clicked a second time", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // checkboxes[1] = first <tr role="checkbox"> → fires handleSelection
        const checkboxes = screen.getAllByRole("checkbox");
        await userEvent.click(checkboxes[1]); // select — dispatch call 1
        await userEvent.click(checkboxes[1]); // deselect — covers splice branch (617-618), dispatch call 2
        await waitFor(() => expect(stableDispatch).toHaveBeenCalledTimes(2));
    });

    it("dispatches cancel action when cancel icon is clicked in a SUBMITTED row", async () => {
        // status 0 = SUBMITTED → shows cancel icon in row (lines 644-656)
        const submittedJob = [makeJob("job-s2", "Job Sub2", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 0)];
        render(<JobSelector {...baseProps} jobs={submittedJob as any} showCancel />);
        await waitFor(() => screen.getByText("Job Sub2"));
        await userEvent.click(screen.getByTestId("StopCircleOutlinedIcon"));
        expect(stableDispatch).toHaveBeenCalled();
    });

    it("dispatches delete action when delete icon is clicked in a COMPLETED row", async () => {
        // status 7 = COMPLETED → shows delete icon in row (lines 663-675)
        const completedJob = [makeJob("job-d2", "Job Done2", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 7)];
        render(<JobSelector {...baseProps} jobs={completedJob as any} showDelete />);
        await waitFor(() => screen.getByText("Job Done2"));
        await userEvent.click(screen.getByTestId("DeleteOutlinedIcon"));
        expect(stableDispatch).toHaveBeenCalled();
    });

    it("dispatches request when details icon is clicked (handleShowDetails)", async () => {
        // DescriptionOutlinedIcon is always shown per row (lines 690-706)
        render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        const detailIcons = screen.getAllByTestId("DescriptionOutlinedIcon");
        await userEvent.click(detailIcons[0]);
        expect(stableDispatch).toHaveBeenCalled();
    });

    it("shows the details dialog when details prop matches the clicked row id", async () => {
        // Covers lines 781-783 (details effect) and 886-902 (dialog JSX)
        const { rerender } = render(<JobSelector {...baseProps} jobs={jobs as any} />);
        await waitFor(() => screen.getByText("Job Alpha"));
        // Click details icon on first row (sets detailId.current = "job-1")
        await userEvent.click(screen.getAllByTestId("DescriptionOutlinedIcon")[0]);
        // Rerender with details that match → dialog opens
        // JobDetail format: [id, name, entityId, entityName, submissionId, creationDate, status, notDeletable, executionTime, stacktrace[]]
        rerender(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                details={["job-1", "Job Alpha", "sc-1", "Scenario A", "sub-1", "2024-01-10T10:00:00", 7, "false", "", []] as any}
            />
        );
        await waitFor(() => expect(screen.getByRole("dialog")).toBeInTheDocument());
    });

    it("applies default_sort by status column (822-824)", async () => {
        // column 7 = status; sorting by status triggers the localeCompare branch
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                defaultSort='{"column": 7, "order": "asc"}'
            />
        );
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(document.querySelector('[aria-sort="ascending"]')).toBeInTheDocument();
    });

    it("dispatches update when selected jobs are filtered out after jobs prop change", async () => {
        // Covers lines 837-849: selected job no longer in jobIds → dispatch
        const { rerender } = render(
            <JobSelector {...baseProps} jobs={jobs as any} value='["job-1"]' />
        );
        await waitFor(() => screen.getByText("Job Alpha"));
        stableDispatch.mockClear();
        // Rerender without job-1 — filter effect fires, job-1 not in new jobIds, dispatch called
        rerender(
            <JobSelector
                {...baseProps}
                jobs={[jobs[1], jobs[2]] as any}
                value='["job-1"]'
            />
        );
        await waitFor(() => expect(stableDispatch).toHaveBeenCalled());
    });

    it("sets selection from defaultValue prop (858-864)", async () => {
        // defaultValue is used when value prop is absent; covers lines 858-864
        render(<JobSelector {...baseProps} jobs={jobs as any} defaultValue='["job-2"]' />);
        await waitFor(() => screen.getByText("Job Beta"));
        expect(screen.getByText("Job Alpha")).toBeInTheDocument();
    });

    it("dispatches request when coreChanged.jobs is true (869-871)", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} coreChanged={{ jobs: true } as any} />);
        await waitFor(() => expect(stableDispatch).toHaveBeenCalled());
    });

    it("dispatches request when authChanged becomes true (876-878)", async () => {
        render(<JobSelector {...baseProps} jobs={jobs as any} authChanged={true as any} />);
        await waitFor(() => expect(stableDispatch).toHaveBeenCalled());
    });

    it("filters by submitted_id column value (798-807)", async () => {
        // data: 3 = JobProps.submitted_id; filters by submitted_id+submitted_label
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                defaultFilters='[{"data": 3, "operator": "is", "value": "sc-1"}]'
            />
        );
        // Only job-1 has submitted_id "sc-1"
        await waitFor(() => expect(screen.queryByText("Job Beta")).not.toBeInTheDocument());
        expect(screen.getByText("Job Alpha")).toBeInTheDocument();
    });

    it("filters by creation_date column value (803-804)", async () => {
        // data: 6 = JobProps.creation_date; filters by formatted date string
        render(
            <JobSelector
                {...baseProps}
                jobs={jobs as any}
                defaultFilters='[{"data": 6, "operator": "is", "value": "2024"}]'
            />
        );
        // All jobs have "2024" in their dates — all should show
        await waitFor(() => screen.getByText("Job Alpha"));
        expect(screen.getByText("Job Beta")).toBeInTheDocument();
    });
});
