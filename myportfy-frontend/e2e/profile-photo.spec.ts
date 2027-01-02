import { test, expect } from '@playwright/test';
import { PNG } from 'pngjs';
import { applySession, createConfirmedUser } from './helpers';

/**
 * PNG válido gerado na hora (64x64, cor sólida). O clássico 1x1 em
 * base64 é tolerado pelo navegador, mas o ImageIO do back rejeita o
 * CRC dos dados — upload real precisa de arquivo íntegro.
 */
function solidPng(red: number, green: number, blue: number): Buffer {
  const png = new PNG({ width: 64, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = red;
    png.data[i + 1] = green;
    png.data[i + 2] = blue;
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

/**
 * Trocar a foto de perfil duas vezes e remover: a jornada completa
 * que dispara a exclusão da imagem anterior no provedor (#282). O
 * stub E2E não persiste bytes, então a prova da exclusão é o teste
 * de integração; aqui a UI precisa concluir sem erro nas duas trocas
 * e na remoção.
 */
test.describe('foto de perfil', () => {
  test('trocar duas vezes e remover @smoke', async ({ page }) => {
    const user = await createConfirmedUser('foto');
    await applySession(page, user);
    await page.goto('/profile');
    await expect(
      page.getByRole('button', { name: /trocar foto de perfil/i }),
    ).toBeVisible();

    const uploads = [
      { name: 'foto-um.png', buffer: solidPng(92, 235, 174) },
      { name: 'foto-dois.png', buffer: solidPng(16, 21, 34) },
    ];
    for (const upload of uploads) {
      await page
        .getByLabel(/escolher nova foto de perfil/i)
        .setInputFiles({ ...upload, mimeType: 'image/png' });
      // A foto escolhida abre o editor antes do preview (#1041):
      // sem edição, o "Avançar" entrega o arquivo original.
      const attachEditor = page.getByRole('dialog', {
        name: 'Editar fotos',
      });
      await attachEditor.getByRole('button', { name: 'Avançar' }).click();
      await expect(attachEditor).toBeHidden();
      await expect(
        page.getByAltText(/pré-visualização da nova foto/i),
      ).toBeVisible();
      const uploaded = page.waitForResponse(
        (response) =>
          response.url().includes('/users/picture') &&
          response.request().method() === 'POST',
      );
      await page.getByRole('button', { name: /usar esta foto/i }).click();
      expect((await uploaded).status()).toBe(201);
      // O toast da primeira troca pode ainda estar na tela na segunda.
      await expect(
        page.getByText(/foto de perfil atualizada/i).last(),
      ).toBeVisible();
    }

    await page.reload();
    await expect(page.getByAltText('Foto de perfil')).toBeVisible();

    const removed = page.waitForResponse(
      (response) =>
        response.url().includes('/users/delete-profile-picture') &&
        response.request().method() === 'DELETE',
    );
    await page.getByRole('button', { name: /remover foto/i }).click();
    expect((await removed).status()).toBe(204);
    await expect(
      page.getByRole('button', { name: /remover foto/i }),
    ).toHaveCount(0);
  });

  test('escolher avatar da biblioteca no painel e voltar ao padrão (#1166)', async ({
    page,
  }) => {
    const user = await createConfirmedUser('avatar');
    await applySession(page, user);
    await page.goto('/profile');

    // Sem foto nem escolha, o cabeçalho mostra a bolinha padrão.
    const avatar = page.getByAltText('Foto de perfil');
    await expect(avatar).toHaveAttribute('src', /padrao-b/);

    await page.getByRole('button', { name: /trocar foto de perfil/i }).click();
    const panel = page.getByRole('dialog', {
      name: /trocar foto de perfil/i,
    });
    await expect(panel).toBeVisible();
    await expect(
      panel.getByRole('button', { name: /enviar foto/i }),
    ).toBeVisible();
    await expect(
      panel.getByText('Avatares: Personas by Draftbit'),
    ).toBeVisible();

    const saved = page.waitForResponse(
      (response) =>
        response.url().includes('/users/me') &&
        response.request().method() === 'PUT',
    );
    await panel.getByRole('radio', { name: 'Avatar 3', exact: true }).click();
    expect((await saved).status()).toBe(200);
    await expect(page.getByText(/avatar atualizado/i)).toBeVisible();
    await expect(panel).toBeHidden();
    await expect(avatar).toHaveAttribute('src', /n1/);

    // Reabrir mostra a escolha marcada; o padrão limpa a escolha.
    await page.getByRole('button', { name: /trocar foto de perfil/i }).click();
    await expect(
      panel.getByRole('radio', { name: 'Avatar 3', exact: true }),
    ).toHaveAttribute('aria-checked', 'true');
    await panel.getByRole('radio', { name: 'Avatar padrão' }).click();
    await expect(page.getByText(/avatar atualizado/i).last()).toBeVisible();
    await expect(avatar).toHaveAttribute('src', /padrao-b/);
  });
});
