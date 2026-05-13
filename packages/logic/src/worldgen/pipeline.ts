export type WorldgenPass<TDraft> = (draft: TDraft) => TDraft;

export function runWorldgenPipeline<TDraft>(
  draft: TDraft,
  passes: readonly WorldgenPass<TDraft>[],
): TDraft {
  return passes.reduce((currentDraft, pass) => pass(currentDraft), draft);
}
