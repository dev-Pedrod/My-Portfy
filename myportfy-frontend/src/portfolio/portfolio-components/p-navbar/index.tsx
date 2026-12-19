import { useEffect, useState, type ChangeEvent } from "react";
import { useParams } from "react-router-dom";

import { api } from "../../../shared/api/client";
import type { Navbar } from "../../../routes/layout/types";
import type { Template } from "../../../types/template";
import { NavbarEdit } from "./edit";
import * as Styled from "./styles";

type PNavbarProps = {
  toggle?: () => void;
  editActive: boolean;
};

const defaultNavbar: Navbar = {
  background: "#fcfcfc",
  hasBackground: true,
  border: true,
  shadow: true,
  navJustifyContent: "space-between",
  navTextColor: "#000000",
  linkBorderColor: "#000000",
  linkBold: false,
  linkItalic: false,
  linkFont: "Montserrat",
  linkSize: 18,
  logoImg: null,
  logoText: "dolla",
  logoFont: "Montserrat",
  logoBold: false,
  logoItalic: false,
  logoColor: "#000000",
  logoSize: 32,
  sections: ["sobre", "projetos", "referências", "contato"],
};

export const PNavbar = ({ toggle, editActive }: PNavbarProps) => {
  const { id } = useParams();
  const [showConfigs, setShowConfigs] = useState(false);
  const [props, setProps] = useState<Navbar>(defaultNavbar);

  useEffect(() => {
    // A API atual só resolve o template pelo id numérico
    // (GET /templates/:id). Na rota pública /:username não há id,
    // então nenhum endpoint é chamado e o template padrão é exibido.
    if (!id) {
      return;
    }
    let cancelled = false;
    api
      .get<Template>(`/templates/${id}`)
      .then((response) => {
        if (!cancelled && response.data.navbar) {
          setProps(response.data.navbar);
        }
      })
      .catch(() => {
        // Mantém o template padrão se o template não for encontrado.
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const toggleConfigs = () => setShowConfigs((value) => !value);

  const imageHandler = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.readyState === 2 && typeof reader.result === "string") {
        setProps((current) => ({ ...current, logoImg: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <Styled.Nav
        $background={props.hasBackground ? props.background : "transparent"}
        $border={props.border}
        $shadow={props.shadow}
      >
        <Styled.NavbarContainer $justifyContent={props.navJustifyContent}>
          <Styled.Link to="#">
            <Styled.Logo
              $fontFamily={props.logoFont}
              $logoBold={props.logoBold}
              $logoItalic={props.logoItalic}
              $textColor={props.logoColor}
              $logoSize={`${props.logoSize}px`}
            >
              {!props.logoImg && props.logoText}
              {props.logoImg && (
                <Styled.LogoDiv $height={`${props.logoSize / 7.5}rem`}>
                  <Styled.LogoImage src={props.logoImg} alt={props.logoText} />
                </Styled.LogoDiv>
              )}
            </Styled.Logo>
          </Styled.Link>

          <Styled.MobileIcon onClick={() => toggle?.()}>
            <Styled.FaBarsI color={props.logoColor} />
          </Styled.MobileIcon>

          <Styled.NavMenu>
            {props.sections.map((section) => (
              <Styled.NavItem key={section}>
                <Styled.NavLinks
                  $fontFamily={props.linkFont}
                  $linkBold={props.linkBold}
                  $linkItalic={props.linkItalic}
                  $textColor={props.navTextColor}
                  $linkBorderColor={props.linkBorderColor}
                  $linkSize={`${props.linkSize}px`}
                  to={section}
                >
                  {section}
                </Styled.NavLinks>
              </Styled.NavItem>
            ))}
          </Styled.NavMenu>
        </Styled.NavbarContainer>

        {editActive && (
          <Styled.EditIcon size="2.5rem" onClick={toggleConfigs} />
        )}
      </Styled.Nav>

      {showConfigs && editActive && (
        <NavbarEdit
          props={props}
          setProps={setProps}
          toggleConfigs={toggleConfigs}
          imageHandler={imageHandler}
        />
      )}
    </>
  );
};
