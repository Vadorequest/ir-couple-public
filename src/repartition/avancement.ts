export type QuestionAvancement = {
  applicable: boolean;
  saisi: boolean;
  valide: boolean;
};

export function tauxAvancement(questions: QuestionAvancement[]): {
  saisie: number;
  validation: number;
  affiche: number;
} {
  if (questions.length === 0) {
    return { saisie: 0, validation: 0, affiche: 0 };
  }
  const saisie = Math.round(
    (questions.filter((question) => !question.applicable || question.saisi).length /
      questions.length) *
      100,
  );
  const validation = Math.round(
    (questions.filter((question) => !question.applicable || question.valide).length /
      questions.length) *
      100,
  );
  return { saisie, validation, affiche: Math.round((saisie + validation) / 2) };
}
