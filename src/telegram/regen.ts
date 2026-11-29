// "Regenerate" = run the daily workflow again for the same topic.
// On GitHub Actions: workflow_dispatch via the REST API (GITHUB_TOKEN may trigger workflow_dispatch).
// Locally (no GitHub env): queue the topic as the next one; the next `npm run daily` picks it up.

export const DAILY_WORKFLOW_FILE = "daily.yml";

export async function requestRegen(topicId: string): Promise<"dispatched" | "queued"> {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = process.env.GITHUB_REPOSITORY?.trim();
  if (!token || !repo) return "queued";

  const ref = process.env.GITHUB_REF_NAME?.trim() || "main";
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/${DAILY_WORKFLOW_FILE}/dispatches`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ ref, inputs: { topicId } }),
  });
  if (res.status !== 204) throw new Error(`workflow_dispatch failed: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
  return "dispatched";
}
