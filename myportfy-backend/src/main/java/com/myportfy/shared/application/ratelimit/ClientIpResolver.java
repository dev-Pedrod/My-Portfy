package com.myportfy.shared.application.ratelimit;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.List;

/**
 * Resolve o IP do cliente para chave de rate limit sem confiar no
 * {@code X-Forwarded-For} cru (o cliente pode inventar o começo da
 * cadeia e escaparia do limite variando o header).
 *
 * <p>Topologia atual: navegador → proxy {@code /api} da Netlify →
 * balanceador do Render → aplicação. Cada proxy confiável acrescenta
 * o IP de quem conectou nele, então a cadeia é
 * {@code [inventado..., cliente, netlify]} no header e o
 * {@code remoteAddr} é o balanceador. Descartando os
 * {@code trustedProxyCount} saltos confiáveis do fim da cadeia
 * (header + remoteAddr), sobra o IP real do cliente; variar o trecho
 * inventado não muda a chave. Qualquer entrada que não seja um IP
 * literal invalida o header inteiro e vale o {@code remoteAddr}.</p>
 *
 * <p>IPv6 é agrupado por /64 (a faixa típica de um cliente residencial
 * rotaciona os bits baixos). Acesso direto ao Render, pulando a
 * Netlify, encurtaria a cadeia e deslocaria a resolução: é o
 * {@code EdgeProxyFilter} que fecha esse caminho, rejeitando
 * tráfego sem a assinatura de borda da Netlify quando
 * {@code EDGE_PROXY_SECRET} está configurado (ver
 * {@code docs/edge-proxy.md}). Sem o segredo configurado, a
 * limitação continua valendo e o bulkhead de hash é a proteção de
 * CPU nesse caminho.</p>
 */
@Component
public class ClientIpResolver {

    private final int trustedProxyCount;

    public ClientIpResolver(RateLimitProperties properties) {
        this.trustedProxyCount = Math.max(0, properties.trustedProxyCount());
    }

    public String resolve(HttpServletRequest request) {
        return resolve(request.getHeader("X-Forwarded-For"),
                request.getRemoteAddr());
    }

    String resolve(String forwardedFor, String remoteAddr) {
        List<String> hops = new ArrayList<>();
        if (forwardedFor != null && !forwardedFor.isBlank()) {
            for (String part : forwardedFor.split(",")) {
                String hop = part.trim();
                if (!isIpLiteral(hop)) {
                    return normalize(remoteAddr);
                }
                hops.add(hop);
            }
        }
        hops.add(remoteAddr);
        int index = Math.max(0, hops.size() - 1 - trustedProxyCount);
        return normalize(hops.get(index));
    }

    /** IPv4 como está; IPv6 agrupado pelo prefixo /64. */
    static String normalize(String ip) {
        if (ip == null || ip.isBlank()) {
            return "unknown";
        }
        String value = ip.trim();
        // IPv4 mapeado em IPv6 (::ffff:1.2.3.4) conta como o IPv4.
        if (value.regionMatches(true, 0, "::ffff:", 0, 7)
                && isIpv4(value.substring(7))) {
            return value.substring(7);
        }
        if (!value.contains(":")) {
            return value;
        }
        try {
            byte[] bytes = InetAddress.getByName(value).getAddress();
            if (bytes.length != 16) {
                return value.toLowerCase(java.util.Locale.ROOT);
            }
            StringBuilder prefix = new StringBuilder();
            for (int i = 0; i < 8; i += 2) {
                if (i > 0) {
                    prefix.append(':');
                }
                prefix.append(Integer.toHexString(
                        ((bytes[i] & 0xff) << 8) | (bytes[i + 1] & 0xff)));
            }
            return prefix + "::/64";
        } catch (UnknownHostException e) {
            return value.toLowerCase(java.util.Locale.ROOT);
        }
    }

    private static boolean isIpLiteral(String value) {
        if (value.contains(":")) {
            // Só literal IPv6 (hex, ':' e '.' do mapeado): getByName com
            // literal nunca faz DNS, e hostname aqui invalida o header.
            if (!value.matches("[0-9a-fA-F:.]+")) {
                return false;
            }
            try {
                return InetAddress.getByName(value).getAddress().length == 16;
            } catch (UnknownHostException e) {
                return false;
            }
        }
        return isIpv4(value);
    }

    private static boolean isIpv4(String value) {
        String[] octets = value.split("\\.", -1);
        if (octets.length != 4) {
            return false;
        }
        for (String octet : octets) {
            if (octet.isEmpty() || octet.length() > 3
                    || !octet.chars().allMatch(Character::isDigit)
                    || Integer.parseInt(octet) > 255) {
                return false;
            }
        }
        return true;
    }
}
