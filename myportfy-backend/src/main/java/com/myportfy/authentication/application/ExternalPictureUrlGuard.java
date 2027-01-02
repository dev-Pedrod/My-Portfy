package com.myportfy.authentication.application;

import com.myportfy.authentication.domain.ExternalProvider;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.EnumMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;

/**
 * Guarda SSRF do download da foto do provedor (#506): a URL só é
 * aceita se for HTTPS, se o host estiver na allowlist de domínios de
 * avatar do provedor e se TODOS os endereços resolvidos forem
 * públicos (nada de loopback, privado, link-local ou multicast —
 * 169.254.169.254 incluso). A checagem acontece antes de qualquer
 * requisição; rebinding entre a resolução e a conexão continua
 * mitigado pelo redirect desligado e pelo teto de tamanho/tempo do
 * download.
 */
final class ExternalPictureUrlGuard {

    private static final Map<ExternalProvider, List<String>> ALLOWED_DOMAINS = new EnumMap<>(ExternalProvider.class);

    static {
        ALLOWED_DOMAINS.put(ExternalProvider.GOOGLE, List.of("googleusercontent.com"));
        ALLOWED_DOMAINS.put(ExternalProvider.GITHUB, List.of("avatars.githubusercontent.com"));
        ALLOWED_DOMAINS.put(ExternalProvider.LINKEDIN, List.of("licdn.com"));
        ALLOWED_DOMAINS.put(ExternalProvider.FAKE, List.of());
    }

    private final Function<String, InetAddress[]> resolver;

    ExternalPictureUrlGuard() {
        this(ExternalPictureUrlGuard::resolveAll);
    }

    ExternalPictureUrlGuard(Function<String, InetAddress[]> resolver) {
        this.resolver = resolver;
    }

    boolean isAllowed(ExternalProvider provider, String pictureUrl) {
        if (provider == null || pictureUrl == null || pictureUrl.isBlank()) {
            return false;
        }
        URI uri;
        try {
            uri = URI.create(pictureUrl.trim());
        } catch (IllegalArgumentException e) {
            return false;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            return false;
        }
        String host = uri.getHost();
        if (host == null || host.isBlank()) {
            return false;
        }
        String normalized = host.toLowerCase(Locale.ROOT);
        boolean allowlisted = ALLOWED_DOMAINS.getOrDefault(provider, List.of()).stream()
                .anyMatch(domain -> normalized.equals(domain) || normalized.endsWith("." + domain));
        if (!allowlisted) {
            return false;
        }
        InetAddress[] addresses = resolver.apply(normalized);
        if (addresses == null || addresses.length == 0) {
            return false;
        }
        for (InetAddress address : addresses) {
            if (!isPublic(address)) {
                return false;
            }
        }
        return true;
    }

    private static boolean isPublic(InetAddress address) {
        return !address.isLoopbackAddress()
                && !address.isLinkLocalAddress()
                && !address.isSiteLocalAddress()
                && !address.isMulticastAddress()
                && !address.isAnyLocalAddress();
    }

    private static InetAddress[] resolveAll(String host) {
        try {
            return InetAddress.getAllByName(host);
        } catch (UnknownHostException e) {
            return new InetAddress[0];
        }
    }
}
