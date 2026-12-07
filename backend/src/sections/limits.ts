// The class list rules (Master Brief 4.1).

/** At most this many Students in one section. */
export const MAX_STUDENTS_PER_SECTION = 45;
/** A section's name: 1 to 30 characters (trimmed). */
export const MAX_SECTION_NAME = 30;
/** A section's island name: 1 to 20 characters (trimmed), e.g. "Sampaguita Island". */
export const MAX_ISLAND_NAME = 20;

/** The island a section's Students sail to: the Teacher's island name, or "<section name> Island". */
export const islandOf = (s: { name: string; islandName: string | null }): string => s.islandName?.trim() || `${s.name} Island`;

/** Grades KIDDEX is made for. */
export const MIN_GRADE = 3;
export const MAX_GRADE = 6;
