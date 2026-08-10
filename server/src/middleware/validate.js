import ApiError from '../utils/ApiError.js';

/**
 * Builds an Express middleware that validates one part of the request and
 * REPLACES it with the parsed result, so downstream handlers get coerced,
 * trimmed, defaulted values instead of raw strings.
 *
 * @param {import('zod').ZodTypeAny} schema
 * @param {'body' | 'query' | 'params'} source
 */
export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(ApiError.validation('Request validation failed', details));
    }

    // req.query is a getter on Express 5; assigning to a scratch field keeps
    // this working across both major versions.
    if (source === 'query') {
      req.validatedQuery = result.data;
    } else {
      req[source] = result.data;
    }

    return next();
  };
}

export const validateBody = (schema) => validate(schema, 'body');
export const validateQuery = (schema) => validate(schema, 'query');
export const validateParams = (schema) => validate(schema, 'params');

export default validate;
