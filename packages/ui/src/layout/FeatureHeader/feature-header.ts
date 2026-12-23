/** The singular or the plural of the locale for this count. */
const formOf = (count: number, label: string, pluralLabel: string, locale: string): string =>
  new Intl.PluralRules(locale).select(count) === 'one' ? label : pluralLabel;

/** The first letter in lower case. An acronym ("API") stays as it is. */
const lowerFirst = (noun: string, locale: string): string =>
  /^\p{Lu}\p{Ll}/u.test(noun)
    ? `${noun.charAt(0).toLocaleLowerCase(locale)}${noun.slice(1)}`
    : noun;

/**
 * The label after a count, in the plural rule of the locale: English says "0 roles", French
 * "0 rôle". A French title has a capital on its first word only, and the count is that word:
 * "3 projets". English keeps the capital: "3 Projects". An acronym ("API") stays as it is.
 */
export const countedLabel = (
  count: number,
  label: string,
  pluralLabel: string,
  locale: string,
): string => {
  const noun = formOf(count, label, pluralLabel, locale);
  return locale === 'fr' ? lowerFirst(noun, locale) : noun;
};

/** The label after a count inside a sentence: lower case in each language, "Delete 3 secrets?". */
export const countedNoun = (
  count: number,
  label: string,
  pluralLabel: string,
  locale: string,
): string => lowerFirst(formOf(count, label, pluralLabel, locale), locale);
