package com.myportfy.portfolio.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.time.LocalDate;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Agregado mensal permanente das visualizações do portfólio
 * (#879): visitantes únicos por (portfólio, mês), sem nenhum
 * identificador — é o que sobra quando a retenção consolida e
 * apaga o detalhe de {@code portfolio_view}. {@code month} é o
 * primeiro dia do mês (o nome vai citado no mapeamento porque
 * MONTH é palavra reservada no H2 do schema de teste; no Postgres
 * a coluna é a mesma {@code month} da V59).
 */
@Getter
@Setter
@NoArgsConstructor
@Entity
@Table(
        name = "portfolio_view_monthly",
        uniqueConstraints =
                @UniqueConstraint(
                        name = "uq_portfolio_view_monthly_template_month",
                        columnNames = {"template_id", "\"month\""}))
public class PortfolioViewMonthly {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "template_id", nullable = false)
    private Long templateId;

    @Column(name = "\"month\"", nullable = false)
    private LocalDate month;

    @Column(name = "unique_visitors", nullable = false)
    private int uniqueVisitors;
}
