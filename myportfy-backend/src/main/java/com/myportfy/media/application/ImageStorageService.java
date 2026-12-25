package com.myportfy.media.application;

import com.myportfy.media.infrastructure.storage.ImageStorageProvider;
import com.myportfy.shared.domain.FileException;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.Timer;
import io.micrometer.tracing.Span;
import io.micrometer.tracing.Tracer;
import java.io.InputStream;
import java.net.URI;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

/**
 * Seletor de provedor de imagens (@Primary): recebe todos os
 * {@link ImageStorageProvider} registrados como beans, ordena por
 * {@link ImageStorageProvider#priority()} e usa o primeiro configurado
 * (hoje Cloudinary, depois S3). Sem nenhum configurado, o upload falha
 * com {@code IMAGE_STORAGE_NOT_CONFIGURED} — o post/perfil continua
 * existindo sem imagem, só o upload falha.
 *
 * <p>Adicionar um provedor novo não toca nesta classe: basta o novo
 * {@code @Component} implementar a interface. Ver
 * {@code docs/architecture.md}.
 */
@Service
@Primary
@Slf4j
public class ImageStorageService {

    private final List<ImageStorageProvider> providers;
    private final MeterRegistry meters;
    private final Tracer tracer;

    public ImageStorageService(List<ImageStorageProvider> providers, MeterRegistry meters, Tracer tracer) {
        this.meters = meters;
        this.tracer = tracer;
        this.providers = providers.stream()
                .sorted(Comparator.comparingInt(ImageStorageProvider::priority))
                .toList();
    }

    public boolean isConfigured() {
        return activeProvider().isPresent();
    }

    /**
     * True quando a URL é URL de upload de algum provedor registrado
     * (a régua estrita de {@link ImageStorageProvider#ownsUploadedUrl},
     * não a de deleção). É a validação de URLs de imagem que chegam de
     * fora (ex.: {@code imageUrl} de comentário, #748): URL de storage
     * de terceiros ou host arbitrário não é imagem nossa.
     */
    public boolean isStorageUrl(String url) {
        return url != null && providers.stream().anyMatch(provider -> provider.ownsUploadedUrl(url));
    }

    public URI uploadFile(InputStream is, String fileName, String contentType) {
        Timer.Sample sample = Timer.start(meters);
        Span span = startProviderSpan("image_upload");
        String providerName = "none";
        String outcome = "failure";
        try (var scope = tracer.withSpan(span)) {
            ImageStorageProvider provider = activeProvider()
                    .orElseThrow(() -> new FileException(
                            "Upload de imagens não está configurado no servidor "
                                    + "(defina as variáveis de um provedor de imagens, "
                                    + "ex.: CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET "
                                    + "ou as variáveis do S3).",
                            FileException.IMAGE_STORAGE_NOT_CONFIGURED));
            providerName = provider.name() != null ? provider.name() : "unknown";
            URI uri = provider.uploadFile(is, fileName, contentType);
            outcome = "success";
            return uri;
        } finally {
            endProviderSpan(span, providerName, outcome);
            recordProvider(sample, providerName, "image_upload", outcome);
        }
    }

    private void recordProvider(Timer.Sample sample, String provider, String operation, String outcome) {
        // Nome fechado do provedor (cloudinary/s3/none), operação e
        // desfecho — nunca URL, arquivo ou usuário.
        sample.stop(Timer.builder("myportfy.provider.requests")
                .description("Chamadas a provedores externos por desfecho")
                .tag("provider", provider)
                .tag("operation", operation)
                .tag("outcome", outcome)
                .register(meters));
    }

    /**
     * Roteia pela URL salva: quem reconhece a URL como sua
     * ({@link ImageStorageProvider#owns}) apaga, mesmo que não seja o
     * provedor de upload atual. Sem dono reconhecido, tenta o provedor
     * ativo. Nunca lança: remover imagem antiga é best-effort.
     */
    public void deletePicture(String urlOrKey) {
        if (urlOrKey == null || urlOrKey.isBlank()) {
            return;
        }
        Timer.Sample sample = Timer.start(meters);
        Span span = startProviderSpan("image_delete");
        String providerName = "none";
        String outcome = "failure";
        try (var scope = tracer.withSpan(span)) {
            Optional<ImageStorageProvider> owner = providers.stream()
                    .filter(provider -> provider.owns(urlOrKey))
                    .findFirst();
            // URL externa/preset que nenhum provedor reconhece nunca é
            // apagada; só chave legada sem URL cai no provedor ativo.
            boolean externalUrl = urlOrKey.startsWith("http://") || urlOrKey.startsWith("https://");
            Optional<ImageStorageProvider> target =
                    owner.isPresent() ? owner : (externalUrl ? Optional.empty() : activeProvider());
            if (target.isEmpty()) {
                log.warn("Nenhum provedor de imagens configurado; " + "imagem não removida: {}", urlOrKey);
                return;
            }
            providerName = target.get().name() != null ? target.get().name() : "unknown";
            target.get().deletePicture(urlOrKey);
            outcome = "success";
        } catch (Exception e) {
            log.warn("Falha ao remover imagem {}: {}", urlOrKey, e.getMessage());
        } finally {
            endProviderSpan(span, providerName, outcome);
            recordProvider(sample, providerName, "image_delete", outcome);
        }
    }

    /**
     * Span filho da request para a chamada ao provedor: só nome
     * fechado, operação e desfecho — nunca URL, arquivo ou usuário.
     */
    private Span startProviderSpan(String operation) {
        return tracer.nextSpan()
                .name("provider " + operation)
                .tag("provider.operation", operation)
                .start();
    }

    private void endProviderSpan(Span span, String provider, String outcome) {
        span.tag("provider.name", provider).tag("provider.outcome", outcome).end();
    }

    private Optional<ImageStorageProvider> activeProvider() {
        return providers.stream().filter(ImageStorageProvider::isConfigured).findFirst();
    }
}
