# Avatares Personas: fonte e licença

Os avatares da biblioteca de avatares (#1166) vêm do pacote
**Personas by Draftbit**:

- Fonte: https://personas.draftbit.com/ (estilo `personas` do
  DiceBear, https://www.dicebear.com/).
- Licença: **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/).
  Uso comercial livre e modificação permitidos, com atribuição
  visível ao autor. O crédito "Avatares: Personas by Draftbit"
  aparece no rodapé da biblioteca de avatares do produto, que é
  onde a biblioteca é exibida e escolhida.

O que mora neste repositório:

- `personas/*.svg`: os 24 avatares prontos da biblioteca (f1..f8,
  m1..m8, n1..n8), gerados a partir do pacote e salvos como
  arquivos locais. Nada é buscado de API externa em produção.
- As peças do montador ("Montar meu avatar") ficam em
  `src/shared/lib/avatarPieces.ts`: fragmentos SVG das peças do
  mesmo pacote (pele, cabelo, olhos, boca, barba e roupa), com a
  composição feita no cliente em `src/shared/lib/avatarBuilder.ts`.

O avatar padrão `padrao-b.svg` / `padrao-b-dark.svg` (a bolinha)
é desenho próprio do produto e não faz parte do pacote.
