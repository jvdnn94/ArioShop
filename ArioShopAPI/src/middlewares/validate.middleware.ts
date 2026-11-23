import type { Request, Response, NextFunction } from "express";

import type { ZodType } from "zod";

// Validate request body or query
export function validateMW(schema: ZodType, source: "body" | "query" = "body") {
  return (req: Request, res: Response, next: NextFunction): void => {
    const data = source === "query" ? req.query : req.body;

    const result = schema.safeParse(data);

    if (!result.success) {
      res.status(400).json({
        message: "Validation failed",
        errors: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }

    if (source === "body") {
      req.body = result.data;
    } else {
      res.locals.validatedQuery = result.data;
    }

    next();
  };
}
