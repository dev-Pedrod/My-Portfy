package com.myportfy.domain;

import com.myportfy.dto.template.NavbarDto;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.SQLRestriction;

import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.OneToOne;

@Entity(name = "_template")
@Getter @Setter
@AllArgsConstructor
@NoArgsConstructor
@SQLRestriction("disabled_at is null")
public class Template extends DomainEntity {
    @OneToOne
    private User owner;
    @Embedded
    private NavbarDto navbar;
}
