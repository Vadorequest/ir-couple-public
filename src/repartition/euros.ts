/** Montant en euros entiers, avec l'espace fine des milliers : « 1 234 € ». */
export function formaterEuros(montant: number): string {
  const arrondi = Math.round(montant);
  const signe = arrondi < 0 ? "−" : "";
  const texte = Math.abs(arrondi)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${signe}${texte} €`;
}

/** Nombre de parts, accordé : « 1,5 part », « 2 parts ». */
export function formaterParts(parts: number): string {
  return `${parts.toLocaleString("fr-FR")} part${Math.abs(parts) >= 2 ? "s" : ""}`;
}
