/** The first value of a page's search parameter. */
export function firstOf(query: Record<string, string | string[] | undefined>, name: string): string | undefined {
  const value = query[name];
  return Array.isArray(value) ? value[0] : value;
}

/** A path segment as typed; a stray "%" gives an empty one, which is no username either. */
export function safeDecode(text: string): string {
  try {
    return decodeURIComponent(text);
  } catch {
    return '';
  }
}

/** Headings for pages that could not be made, by the problem's code. */
export const PROBLEM_TITLES: Record<string, string> = {
  invalid_username: 'That is not a GitHub username',
  invalid_year: 'That year is out of range',
  same_person: 'Nobody can fight themselves',
  not_found: 'Nobody by that name',
  rate_limited: 'GitHub needs a breather',
  missing_token: 'This server is not set up yet',
  github_error: 'GitHub did not answer',
};

export const BAD_USERNAME = 'GitHub usernames have letters, numbers and single hyphens, up to 39 characters.';
