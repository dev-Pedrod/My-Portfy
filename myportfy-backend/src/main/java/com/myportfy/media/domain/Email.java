package com.myportfy.media.domain;
import com.myportfy.shared.domain.DomainEntity;

import com.myportfy.media.domain.StatusEmail;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;

@Getter
@Setter
@NoArgsConstructor
@Entity(name = "_email")
public class Email extends DomainEntity{

    private String emailFrom;
    private String emailTo;
    private String subject;
    @Column(columnDefinition = "TEXT")
    private String content;
    private StatusEmail statusEmail;

    public Email(String emailTo, String subject, String content) {
        super();
        this.emailTo = emailTo;
        this.subject = subject;
        this.content = content;
    }
}
