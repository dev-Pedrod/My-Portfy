package com.myportfy.portfolio.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.myportfy.account.application.UserService;
import com.myportfy.account.domain.User;
import com.myportfy.authentication.application.CurrentUserProvider;
import com.myportfy.content.domain.RichTextSanitizer;
import com.myportfy.portfolio.api.response.PortfolioItemResponse;
import com.myportfy.portfolio.api.response.PortfolioPresetResponse;
import com.myportfy.portfolio.api.response.PortfolioSectionResponse;
import com.myportfy.portfolio.domain.PortfolioPreset;
import com.myportfy.portfolio.domain.SectionType;
import com.myportfy.portfolio.infrastructure.PortfolioPresetRepository;
import com.myportfy.shared.domain.InteractionException;
import com.myportfy.shared.domain.ObjectNotFoundException;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Presets próprios da biblioteca: a seção é guardada como JSON
 * validado (mesmo DTO do portfólio), sem ids nem postId — estrutura
 * e estilo reutilizáveis, nunca dados de outra conta.
 */
@Service
public class PortfolioPresetService {

    static final int MAX_PRESETS = 30;
    private static final int MAX_PAYLOAD = 64_000;

    private final PortfolioPresetRepository repository;
    private final CurrentUserProvider currentUser;
    private final UserService userService;
    private final ObjectMapper objectMapper;

    public PortfolioPresetService(
            PortfolioPresetRepository repository,
            CurrentUserProvider currentUser,
            UserService userService,
            ObjectMapper objectMapper) {
        this.repository = repository;
        this.currentUser = currentUser;
        this.userService = userService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<PortfolioPresetResponse> listMine() {
        return repository.findByOwnerIdOrderByNameAsc(currentUser.id()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public PortfolioPresetResponse create(PortfolioPresetResponse dto) {
        // Trava a linha do usuário antes de contar (mesmo padrão de
        // PublishPost): criações concorrentes do mesmo dono serializam
        // e o teto de presets vira invariante, não corrida.
        User owner = userService.findByIdForUpdate(currentUser.id());
        if (repository.countByOwnerId(owner.getId()) >= MAX_PRESETS) {
            throw InteractionException.unprocessable(
                    "PRESET_LIMIT", "Você já tem " + MAX_PRESETS + " presets. Remova um para salvar outro.");
        }
        PortfolioSectionResponse section = sanitize(dto.getSection());
        String payload = write(section);
        if (payload.length() > MAX_PAYLOAD) {
            throw InteractionException.unprocessable(
                    "PRESET_TOO_LARGE", "Essa seção é grande demais para virar preset.");
        }
        PortfolioPreset saved =
                repository.save(new PortfolioPreset(owner, dto.getName().trim(), payload));
        return new PortfolioPresetResponse(saved.getPublicId(), saved.getName(), section);
    }

    @Transactional
    public void delete(String rawId) {
        PortfolioPreset preset = resolve(rawId);
        repository.delete(preset);
    }

    /** Rota de preset aceita o publicId (#570); numérico é compat interna. */
    private PortfolioPreset resolve(String rawId) {
        try {
            return repository
                    .findByPublicIdAndOwnerId(java.util.UUID.fromString(rawId), currentUser.id())
                    .orElseThrow(() -> new ObjectNotFoundException("Preset não encontrado."));
        } catch (IllegalArgumentException notUuid) {
            try {
                return repository
                        .findByIdAndOwnerId(Long.parseLong(rawId), currentUser.id())
                        .orElseThrow(() -> new ObjectNotFoundException("Preset não encontrado."));
            } catch (NumberFormatException notNumber) {
                throw new ObjectNotFoundException("Preset não encontrado.");
            }
        }
    }

    /** Limpa ids/vínculos e sanitiza textos ricos antes de guardar. */
    private PortfolioSectionResponse sanitize(PortfolioSectionResponse section) {
        if (section.getType() == SectionType.HERO || section.getType() == SectionType.POSTS) {
            throw InteractionException.unprocessable("PRESET_TYPE", "Seções de início e publicações não viram preset.");
        }
        section.setSortOrder(null);
        section.setText(section.getText() == null ? null : RichTextSanitizer.sanitize(section.getText()));
        List<PortfolioItemResponse> items = section.getItems() == null ? List.of() : section.getItems();
        for (PortfolioItemResponse item : items) {
            item.setPostId(null);
            item.setReactionCount(null);
            item.setCommentCount(null);
            if (item.getDescription() != null) {
                item.setDescription(RichTextSanitizer.sanitize(item.getDescription()));
            }
        }
        section.setItems(items);
        return section;
    }

    private PortfolioPresetResponse toResponse(PortfolioPreset preset) {
        try {
            return new PortfolioPresetResponse(
                    preset.getPublicId(),
                    preset.getName(),
                    objectMapper.readValue(preset.getPayload(), PortfolioSectionResponse.class));
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Preset salvo ilegível.", e);
        }
    }

    private String write(PortfolioSectionResponse section) {
        try {
            return objectMapper.writeValueAsString(section);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Não foi possível guardar o preset.", e);
        }
    }
}
