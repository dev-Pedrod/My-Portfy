package com.myportfy.content.domain;
import com.myportfy.shared.domain.DomainEntity;

import com.myportfy.content.api.CategoryDto;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import jakarta.persistence.Entity;
import jakarta.persistence.ManyToMany;
import java.util.ArrayList;
import java.util.List;

@Getter
@Setter
@Entity(name = "_category")
@NoArgsConstructor
public class Category extends DomainEntity {

    private String name;
    @ManyToMany(mappedBy = "categories")
    private List<Post> posts = new ArrayList<>();

    public Category(String name) {
        this.name = name;
    }

    public Category(CategoryDto object) {
        super();
        this.name = object.getName();
        this.setId(object.getId());
    }
}
