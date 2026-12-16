import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../errors/app-error.js';

/** Validation des entrées avec Zod (§17.3) : body, params ou query. */
export function validate(schema: ZodType, source: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.') || source,
        message: i.message,
      }));
      // Message principal compréhensible : on privilégie la nationalité (règle métier
      // explicite), puis le premier message personnalisé plutôt que le libellé générique.
      const nationalityIssue = details.find((d) => d.field === 'profileDetails.nationality');
      const customIssue = details.find((d) => d.message && !/^(Required|Invalid input|Expected|Invalid enum)/i.test(d.message));
      next(AppError.validation(nationalityIssue?.message ?? customIssue?.message ?? 'Données invalides', details));
      return;
    }
    // Sanitisé : seules les clés du schéma sont conservées.
    (req as unknown as Record<string, unknown>)[source === 'query' ? 'validatedQuery' : source] =
      result.data;
    if (source === 'body') req.body = result.data;
    next();
  };
}
