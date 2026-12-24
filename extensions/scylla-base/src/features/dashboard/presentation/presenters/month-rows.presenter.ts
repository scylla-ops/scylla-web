/** The run time of a project in a month. */
interface ProjectMinutes {
  seconds: number;
  minutes: number;
}

/**
 * The projects of "Run minutes" in at most `limit` rows, and what the other projects used, so that
 * the rows give the total. `count` is 0 when their number is not known: the server names only the
 * first projects, and no deleted one.
 */
export const monthRows = <T extends ProjectMinutes>(
  projects: readonly T[],
  totalSeconds: number,
  limit: number,
): { rows: readonly T[]; others: { count: number; minutes: number } | null } => {
  const known = projects.reduce((sum, project) => sum + project.seconds, 0);
  const unnamed = totalSeconds - known >= 60;
  const fits = projects.length + (unnamed ? 1 : 0) <= limit;
  const rows = fits ? projects : projects.slice(0, Math.max(0, limit - 1));
  if (fits && !unnamed) return { rows, others: null };
  const shown = rows.reduce((sum, project) => sum + project.minutes, 0);
  return {
    rows,
    others: {
      count: unnamed ? 0 : projects.length - rows.length,
      minutes: Math.max(0, Math.round(totalSeconds / 60) - shown),
    },
  };
};
