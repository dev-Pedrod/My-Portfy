package com.myportfy.account.domain;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.myportfy.content.domain.Post;
import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

@Getter
@Setter
@AllArgsConstructor
@Entity(name = "_user")
@SQLRestriction("disabled_at is null")
public class User extends DomainEntity {

    // Identificador público opaco (#567): nasce na criação e é o único
    // identificador de usuário que sai da API; o id numérico interno
    // e as FKs não mudam.
    @Column(name = "public_id", nullable = false, unique = true)
    private java.util.UUID publicId;

    @PrePersist
    void assignPublicId() {
        if (publicId == null) {
            publicId = java.util.UUID.randomUUID();
        }
    }

    // Locking otimista da edição do próprio perfil (#665): salvar
    // o PUT /users/me com a versão defasada vira 409 EDIT_CONFLICT
    // em vez de sobrescrever a edição concorrente em silêncio.
    @Version
    private Long version;

    @Column(unique = true)
    private String username;

    private String fullName;

    @JsonFormat(pattern = "dd-MM-yyyy")
    @Convert(converter = BirthDateConverter.class)
    private LocalDate birthDate;

    @Enumerated(EnumType.STRING)
    private Gender gender;

    /**
     * Texto livre do gênero "Outro" (#589): como a pessoa se
     * identifica, escrito por ela. Só tem significado com
     * {@code gender = OTHER}; com MALE/FEMALE fica sempre NULL.
     * Dado pessoal da conta — nunca sai em projeção pública.
     */
    @Column(name = "gender_description", length = 60)
    private String genderDescription;

    /**
     * Regra da descrição do gênero (#589): texto aparado, vazio vira
     * null, e fora de OTHER o resultado é sempre null — nenhum texto
     * órfão escondido atrás de MALE/FEMALE.
     */
    public static String normalizeGenderDescription(Gender gender, String description) {
        if (gender != Gender.OTHER || description == null) {
            return null;
        }
        String trimmed = description.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    @Column(unique = true)
    private String email;

    /**
     * E-mail novo da troca pendente (#1057, V65): nada muda até o
     * fluxo concluir — login, avisos e recuperação seguem no
     * e-mail atual. Null = nenhuma troca pendente.
     */
    @Column(name = "pending_email")
    private String pendingEmail;

    @JsonIgnore
    private String password;

    private Boolean isEmailEnabled;
    // Incrementada a cada troca/reset de senha: access JWT emitido
    // com a versao anterior deixa de autenticar (claim tv).
    @Column(name = "token_version", nullable = false)
    private long tokenVersion;

    private String profilePictureURL;

    /**
     * Escolha de avatar da conta (#1166, V69): documento JSON da
     * biblioteca Personas (id da galeria) ou dos parâmetros do
     * avatar montado, na forma canônica de {@link AvatarChoice}.
     * Null = avatar padrão (bolinha); a foto real, quando existe,
     * tem precedência na exibição.
     */
    @Column(name = "avatar_choice", columnDefinition = "text")
    private String avatarChoice;

    /** Biografia curta do perfil social; a headline do portfólio é outra. */
    @Column(length = 255)
    private String biography;
    // Interações do perfil público visíveis por padrão; o dono pode
    // desligar nas configurações (a API esconde de terceiros).
    @Column(name = "show_interactions", nullable = false)
    private boolean showInteractions = true;

    /**
     * Quem vê o contador de visualizações dos posts desta conta
     * (#621): todos (PUBLIC) ou só o próprio autor (ONLY_AUTHOR).
     * Desde a #852 o padrão é ONLY_AUTHOR; o post pode sobrescrever
     * a conta pelo override dele. Preferência ajustada nas
     * configurações do perfil.
     */
    @Enumerated(EnumType.STRING)
    @Column(name = "view_count_visibility", nullable = false, length = 20)
    @org.hibernate.annotations.ColumnDefault("'ONLY_AUTHOR'")
    private ViewCountVisibility viewCountVisibility = ViewCountVisibility.ONLY_AUTHOR;

    // LAZY: listagens com usuário (quem reagiu, notificações, comentários,
    // feed) não usam roles e não devem pagar um select por usuário listado.
    // Quem precisa das roles (login/filtro JWT) busca com fetch join —
    // ver UserRepository.findWithRolesBy* e UserService.loadUserByUsername.
    @ElementCollection(fetch = FetchType.LAZY)
    @CollectionTable(name = "_USER_ROLES")
    @Enumerated(EnumType.STRING)
    private Set<Role> roles = new HashSet<>();

    @JsonIgnore
    @OneToMany(fetch = FetchType.LAZY, mappedBy = "author")
    private List<Post> posts = new ArrayList<>();

    public User() {
        super();
        // Coleção mutável: o Hibernate faz clear/add nela no merge;
        // um singleton imutável quebra com UnsupportedOperationException.
        setRoles(new HashSet<>(Collections.singleton(Role.USER)));
        setIsEmailEnabled(false);
    }
}
