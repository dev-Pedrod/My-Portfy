package com.myportfy.content.domain;

import com.myportfy.shared.domain.DomainEntity;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToMany;
import java.util.ArrayList;
import java.util.List;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@Entity(name = "_category")
@NoArgsConstructor
public class Category extends DomainEntity {

    private String name;

    @ManyToMany(fetch = FetchType.LAZY, mappedBy = "categories")
    private List<Post> posts = new ArrayList<>();

    public Category(String name) {
        this.name = name;
    }
}
