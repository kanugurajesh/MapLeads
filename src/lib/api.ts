import { ZodError } from "zod";

export function ok(data: unknown, init?: ResponseInit) {
  return Response.json(data, init);
}

export function fail(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/** Wrap a route handler so thrown errors become JSON responses. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (err) {
      if (err instanceof ZodError) {
        return fail(err.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "), 400);
      }
      const message = err instanceof Error ? err.message : String(err);
      console.error("[api]", message);
      return fail(message, 500);
    }
  };
}

export function intParam(v: string): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n <= 0) throw new Error("Invalid id");
  return n;
}
