package com.myportfy.content.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.shared.api.DtoDomain;
import com.myportfy.content.api.CategoryDto;
import com.myportfy.identity.api.UserGetDto;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.ArrayList;
import java.util.List;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

@Getter @Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class PostGetDto extends DtoDomain {
    private String title;
    private String content;
    private String description;
    private String ImageURL;
    private UserGetDto author;
    private List<CategoryDto> categories = new ArrayList<>();
    private int reactionCount;
    /** Tipos de reação presentes (ícones ao lado do contador). */
    private List<String> reactionTypes = new ArrayList<>();
    private boolean reactedByMe;
    private String myReactionType;
    private int commentCount;
    /** Salvo por quem olha (privado, sem contador público). */
    private boolean favoritedByMe;
    /** Ocultado pela moderação (só o autor recebe o post assim). */
    private boolean hidden;
}
