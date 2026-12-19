package com.myportfy.shared.domain;

import com.fasterxml.jackson.annotation.JsonFormat;
import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.Getter;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.MappedSuperclass;
import java.time.LocalDateTime;

import static com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL;
import static java.time.LocalDateTime.now;
import static jakarta.persistence.GenerationType.IDENTITY;

@Getter
@Setter
@MappedSuperclass
@JsonInclude(NON_NULL)
public abstract class DomainEntity {
    @Id
    @GeneratedValue(strategy = IDENTITY)
    private Long id;
    @Column(updatable = false)
    @JsonFormat(pattern="dd-MM-yyyy")
    private LocalDateTime createdAt;
    @JsonFormat(pattern="dd-MM-yyyy")
    private LocalDateTime disabledAt;
    @JsonFormat(pattern="dd-MM-yyyy")
    private LocalDateTime updatedAt;

    public DomainEntity(){
        if(this.id == null){
            this.createdAt = now();
        }
    }
}
