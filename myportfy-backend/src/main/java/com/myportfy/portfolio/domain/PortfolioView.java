package com.myportfy.portfolio.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.Check;

/**
 * Visualização única da página pública de um portfólio (#879): o
 * fato da primeira exibição efetiva, reportada pelo beacon do
 * cliente. O visitante é a conta logada ({@code viewerUserId}) ou
 * o anônimo pseudonimizado ({@code visitorKey}, o SHA-256 do
 * cookie {@code visitor_id}) — exatamente uma das duas chaves por
 * linha, como no CHECK da V59 (o {@code @Check} replica a regra no
 * schema de teste, gerado por create-drop). Escrita e leitura são
 * SQL nativo por ID ({@code PortfolioViewRepository}); a entidade
 * existe para o schema de teste e a validação contra a V59, no
 * mesmo desenho enxuto do {@code PostView} (sem as colunas da
 * classe base: {@code viewedAt} é o carimbo do fato).
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(name = "portfolio_view")
@Check(
        constraints = "(viewer_user_id is not null and visitor_key is null)"
                + " or (viewer_user_id is null and visitor_key is not null)")
public class PortfolioView {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "owner_user_id", nullable = false)
    private Long ownerUserId;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(name = "viewer_user_id")
    private Long viewerUserId;

    @Column(name = "visitor_key", length = 64)
    private String visitorKey;

    @Column(name = "viewed_at", nullable = false, updatable = false)
    private Instant viewedAt;
}
