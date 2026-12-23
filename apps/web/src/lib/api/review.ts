import { api } from "@tessera/api";
import type { components } from "@tessera/api/schema";
import { passwordHeader } from "@tessera/upload";

export type Review = components["schemas"]["ReviewResponse"];
export type Comment = components["schemas"]["CommentResponse"];
export type Verdict = components["schemas"]["VerdictResponse"];

/** What lets the page read a share, and so what is said about it. */
export interface ReviewAccess {
  code: string;
  password?: string;
  ticket?: string;
}

type Answer = Promise<{ data?: Review; error?: unknown }>;

export function readReview(access: ReviewAccess): Promise<Review> {
  return answered(
    access,
    api.GET("/api/v1/shares/{code}/review", { params: paramsOf(access) })
  );
}

export function addComment(
  access: ReviewAccess,
  body: components["schemas"]["CommentRequest"]
): Promise<Review> {
  return answered(
    access,
    api.POST("/api/v1/shares/{code}/comments", {
      body,
      params: paramsOf(access),
    })
  );
}

export function settleComment(
  access: ReviewAccess,
  id: string,
  resolved: boolean
): Promise<Review> {
  const { header, path } = paramsOf(access);
  return answered(
    access,
    api.PATCH("/api/v1/shares/{code}/comments/{id}", {
      body: { resolved },
      params: { header, path: { ...path, id } },
    })
  );
}

export function removeComment(
  access: ReviewAccess,
  id: string
): Promise<Review> {
  const { header, path } = paramsOf(access);
  return answered(
    access,
    api.DELETE("/api/v1/shares/{code}/comments/{id}", {
      params: { header, path: { ...path, id } },
    })
  );
}

export function giveVerdict(
  access: ReviewAccess,
  body: components["schemas"]["VerdictRequest"]
): Promise<Review> {
  return answered(
    access,
    api.PUT("/api/v1/shares/{code}/verdict", {
      body,
      params: paramsOf(access),
    })
  );
}

function paramsOf({ code, password, ticket }: ReviewAccess) {
  return {
    header: {
      "X-Reviewer-Key": localStorage.getItem(keyName(code)) ?? undefined,
      "X-Share-Password": password ? passwordHeader(password) : undefined,
      "X-Share-Ticket": ticket,
    },
    path: { code },
  };
}

/** The key comes once, with the first thing a visitor says: losing it loses their own words. */
async function answered({ code }: ReviewAccess, answer: Answer) {
  const { data, error } = await answer;
  if (!data) {
    throw error;
  }
  if (data.reviewer_key) {
    localStorage.setItem(keyName(code), data.reviewer_key);
  }
  return data;
}

function keyName(code: string): string {
  return `tessera-reviewer-key:${code}`;
}
