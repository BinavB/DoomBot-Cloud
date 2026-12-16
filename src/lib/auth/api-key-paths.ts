export const apiKeyPrefix = "doom_";

const apiKeyPathPatterns = [
  /^\/api\/briefing$/,
  /^\/api\/todos$/,
  /^\/api\/suggestions$/,
  /^\/api\/chat$/,
  /^\/api\/conversations$/,
  /^\/api\/bots$/,
  /^\/api\/bots\/\d+\/tasks$/,
  /^\/api\/bots\/\d+\/routine\/run$/,
];

export function readBearerKey(header: string | null): string | null {
  const match = /^Bearer\s+(\S+)$/i.exec(header ?? "");
  return match !== null && match[1].startsWith(apiKeyPrefix) ? match[1] : null;
}

export function acceptsApiKey(pathname: string): boolean {
  return apiKeyPathPatterns.some((pattern) => pattern.test(pathname));
}
