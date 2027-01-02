package com.myportfy.platform.application.ratelimit;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Limites calibráveis do rate limit/bulkhead (envs {@code RATE_LIMIT_*}).
 * Os padrões foram dimensionados para a instância free atual (uma só):
 * login e cadastro apertados porque disparam BCrypt/e-mail, leitura
 * anônima folgada por causa de CGNAT, escrita por conta para um usuário
 * abusivo não derrubar os demais.
 *
 * <p>{@code trustedProxyCount} é quantos proxies confiáveis existem
 * entre o cliente e a aplicação (hoje 2: o proxy {@code /api} da
 * Netlify e o balanceador do Render). É o que permite resolver o IP
 * real no {@code X-Forwarded-For} sem aceitar o valor que o cliente
 * inventar — ver {@link ClientIpResolver}.</p>
 */
@ConfigurationProperties("rate-limit")
public record RateLimitProperties(
        @DefaultValue("2") int trustedProxyCount,
        @DefaultValue("10000") int maxKeys,
        @DefaultValue("5") int loginPerEmailIpPerMinute,
        @DefaultValue("20") int loginPerIpPerMinute,
        @DefaultValue("5") int signupPerIpPerHour,
        @DefaultValue("20") int passwordResetPerIpPerHour,
        // Disponibilidade de username (#588): endpoint público e
        // barato de chamar em laço, então o teto é por IP e curto —
        // 30/min cobre a digitação com debounce de uma pessoa e
        // barra a varredura de nomes.
        @DefaultValue("30") int usernameAvailabilityPerIpPerMinute,
        @DefaultValue("120") int anonReadPerIpPerMinute,
        @DefaultValue("30") int anonWritePerIpPerMinute,
        @DefaultValue("60") int writePerAccountPerMinute,
        @DefaultValue("20") int contentPerAccountPerMinute,
        @DefaultValue("10") int uploadPerAccountPerMinute,
        @DefaultValue("4") int hashPermits,
        // Leitura autenticada endereçada por id numérico: sem teto, uma
        // conta qualquer varre a base id a id em velocidade máxima
        // (enumeração). O teto é folgado para uso humano (abrir posts,
        // perfis e comentários) e a rejeição sai na métrica com o
        // escopo read-id, que é o sinal de varredura no Grafana.
        @DefaultValue("120") int readByIdPerAccountPerMinute,
        // Leituras de lista autenticadas (feed, comentários, posts do
        // perfil, seguidores, atividade, busca): sem teto, uma conta
        // confirmada varre a plataforma página a página. Mesmo patamar
        // do read-id, com escopo próprio na métrica (read-list).
        @DefaultValue("120") int readListPerAccountPerMinute,
        // Lotes de impressão de visualização (#621): o cliente manda
        // no máximo 20 publicIds por lote ao rolar o feed; 60 lotes
        // por minuto por conta cobre a rolagem intensa de uma pessoa
        // e barra a inflação de contadores por script.
        @DefaultValue("60") int impressionsPerAccountPerMinute,
        // Lotes de reações (#787): o cliente manda no máximo 50
        // itens por lote a cada ~10s de interações; 60 lotes por
        // minuto por conta cobre o uso humano intenso e barra a
        // escrita em massa por script.
        @DefaultValue("60") int reactionsBatchPerAccountPerMinute,
        // Lotes de seguir (#791): mesmo raciocínio do lote de
        // reações — no máximo 50 itens por lote a cada ~10s;
        // 60 lotes por minuto por conta.
        @DefaultValue("60") int followsBatchPerAccountPerMinute,
        // Beacon de visualização do portfólio público (#879): um
        // disparo por exibição de página, por IP (o visitante
        // anônimo não tem conta para chavear), no patamar da
        // leitura anônima — a unicidade por visitante limita o
        // estrago de abuso, o teto barra a martelação do endpoint.
        @DefaultValue("120") int portfolioViewPerIpPerMinute,
        // Teto por IP antes da verificação do captcha na
        // recuperação de senha (#902): sem ele, spam com token
        // lixo gera uma chamada ao siteverify por requisição, sem
        // limite. Fica acima do teto de envios do próprio fluxo
        // (10/h por IP, em RequestPasswordReset) para o uso
        // legítimo nunca esbarrar nele antes dos tetos de envio.
        @DefaultValue("20") int forgotPerIpPerHour) {}
