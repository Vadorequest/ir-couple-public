# IR Couple

Qui doit combien à qui, une fois l'impôt sur le revenu payé ? L'outil lit votre avis d'impôt dans le navigateur et compare trois façons de répartir l'impôt entre vous.

Ce dépôt contient le code source du site [ir-couple.vercel.app](https://ir-couple.vercel.app).

## Héberger votre propre copie

[![Déployer avec Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FVadorequest%2Fir-couple-public&project-name=ir-couple&repository-name=ir-couple)

Il n'y a rien à configurer.

Pour l'essayer sur votre ordinateur :

```bash
pnpm install
pnpm dev
```

## Vérifier le code

- `src/repartition` : barèmes, calcul et lecture des documents.
- `src/parcours` : étapes et mémoire du navigateur.
- `src/app` : écrans.

Vos documents sont lus dans votre navigateur et ne sont pas envoyés. Des montants ne sont transmis au simulateur officiel des impôts que si vous l'acceptez et cliquez sur l'un de ses boutons.

## Participer

Les signalements, les discussions et les pull requests sont les bienvenus. Une proposition retenue peut être intégrée sans que la pull request soit fusionnée. En proposant un changement, vous autorisez sa réutilisation dans ce projet, sous sa licence actuelle ou une autre.

Ne joignez jamais un vrai document fiscal.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE.md) : usage personnel libre, usage commercial interdit.

Les photos de `src/images` ne sont pas couvertes par cette licence. Ne les réutilisez pas en dehors du site.

Le lecteur de PDF vient de [PDF.js](https://github.com/mozilla/pdf.js), sous licence Apache 2.0.
