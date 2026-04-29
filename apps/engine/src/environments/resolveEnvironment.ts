export const ENGINE_ENVIRONMENTS = ['production', 'sandbox', 'studio'] as const;

export type EngineEnvironment = (typeof ENGINE_ENVIRONMENTS)[number];

function isEngineEnvironment(value: string): value is EngineEnvironment {
  return (ENGINE_ENVIRONMENTS as readonly string[]).includes(value);
}

export function resolveEngineEnvironment(
  search = window.location.search,
): EngineEnvironment {
  const env = new URLSearchParams(search).get('env');

  if (!env) {
    return 'sandbox';
  }

  if (isEngineEnvironment(env)) {
    return env;
  }

  console.warn(
    `[Engine] Unknown env "${env}", falling back to sandbox.`,
  );
  return 'sandbox';
}
