package com.myportfy.content.api.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.validator.constraints.Length;

@Getter
@Setter
@NoArgsConstructor
public class CategoryRequest {

    private Long id;

    @NotBlank(message = "O nome não pode ser em branco.")
    @Length(min = 1)
    private String name;
}
