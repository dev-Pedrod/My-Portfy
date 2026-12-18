import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

import astro from "../../../assets/images/astro.png";
import { InfoSection } from "../../../components/Sections/InfoSection";
import { PGridTwoColumn } from "../../portfolio-components/p-gridTwoColumn";
import { PNavbar } from "../../portfolio-components/p-navbar";
import { PSection } from "../../portfolio-components/p-section";
import { SectionCreate } from "../../portfolio-components/p-section/create";
import { DivEdit, EditIcon } from "./styles";

type GenericTemplateProps = {
  /**
   * `true` apenas nas rotas de edição/teste (/test, /test/:id).
   * Na rota pública /:username o portfólio é somente leitura.
   */
  editable?: boolean;
};

export const GenericTemplate = ({ editable = false }: GenericTemplateProps) => {
  const { username } = useParams();
  const [editActive, setEditActive] = useState(false);
  const canEdit = editable && editActive;

  useEffect(() => {
    document.title = username ? `${username} | MyPortfy` : "Portfólio | MyPortfy";
  }, [username]);

  return (
    <>
      <PNavbar editActive={canEdit} />
      <PSection editActive={canEdit}>
        <PGridTwoColumn
          component={
            <InfoSection
              topLine="Catarina Silva"
              heading="Creative websites for your brand"
              text="A passionate individual who always thrives to work on end to end products which develop sustainable and scalable social and technical systems to create impact."
            />
          }
          srcImg={astro}
          imgStart={false}
        />
      </PSection>
      {canEdit && <SectionCreate />}
      {editable && (
        <DivEdit
          title="Habilitar edição"
          role="button"
          tabIndex={0}
          aria-pressed={editActive}
          aria-label="Habilitar edição"
          onClick={() => setEditActive(!editActive)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setEditActive(!editActive);
            }
          }}
        >
          <EditIcon />
        </DivEdit>
      )}
    </>
  );
};
