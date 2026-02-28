export const buildSuggestionList = (names, tokens, limit = 5) => {
  if (!tokens.length || !names.length) {
    return [];
  }
  const tokenSet = new Set(tokens);
  const scored = names
    .map((name) => {
      const nameTokens = name
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((token) => token.length >= 3);
      const nameTokenSet = new Set(nameTokens);
      const intersection = [...tokenSet].filter((token) => nameTokenSet.has(token))
        .length;
      const union = new Set([...tokenSet, ...nameTokenSet]).size || 1;
      const score = intersection / union;
      return { name, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map((item) => item.name);
};

export const normalizeName = (value) =>
  value
    .toString()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export const scoreMatch = (name, tokens) => {
  const tokenSet = new Set(tokens);
  if (!tokenSet.size) {
    return 0;
  }
  const nameTokens = name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3);
  const nameTokenSet = new Set(nameTokens);
  const intersection = [...tokenSet].filter((token) => nameTokenSet.has(token))
    .length;
  const union = new Set([...tokenSet, ...nameTokenSet]).size || 1;
  return intersection / union;
};

export const pickBestMatch = (names, tokens, normalizedQuestion) => {
  const exact = names.find((name) =>
    normalizedQuestion.includes(normalizeName(name))
  );
  if (exact) {
    return exact;
  }
  const partial = names.find((name) => {
    const normalizedName = normalizeName(name);
    return normalizedName.includes(normalizedQuestion) && normalizedQuestion.length >= 3;
  });
  if (partial) {
    return partial;
  }
  const scored = names
    .map((name) => ({ name, score: scoreMatch(name, tokens) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!scored.length) {
    return null;
  }
  const top = scored[0];
  const runnerUp = scored[1];
  if (top.score >= 0.45 && (!runnerUp || top.score - runnerUp.score >= 0.15)) {
    return top.name;
  }
  return null;
};
