// Every page has one public address for both languages (the language is not in the URL).
export const localePath = (_locale: string, path = "") => path || "/";

/** canonical link for a page; both languages share it */
export const alternatesFor = (_locale: string, path = "") => ({ canonical: path || "/" });
