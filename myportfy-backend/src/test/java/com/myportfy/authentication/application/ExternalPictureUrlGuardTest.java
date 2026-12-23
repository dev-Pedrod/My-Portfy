package com.myportfy.authentication.application;

import static org.assertj.core.api.Assertions.assertThat;

import com.myportfy.authentication.domain.ExternalProvider;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Map;
import org.junit.jupiter.api.Test;

/** Guarda SSRF da foto do provedor (#506): allowlist por provedor e só IP público. */
class ExternalPictureUrlGuardTest {

    private static InetAddress ip(String literal) {
        try {
            return InetAddress.getByName(literal);
        } catch (UnknownHostException e) {
            throw new IllegalStateException(e);
        }
    }

    private ExternalPictureUrlGuard guardResolving(Map<String, InetAddress[]> dns) {
        return new ExternalPictureUrlGuard(host -> dns.getOrDefault(host, new InetAddress[0]));
    }

    @Test
    void hostsPermitidosComIpPublicoPassam() {
        var guard = guardResolving(Map.of(
                "lh3.googleusercontent.com", new InetAddress[] {ip("142.250.72.14")},
                "avatars.githubusercontent.com", new InetAddress[] {ip("185.199.108.133")},
                "media.licdn.com", new InetAddress[] {ip("13.107.42.14")}));

        assertThat(guard.isAllowed(ExternalProvider.GOOGLE, "https://lh3.googleusercontent.com/a-/foto=s96"))
                .isTrue();
        assertThat(guard.isAllowed(ExternalProvider.GITHUB, "https://avatars.githubusercontent.com/u/123?v=4"))
                .isTrue();
        assertThat(guard.isAllowed(ExternalProvider.LINKEDIN, "https://media.licdn.com/dms/image/foto.jpg"))
                .isTrue();
    }

    @Test
    void hostForaDaAllowlistOuDeOutroProvedorEhRejeitado() {
        var guard = guardResolving(Map.of(
                "evil.example.com", new InetAddress[] {ip("93.184.216.34")},
                "lh3.googleusercontent.com", new InetAddress[] {ip("142.250.72.14")}));

        assertThat(guard.isAllowed(ExternalProvider.GOOGLE, "https://evil.example.com/foto.jpg"))
                .isFalse();
        assertThat(guard.isAllowed(ExternalProvider.GITHUB, "https://lh3.googleusercontent.com/a-/foto"))
                .isFalse();
        assertThat(guard.isAllowed(ExternalProvider.GOOGLE, "https://googleusercontent.com.evil.com/foto"))
                .isFalse();
        assertThat(guard.isAllowed(ExternalProvider.FAKE, "https://lh3.googleusercontent.com/a-/foto"))
                .isFalse();
    }

    @Test
    void ipNaoPublicoEhRejeitadoMesmoComHostPermitido() {
        String host = "lh3.googleusercontent.com";
        String url = "https://" + host + "/a-/foto";
        for (String literal : new String[] {
            "127.0.0.1", "10.0.0.5", "192.168.1.10", "172.16.0.9", "169.254.169.254", "0.0.0.0", "::1", "fe80::1"
        }) {
            var guard = guardResolving(Map.of(host, new InetAddress[] {ip(literal)}));
            assertThat(guard.isAllowed(ExternalProvider.GOOGLE, url))
                    .as("IP %s deveria ser rejeitado", literal)
                    .isFalse();
        }
        // Um endereço público e um privado na mesma resolução: rejeita.
        var mixed = guardResolving(Map.of(host, new InetAddress[] {ip("142.250.72.14"), ip("10.1.1.1")}));
        assertThat(mixed.isAllowed(ExternalProvider.GOOGLE, url)).isFalse();
    }

    @Test
    void esquemaNaoHttpsESemResolucaoSaoRejeitados() {
        var guard = guardResolving(Map.of("lh3.googleusercontent.com", new InetAddress[] {ip("142.250.72.14")}));
        assertThat(guard.isAllowed(ExternalProvider.GOOGLE, "http://lh3.googleusercontent.com/a-/foto"))
                .isFalse();
        var semDns = guardResolving(Map.of());
        assertThat(semDns.isAllowed(ExternalProvider.GOOGLE, "https://lh3.googleusercontent.com/a-/foto"))
                .isFalse();
        assertThat(guard.isAllowed(ExternalProvider.GOOGLE, null)).isFalse();
        assertThat(guard.isAllowed(ExternalProvider.GOOGLE, " ")).isFalse();
    }
}
