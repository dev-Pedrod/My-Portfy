import { useState, type ReactNode } from "react";
import { NavLink } from "react-router-dom";

import { Footer } from "../../../../shared/ui/Footer";
import { Navbar } from "../../../../routes/layout/Navbar";
import { Sidebar } from "../../../feed/components/Sides/Sidebar";
import * as Styled from "./styles";

type AccountShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
};

/** Casca das páginas da conta (Perfil e Configurações). */
export const AccountShell = ({ title, subtitle, children }: AccountShellProps) => {
  const [dropdown, setDropdown] = useState(false);
  const [sidebar, setSidebar] = useState(false);

  return (
    <>
      <Navbar
        toggle={() => setDropdown((value) => !value)}
        isOpen={dropdown}
        showSidebar={() => setSidebar((value) => !value)}
      />
      <Sidebar
        isOpen={sidebar}
        toggle={() => setSidebar((value) => !value)}
      />
      <Styled.Page>
        <Styled.Header>
          <Styled.Title>{title}</Styled.Title>
          <Styled.Subtitle>{subtitle}</Styled.Subtitle>
          <Styled.Tabs aria-label="Conta">
            <NavLink
              to="/profile"
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              Perfil
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => (isActive ? "active" : undefined)}
            >
              Configurações
            </NavLink>
          </Styled.Tabs>
        </Styled.Header>
        {children}
      </Styled.Page>
      <Footer />
    </>
  );
};
