import { Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';

import { ToastProvider } from '../../../../shared/ui/toast';
import { renderWithProviders } from '../../../../test/render';
import {
  getMyPortfolio,
  getMyPosts,
  getPortfolioByUsername,
  saveMyPortfolio,
  uploadPortfolioCardImage,
  uploadPortfolioLogo,
  uploadPortfolioPhoto,
} from '../../api/portfolio';
import type { Portfolio } from '../../types';
import { GenericTemplate } from '.';

export const mockedGetMine = vi.mocked(getMyPortfolio);
export const mockedGetMyPosts = vi.mocked(getMyPosts);
export const mockedGetByUsername = vi.mocked(getPortfolioByUsername);
export const mockedSave = vi.mocked(saveMyPortfolio);
export const mockedUploadPhoto = vi.mocked(uploadPortfolioPhoto);
export const mockedUploadLogo = vi.mocked(uploadPortfolioLogo);
export const mockedUploadCardImage = vi.mocked(uploadPortfolioCardImage);

export const portfolio: Portfolio = {
  publicId: 'portfolio-1',
  username: 'maria',
  displayName: 'Maria Silva',
  headline: 'Olá, eu sou a Maria — crio sites criativos.',
  bio: 'Bio da Maria.',
  photoUrl: null,
  accentColor: '#5CEBAE',
  headingFont: 'Montserrat',
  bodyFont: 'Open Sans',
  sections: [
    {
      id: 1,
      type: 'HERO',
      title: 'Início',
      text: 'Oi!',
      visible: true,
      sortOrder: 0,
      items: [],
    },
    {
      id: 2,
      type: 'PROJECTS',
      title: 'Projetos em destaque',
      text: null,
      visible: true,
      sortOrder: 1,
      items: [
        {
          title: 'Projeto X',
          subtitle: null,
          description: 'Descrição X',
          imageUrl: null,
          linkUrl: null,
          sortOrder: 0,
        },
      ],
    },
    {
      id: 3,
      type: 'CUSTOM',
      title: 'Seção oculta',
      text: 'Não aparece',
      visible: false,
      sortOrder: 2,
      items: [],
    },
  ],
};

export const fullPortfolio: Portfolio = {
  ...portfolio,
  sections: [
    portfolio.sections[0],
    {
      id: 4,
      type: 'ABOUT',
      title: 'Sobre mim',
      text: 'Texto sobre a Maria.',
      visible: true,
      sortOrder: 1,
      items: [],
    },
    {
      id: 2,
      type: 'PROJECTS',
      title: 'Projetos em destaque',
      text: null,
      visible: true,
      sortOrder: 2,
      items: [
        {
          title: 'Projeto X',
          subtitle: null,
          description: 'Descrição X',
          imageUrl: null,
          linkUrl: 'https://exemplo.com/projeto-x',
          sortOrder: 0,
        },
        {
          title: 'Projeto sem link',
          subtitle: null,
          description: 'Descrição sem link',
          imageUrl: null,
          linkUrl: null,
          sortOrder: 1,
        },
        {
          title: 'Projeto link inválido',
          subtitle: null,
          description: 'Descrição inválida',
          imageUrl: null,
          linkUrl: 'javascript:alert(1)',
          sortOrder: 2,
        },
      ],
    },
    {
      id: 5,
      type: 'CONTACT',
      title: 'Vamos conversar?',
      text: 'Me chama para um projeto.',
      visible: true,
      sortOrder: 3,
      items: [],
    },
  ],
};

export function renderEditor() {
  return renderWithProviders(
    <ToastProvider>
      <GenericTemplate editable />
    </ToastProvider>,
    '/editor',
  );
}

export function renderPublic() {
  return renderWithProviders(
    <ToastProvider>
      <Routes>
        <Route path="/p/:username" element={<GenericTemplate />} />
      </Routes>
    </ToastProvider>,
    '/p/maria',
  );
}
