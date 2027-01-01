import { test, expect } from '@playwright/test';

import {
  API_URL,
  addPhotoToPost,
  applySession,
  createConfirmedUser,
  createPostViaApi,
  type E2eUser,
} from './helpers';

async function commentViaApi(
  user: E2eUser,
  postId: string,
  content: string,
  parentPublicId?: string,
): Promise<string> {
  const response = await fetch(`${API_URL}/posts/${postId}/comments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: user.cookieHeader,
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(
      parentPublicId ? { content, parentPublicId } : { content },
    ),
  });
  expect(response.ok).toBeTruthy();
  const body = (await response.json()) as { publicId: string };
  return body.publicId;
}

/**
 * Jornada da #651: a resposta exibe a linha "Respondendo a
 * @usuario" e o clique rola até o comentário respondido e o destaca
 * (mesmo destaque do deep link de notificação).
 */
test.describe('linha de contexto da resposta (#651)', () => {
  test('clicar em "Respondendo a" destaca o comentário respondido @smoke', async ({
    page,
  }) => {
    const author = await createConfirmedUser('autor');
    const visitor = await createConfirmedUser('visitante');
    const postId = await createPostViaApi(author, {
      title: `Post do contexto ${author.username}`,
      content: 'Post para a jornada da linha de contexto.',
    });
    // Com foto: o detalhe desta jornada é o com foto (no PC, o
    // modal de duas colunas da #1109).
    await addPhotoToPost(author, postId);
    const rootId = await commentViaApi(visitor, postId, 'Comentário raiz');
    const replyId = await commentViaApi(
      author,
      postId,
      'Resposta do autor',
      rootId,
    );
    const secondReplyId = await commentViaApi(
      visitor,
      postId,
      'Resposta da resposta',
      replyId,
    );

    await applySession(page, visitor);
    await page.goto(`/post/${postId}`);
    // Escopo no diálogo da publicação (#1161): o feed continua
    // montado atrás do modal e o cartão do mesmo post exibe, na
    // prévia do comentário em destaque, um botão "Responder (N)"
    // com o mesmo nome acessível do controle do fio. Sem o escopo,
    // o .first() resolvia para esse botão de trás, coberto pelo
    // modal: visível, mas sem receber o clique, que repetia até
    // estourar o tempo do teste.
    const postDialog = page.getByRole('dialog', { name: /publicação/i });
    // Espera o fio montar: os comentários chegam pela API e o
    // controle "Responder (N)" só existe depois que a raiz renderiza.
    // Clicar nele também expande o fio (#730).
    const threadToggle = postDialog
      .getByRole('button', {
        name: /^Responder/,
      })
      .first();
    await expect(threadToggle).toBeVisible({ timeout: 20_000 });
    await threadToggle.click();
    // Pelo id exato: o contêiner da raiz também contém o texto das
    // respostas do fio, e casar por texto resolve para 2 elementos.
    const secondReply = page.locator(`[data-comment-id="${secondReplyId}"]`);
    await expect(secondReply).toBeVisible({ timeout: 15_000 });
    // A linha de contexto substitui a menção solta no texto.
    await expect(secondReply.getByText(/^Respondendo a @/)).toBeVisible();

    await secondReply
      .getByRole('button', {
        name: `Ir para o comentário de @${author.username}`,
      })
      .click();
    const target = page.locator(`[data-comment-id="${replyId}"]`);
    await expect(target).toBeInViewport();
    await expect(target).toHaveCSS('background-color', 'rgb(228, 251, 241)', {
      timeout: 10_000,
    });
  });
});
