/** A bearer token must explicitly grant the operation's scope. */
export function hasApiScope(scopes: string[], required: "read" | "write"): boolean {
  return scopes.includes("*") || scopes.includes(required);
}

export function requiredApiScope(method: string): "read" | "write" {
  return method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD" ? "read" : "write";
}
