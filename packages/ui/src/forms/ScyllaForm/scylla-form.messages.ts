import { msg } from '@lingui/core/macro';

/** RGAA 11.10: a form of two fields or more says which ones are required, before them. */
export const scyllaFormMessages = {
  allRequired: msg`All fields are required.`,
  requiredExceptOptional: msg`All fields are required, except those marked (optional).`,
  optional: msg`(optional)`,
};
