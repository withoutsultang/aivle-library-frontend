import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import api from "../config/api.js";
import BookList from "./BookList.jsx";

vi.mock("../config/api.js", () => ({ default: { get: vi.fn() } }));

function result(title) {
    return { data: { data: {
        content: [{ bookId: 1, title, user: { nickname: "연습" } }],
        totalPages: 2,
    } } };
}

it.each(["success", "error"])("ignores obsolete page response: %s", async (outcome) => {
    let resolveOld, rejectOld;
    const old = new Promise((resolve, reject) => {
        resolveOld = resolve;
        rejectOld = reject;
    });
    api.get.mockReset().mockResolvedValueOnce(result("첫 책"))
        .mockReturnValueOnce(old).mockResolvedValueOnce(result("인기 책"));
    const alert = vi.spyOn(window, "alert").mockImplementation(() => {});
    try {
        render(<MemoryRouter><BookList /></MemoryRouter>);
        await screen.findByText("첫 책");
        fireEvent.click(screen.getByRole("button", { name: /go to page 2/i }));
        fireEvent.click(screen.getByRole("button", { name: "최신순" }));
        fireEvent.click(await screen.findByRole("menuitem", { name: "인기순" }));
        await screen.findByText("인기 책");
        expect(api.get.mock.calls.map(([, { params }]) => [params.sort, params.page]))
            .toEqual([["LATEST", 0], ["LATEST", 1], ["POPULAR", 0]]);
        await act(async () => {
            if (outcome === "success") resolveOld(result("이전 요청 책"));
            else rejectOld(new Error("합성 오류"));
            await old.catch(() => {});
        });
        expect(screen.getByText("인기 책")).toBeInTheDocument();
        expect(alert).not.toHaveBeenCalled();
    } finally {
        alert.mockRestore();
    }
});
