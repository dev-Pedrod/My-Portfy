package com.myportfy.controllers;

import com.myportfy.security.CurrentUserProvider;

import com.myportfy.domain.Email;
import com.myportfy.domain.User;
import com.myportfy.dto.email.EmailDto;
import com.myportfy.services.IEmailService;
import com.myportfy.services.IUserService;
import com.myportfy.services.exceptions.AuthorizationException;
import org.springframework.beans.BeanUtils;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/emails")
public class EmailController {

    private final IEmailService emailService;
    private final IUserService userService;

    private final CurrentUserProvider currentUser;

    public EmailController(IEmailService emailService, IUserService userService, CurrentUserProvider currentUser) {
        this.currentUser = currentUser;
        this.emailService = emailService;
        this.userService = userService;
    }

    @PostMapping("/send")
    public ResponseEntity<Void> sendEmail(@Valid @RequestBody EmailDto emailDto){
        Email email = new Email();
        BeanUtils.copyProperties(emailDto, email);
        email.setEmailFrom(userService.findById(currentUser.id()).getEmail());
        emailService.sendPrivateEmail(email, userService.findById(currentUser.id()));
        return ResponseEntity.created(ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(email.getId())
                .toUri()).build();
    }

    @GetMapping("send-account-confirmation")
    public ResponseEntity<String> sendAccountConfirmation() {
        emailService.sendAccountConfirmation(userService.findById(currentUser.id()));
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @GetMapping
    public ResponseEntity<Page<EmailDto>> getAll(Pageable pageable) {
        return ResponseEntity.ok(emailService.findAll(pageable));
    }

    @PreAuthorize("hasAnyRole('ADMIN')")
    @GetMapping("/{id}")
    public ResponseEntity<Email> getById(@PathVariable Long id) {
        return ResponseEntity.ok(emailService.findById(id));
    }

    @GetMapping("/send-password-change")
    public ResponseEntity<String> updatePassword() {
        User user = userService.findById(currentUser.id());
        if (!user.getIsEmailEnabled()) {
            throw new AuthorizationException("Confirme seu e-mail para alterar sua senha!");
        }
        emailService.sendPasswordUpdateConfirmation(user);
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }

    @GetMapping("/send-reactivate-user")
    public ResponseEntity<String> ReactivateUser(@RequestParam String email) {
        emailService.sendEmailReactivateUser(email);
        return ResponseEntity.ok("E-mail enviado com sucesso!");
    }
}
