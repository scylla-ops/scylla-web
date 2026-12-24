const PARAM = 'from';
/** The rule of the server (`sign_up_source` of `SignUpRequest`): it ignores another value. */
const SOURCE = /^[a-z0-9-]{1,64}$/;

/**
 * The origin of a sign-up: the button of the public site that brought the person, from the query
 * of the page (`?from=home-hero`). `undefined` for a wrong value or for two values.
 */
export const signUpSourceOf = (search: string): string | undefined => {
  const [source, ...others] = new URLSearchParams(search).getAll(PARAM);
  return source !== undefined && others.length === 0 && SOURCE.test(source) ? source : undefined;
};

/** The path with the origin in its query, before its fragment. With no origin, the path as it is. */
export const withSignUpSource = (path: string, source: string | undefined): string => {
  if (!source) return path;
  const hash = path.indexOf('#');
  const page = hash < 0 ? path : path.slice(0, hash);
  return `${page}${page.includes('?') ? '&' : '?'}${PARAM}=${source}${path.slice(page.length)}`;
};

/** The query with no origin, a wrong one too. */
export const withoutSignUpSource = (search: string): string => {
  const params = new URLSearchParams(search);
  params.delete(PARAM);
  return params.size > 0 ? `?${params.toString()}` : '';
};
