package com.myportfy.content.api.response;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.myportfy.content.domain.Category;
import com.myportfy.shared.api.response.ResponseBase;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@JsonInclude(NON_NULL)
public class CategoryResponse extends ResponseBase {

    private String name;

    public CategoryResponse(Category object) {
        this.name = object.getName();
        this.setId(object.getId());
        this.setCreatedAt(object.getCreatedAt());
        this.setDisabledAt(object.getDisabledAt());
        this.setUpdatedAt(object.getUpdatedAt());
    }
}
