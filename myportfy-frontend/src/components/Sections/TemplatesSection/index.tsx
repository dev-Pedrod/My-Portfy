import { Link } from "react-router-dom";
import { FaArrowRight, FaHeart } from "react-icons/fa";

import personalData from "../../../assets/images/personal-data.svg";
import personalFile from "../../../assets/images/personal-file.svg";
import customization from "../../../assets/images/customization.svg";
import portfolio from "../../../assets/images/portfolio.svg";
import * as Styled from "./styles";

const templates = [
  {
    name: "Essencial",
    description: "Direto ao ponto: quem você é, o que faz e como falar com você.",
    tags: ["Currículo", "Minimalista"],
    image: personalData,
    alt: "Pré-visualização do template Essencial",
  },
  {
    name: "Criativo",
    description: "Espaço de sobra para projetos, imagens e a sua personalidade.",
    tags: ["Design", "Projetos"],
    image: portfolio,
    alt: "Pré-visualização do template Criativo",
  },
  {
    name: "Profissional",
    description: "Estrutura completa para experiência, habilidades e conquistas.",
    tags: ["Carreira", "Experiência"],
    image: personalFile,
    alt: "Pré-visualização do template Profissional",
  },
  {
    name: "Personalizável",
    description: "Cores, fontes e seções do seu jeito, com edição visual simples.",
    tags: ["Cores", "Fontes"],
    image: customization,
    alt: "Pré-visualização do template Personalizável",
  },
];

export const TemplatesSection = () => (
  <Styled.Section id="templates">
    <Styled.Inner>
      <Styled.Eyebrow>Templates</Styled.Eyebrow>
      <Styled.Title>Comece com um template que você ama</Styled.Title>
      <Styled.Subtitle>
        Modelos pensados para apresentar seu trabalho com clareza — escolha um
        e personalize em minutos.
      </Styled.Subtitle>

      <Styled.Grid>
        {templates.map((template) => (
          <Styled.Card key={template.name}>
            <Styled.Preview>
              <Styled.PreviewBar aria-hidden="true">
                <span /><span /><span />
              </Styled.PreviewBar>
              <img src={template.image} alt={template.alt} loading="lazy" />
              <Styled.Favorite aria-hidden="true">
                <FaHeart />
              </Styled.Favorite>
            </Styled.Preview>
            <Styled.CardBody>
              <h3>{template.name}</h3>
              <p>{template.description}</p>
              <Styled.Tags>
                {template.tags.map((tag) => (
                  <li key={tag}>{tag}</li>
                ))}
              </Styled.Tags>
              <Styled.CardLink as={Link} to="/signup">
                Usar este template <FaArrowRight aria-hidden="true" />
              </Styled.CardLink>
            </Styled.CardBody>
          </Styled.Card>
        ))}
      </Styled.Grid>
    </Styled.Inner>
  </Styled.Section>
);
