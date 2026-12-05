export const STATUSES = ["todo", "in_progress", "completed"] as const;

export const STATUS_LABEL: Record<(typeof STATUSES)[number], string> = {
  todo: "To Do",
  in_progress: "In Progress",
  completed: "Completed",
};

/** Project icon tile colors: [background, foreground]. */
export const PROJECT_COLORS: Record<string, [string, string]> = {
  violet: ["#c9b8ff", "#3b2a7a"],
  green: ["#8ee6c3", "#0f5a3e"],
  blue: ["#9ec5ff", "#1d3f7a"],
  pink: ["#ffb3d1", "#7a1d45"],
  orange: ["#ffc69e", "#7a3d10"],
  yellow: ["#f8df72", "#6b5500"],
  teal: ["#8fe3e8", "#0d5559"],
  gray: ["#cfd2d6", "#3a3d42"],
};

export const COLOR_NAMES = Object.keys(PROJECT_COLORS);
