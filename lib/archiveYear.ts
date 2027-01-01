// An archive selection belongs only to its mounted page, never the header.
export function archiveYear(active: string, available: readonly string[], choice = "") {
  return choice && available.includes(choice) ? choice : active;
}
