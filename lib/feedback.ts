// Reader feedback at the end of a blueprint page. Safe for client components.

export const FEEDBACK_LIMITS = { comment: 1000 };

export type FeedbackState = { status: "idle" | "sent" | "error"; message?: string };
